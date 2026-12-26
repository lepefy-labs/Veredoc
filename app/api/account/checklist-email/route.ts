import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getAccountSessionState } from "@/lib/account/state";
import { isDeliverableEmail } from "@/lib/notifications/config";
import { parseEmailSettings } from "@/lib/notifications/checklist-email";
import { apiError, smallJson } from "@/lib/pratiche/api";
import { praticheEnabled } from "@/lib/pratiche/feature";
import { isMissingTableError } from "@/lib/security/rate-limit";

const failure = (error: string, status: number) => NextResponse.json({ error }, { status });
const conflict = () => failure("Le preferenze sono cambiate. Ricarica la pagina prima di riprovare.", 409);

export async function PUT(request: Request) {
  const userId = (await auth())?.user?.id;
  if (!userId) return failure("Accedi per continuare.", 401);
  if (request.headers.get("x-checklist-account") !== userId ||
      request.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return failure("Controlla l’account e ricarica la pagina.", 403);
  }
  try {
    const settings = parseEmailSettings(await smallJson(request));
    if (!settings) return failure("Preferenze non valide.", 400);
    const { revision, ...options } = settings;
    // Allow opt-out even when the provider or verification service is unavailable.
    if (options.weekly || options.deadlines || options.reminders) {
      if (!praticheEnabled()) return failure("Le checklist non sono disponibili.", 503);
      const account = await getAccountSessionState(userId, { fresh: true });
      if (account?.emailStatus !== "verified" || !isDeliverableEmail(account.email)) {
        return failure("Conferma prima l’indirizzo email del tuo account.", 403);
      }
    }
    const data = { ...options, revision: randomUUID(), updatedAt: new Date() };
    if (revision === null) {
      await prisma.checklistEmail.create({ data: { userId, ...data } });
    } else {
      const updated = await prisma.checklistEmail.updateMany({ where: { userId, revision }, data });
      if (!updated.count) return conflict();
    }
    return NextResponse.json({ revision: data.revision }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return conflict();
    if (isMissingTableError(error)) return failure("Preferenze non disponibili al momento.", 503);
    return apiError(error);
  }
}
