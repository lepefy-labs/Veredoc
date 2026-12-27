import { savedPlan, parsePlan } from "@/lib/pratiche/life-plans";
import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, apiUser, smallJson } from "@/lib/pratiche/api";
import { publicGuide } from "@/lib/pratiche/public-guides";
import { guidePath } from "@/lib/pratiche/guide-paths";
import { parseChecklist, type ChecklistKey } from "@/lib/pratiche/checklist-state";
import { missingChecklistTable } from "@/lib/pratiche/saved-checklists";
import { parseSchedule, splitSavedChecklist } from "@/lib/pratiche/checklist-schedule";

function failure(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

const conflict = () => failure("La lista è stata modificata o eliminata su un altro dispositivo.", 409);

async function change(request: Request) {
  const user = await apiUser();
  if (user instanceof NextResponse) return user;
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json" ||
      request.headers.get("x-checklist-account") !== user.userId) {
    return failure("Controlla l’account e ricarica la pagina.", 403);
  }
  try {
    const body = await smallJson(request);
    const { slug, edition, mode, state, revision } = body;
    if (typeof slug !== "string" || !/^[a-z0-9-]{2,100}$/.test(slug) ||
        typeof edition !== "string" || edition.length > 100 || (mode !== "guide" && mode !== "caf") ||
        (revision !== null && (typeof revision !== "string" || !revision || revision.length > 64))) {
      return failure("Lista non valida.", 400);
    }
    const key: ChecklistKey = { slug, edition, mode };
    const owner = { userId: user.userId, ...key };
    if (request.method === "DELETE") {
      // Owners may remove a checklist even after the guide is retired.
      if (!revision) return failure("Versione mancante.", 400);
      const removed = await prisma.savedChecklist.deleteMany({ where: { ...owner, revision } });
      return removed.count ? new NextResponse(null, { status: 204 }) : conflict();
    }
    const plan = savedPlan(key);
    const guide = plan ? null : await publicGuide(slug);
    const path = guidePath(edition);
    if (!plan && (!guide || guide.versionId !== edition || !path)) return failure("Guida non disponibile.", 404);
    const datesOnly = request.method === "PATCH";
    if (datesOnly && (!revision || state !== undefined)) return failure("Seleziona una lista salvata.", 400);
    // Both writers guard the final update with the same revision. Neither can
    // replace the other part of the list using a stale browser copy.
    const existing = revision === null ? null : await prisma.savedChecklist.findFirst({
      where: { ...owner, revision }, select: { state: true },
    });
    if (datesOnly && !existing) return conflict();
    const previous = splitSavedChecklist(existing?.state);
    const schedule = datesOnly ? parseSchedule(body.schedule) : previous.schedule;
    if (schedule === undefined) return failure("Controlla le date e il tipo di promemoria.", 400);
    const input = datesOnly ? previous.state : state;
    const clean = plan ? parsePlan(input, plan) : guide && path && parseChecklist(input, key, path, guide.guide.documents.map(({ title }) => title));
    if (!clean) return failure("Controlla le scelte della lista e riprova.", 400);
    const saved = { revision: randomUUID(), updatedAt: new Date() };
    const data = { state: schedule ? { ...clean, schedule } : clean, ...saved };
    if (revision === null) {
      await prisma.savedChecklist.create({ data: { ...owner, ...data } });
    } else {
      const result = await prisma.savedChecklist.updateMany({ where: { ...owner, revision }, data });
      if (!result.count) return conflict();
    }
    return NextResponse.json(saved, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return conflict();
    if (missingChecklistTable(error)) return failure("Salvataggio non disponibile.", 503);
    return apiError(error);
  }
}

export { change as PUT, change as PATCH, change as DELETE };
