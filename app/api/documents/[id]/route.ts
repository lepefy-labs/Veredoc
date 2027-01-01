import { isOutcome, splitAgenda } from "@/lib/insights/outcome";
import { correct } from "@/lib/ai/review";
import { rebuild } from "@/lib/parsers/rebuild";
import { after, NextRequest, NextResponse } from "next/server";
import { readReportComparison } from "@/lib/dashboard/documents";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AnalysisStatus, Prisma } from "@prisma/client";
import { createClient } from "@supabase/supabase-js";
import { processDocumentAnalysisAndNotify, shouldRecoverAnalysis } from "@/lib/jobs/process-document";
import {
  canRetryAnalysisManually,
  getAnalysisJob,
  MAX_ANALYSIS_ATTEMPTS,
} from "@/lib/jobs/process-document-core";
import { logOperationalEvent, toSafeErrorMessage } from "@/lib/observability/operations";
import { isDocumentOwner } from "@/lib/security/access";
import { canNotifyByEmail } from "@/lib/notifications/config";

function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

export const maxDuration = 300;

function scheduleRecovery(documentId: string) {
  after(async () => {
    try {
      await processDocumentAnalysisAndNotify(documentId);
    } catch (error) {
      logOperationalEvent("analysis.worker_crashed", {
        documentId,
        trigger: "document_read",
        error: toSafeErrorMessage(error),
      }, "error");
    }
  });
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Non autenticato." }, { status: 401 });
  }

  const { id } = await params;
  const document = await prisma.document.findUnique({ where: { id } });

  if (!document) {
    return NextResponse.json({ error: "Documento non trovato." }, { status: 404 });
  }

  if (!isDocumentOwner(session.user.id, document.userId)) {
    return NextResponse.json({ error: "Non autorizzato." }, { status: 403 });
  }

  if (shouldRecoverAnalysis(document)) {
    scheduleRecovery(document.id);
  }

  // Comparison is read-only and optional. A history failure must not block a completed report.
  const comparison = document.status === AnalysisStatus.DONE && !document.deletedAt
    ? await readReportComparison(session.user.id, document).catch(() => ({ changes: [], reason: "unavailable" }))
    : undefined;
  const job = getAnalysisJob(document.analysis);
  return NextResponse.json({
    ...document,
    comparison,
    processing: {
      attempts: job.attempts,
      maxAttempts: MAX_ANALYSIS_ATTEMPTS,
      errorCode: job.lastErrorCode ?? null,
      canRetry: canRetryAnalysisManually(document),
    },
    // true solo se notifiche, provider email e indirizzo dell'account sono utilizzabili.
    emailNotification: canNotifyByEmail(session.user.email, process.env, session.user.emailStatus),
  }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Non autenticato." }, { status: 401 });
  const { id } = await params;
  const where = { id, userId, status: AnalysisStatus.DONE, deletedAt: null };
  const doc = await prisma.document.findFirst({
    where, select: { agenda: true, analysis: true, type: true, updatedAt: true },
  });
  if (!doc?.analysis || typeof doc.analysis !== "object" || Array.isArray(doc.analysis)) {
    return NextResponse.json({ error: "Report non disponibile." }, { status: 404 });
  }
  const conflict = () => NextResponse.json({
    error: "Il report è cambiato. Ricarica la pagina e ricontrolla i valori prima di salvare.",
  }, { status: 409 });
  const body = await req.json().catch(() => null);
  if (!body || body.updatedAt !== doc.updatedAt.toISOString()) return conflict();
  if ("outcome" in body) {
    if (body.outcome !== null && !isOutcome(body.outcome)) return new NextResponse(null, {status:400});
    const { dates, outcome, tracking } = splitAgenda(doc.agenda);
    if (outcome !== body.previous) return conflict();
    const agenda = { ...dates, ...(tracking ? {tracking}:{}), ...(body.outcome ? {outcome:body.outcome}:{}) };
    // Keep scheduled dates intact, even when another device edits the agenda.
    const saved = await prisma.document.updateMany({
      where: {...where, updatedAt:doc.updatedAt, agenda:{equals: doc.agenda === null ? Prisma.DbNull : doc.agenda as Prisma.InputJsonValue}},
      data:{agenda: Object.keys(agenda).length ? agenda as Prisma.InputJsonObject : Prisma.DbNull, updatedAt:doc.updatedAt}
    });
    if (!saved.count) return conflict();
    return NextResponse.json({saved:true});
  }
  const values = correct(doc.type, doc.analysis, body.changes);
  if (!values) return NextResponse.json({ error: "Controlla i campi modificati." }, { status: 400 });

  const analysis = await rebuild(doc.type, values);
  const updated = await prisma.document.updateMany({
    where: { ...where, analysis: { equals: doc.analysis as Prisma.InputJsonValue } },
    data: { analysis: analysis as object },
  });
  if (!updated.count) return conflict();
  return NextResponse.json({ saved: true });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Non autenticato." }, { status: 401 });
  }

  const { id } = await params;
  const document = await prisma.document.findUnique({ where: { id } });

  if (!document) {
    return NextResponse.json({ error: "Documento non trovato." }, { status: 404 });
  }
  if (!isDocumentOwner(session.user.id, document.userId)) {
    return NextResponse.json({ error: "Non autorizzato." }, { status: 403 });
  }
  if (document.status === AnalysisStatus.DELETED) {
    return NextResponse.json({ error: "Documento già eliminato." }, { status: 400 });
  }

  if (document.filePath) {
    const supabase = getSupabase();
    await supabase.storage.from("documents").remove([document.filePath]);
  }

  await prisma.document.update({
    where: { id },
    data: {
      status: AnalysisStatus.DELETED,
      deletedAt: new Date(),
      fileName: "documento_eliminato",
      filePath: null,
      agenda: Prisma.DbNull,
      analysis: Prisma.DbNull,
      rawExtracted: Prisma.DbNull,
      anonymizedText: null,
      anonymizedMap: Prisma.DbNull,
    },
  });

  return NextResponse.json({ success: true });
}
