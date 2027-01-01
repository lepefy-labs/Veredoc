import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { apiError, smallJson } from "@/lib/pratiche/api";
import { parseSchedule } from "@/lib/pratiche/checklist-schedule";
import { suggestion } from "@/lib/dashboard/agenda";

export async function PATCH(request: Request) {
  const userId = (await auth())?.user?.id;
  if (!userId) return new NextResponse(null, { status: 401 });
  if (request.headers.get("x-checklist-account") !== userId ||
      request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return new NextResponse(null, { status: 403 });
  try {
    const body = await smallJson(request);
    const { id, revision, confirmed } = body;
    const schedule = parseSchedule(body.schedule);
    if (typeof id !== "string" || typeof revision !== "string" || schedule === undefined)
      return new NextResponse(null, { status: 400 });

    // xmin also changes when the analysis is corrected, without touching its updatedAt.
    const [row] = await prisma.$queryRaw<(Parameters<typeof suggestion>[0] & { saved: string | null })[]>`
      SELECT type::text, agenda->>'due' AS saved, analysis->'scadenza' AS due,
        analysis->'scadenza_verificata' AS verified, analysis->'campi_ambigui' AS ambiguous,
        analysis->'correzioni' AS corrected
      FROM "Document" WHERE id = ${id} AND "userId" = ${userId} AND xmin::text = ${revision}
      AND status = 'DONE' AND "deletedAt" IS NULL`;
    if (!row) return new NextResponse(null, { status: 409 });
    if (schedule?.due && row.saved !== schedule.due && suggestion(row).uncertain && confirmed !== true)
      return new NextResponse(null, { status: 400 });
    const updated = await prisma.$executeRaw`
      UPDATE "Document" SET agenda = NULLIF(
        ${JSON.stringify(schedule ?? {})}::jsonb ||
        CASE WHEN agenda ? 'outcome' THEN jsonb_build_object('outcome', agenda->'outcome') ELSE '{}'::jsonb END ||
        CASE WHEN agenda ? 'tracking' THEN jsonb_build_object('tracking', agenda->'tracking') ELSE '{}'::jsonb END,
        '{}'::jsonb)
      WHERE id = ${id} AND "userId" = ${userId} AND xmin::text = ${revision}
      AND status = 'DONE' AND "deletedAt" IS NULL`;
    return new NextResponse(null, { status: updated ? 204 : 409 });
  } catch (error) {
    return apiError(error);
  }
}
