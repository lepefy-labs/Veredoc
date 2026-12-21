// POST /api/documents/[id]/refresh-market
// Autenticato: solo il proprietario può aggiornare
// Solo per documenti DONE di tipo bolletta
// Zero chiamate AI — mantiene le correzioni dell’utente

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { arricchisciConFrontoMercato } from "@/lib/parsers/bolletta";
import { isDocumentOwner } from "@/lib/security/access";
import { AnalysisStatus, DocumentType, Prisma } from "@prisma/client";
import { effectiveBill } from "@/lib/parsers/rebuild";

const BOLLETTA_TYPES = [
  DocumentType.BOLLETTA_LUCE,
  DocumentType.BOLLETTA_GAS,
  DocumentType.BOLLETTA_INTERNET,
];

export async function POST(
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
  if (document.status !== AnalysisStatus.DONE) {
    return NextResponse.json({ error: "Il documento non è ancora analizzato." }, { status: 400 });
  }
  if (!(BOLLETTA_TYPES as string[]).includes(document.type)) {
    return NextResponse.json({ error: "Il confronto mercato è disponibile solo per le bollette." }, { status: 400 });
  }
  if (!document.rawExtracted) {
    return NextResponse.json({ error: "Dati grezzi non disponibili per questo documento." }, { status: 400 });
  }

  const rawExtracted = effectiveBill(document.rawExtracted, document.analysis);
  const analysis = await arricchisciConFrontoMercato(rawExtracted);

  const saved = await prisma.document.updateMany({
    where: { id, userId: session.user.id, status: AnalysisStatus.DONE, deletedAt: null,
          analysis: { equals: document.analysis === null ? Prisma.DbNull : document.analysis as Prisma.InputJsonValue } },
    data: { analysis: analysis as object },
  });

  if (!saved.count) return NextResponse.json({ error: "Ricarica il report aggiornato." }, { status: 409 });
  return NextResponse.json({ analysis });
}
