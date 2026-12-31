import { Prisma } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { apiError, smallJson } from "@/lib/pratiche/api";
import { documentPage, summaryColumns } from "@/lib/dashboard/documents";
import { parseSearch } from "@/lib/dashboard/search";
import { DASHBOARD_DOCUMENT_PAGE_SIZE, reviewNotice, type summarizeDocument } from "@/lib/dashboard/summary";
import { todayInRome } from "@/lib/pratiche/checklist-schedule";

type Row = Parameters<typeof summarizeDocument>[0];

export async function POST(request: Request) {
  const userId = (await auth())?.user?.id;
  if (!userId) return new Response(null, { status: 401 });
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return new Response(null, { status: 415 });
  try {
    const body = await smallJson(request);
    const q = parseSearch(body.query);
    const { cursor } = body;
    if (!q || (cursor !== undefined && (typeof cursor !== "string" || !cursor || cursor.length > 200)))
      return new Response(null, { status: 400 });

    const sql = Prisma.sql;
    const constraints = [sql`d."userId" = ${userId}`, sql`d."deletedAt" IS NULL AND d.status <> 'DELETED'`];
    if (q.profile) constraints.push(sql`d."profileId" = ${q.profile}`);
    if (q.type) constraints.push(sql`d.type::text = ${q.type}`);
    if (q.status) constraints.push(sql`d.status::text = ${q.status}`);
    if (q.review) constraints.push(sql`d.status = 'DONE' AND jsonb_typeof(d.analysis) = 'object'`);
    // Prisma timestamps are UTC without time zone. Convert calendar boundaries separately for DST.
    if (q.from) constraints.push(sql`d."createdAt" >= (${q.from}::date::timestamp AT TIME ZONE 'Europe/Rome' AT TIME ZONE 'UTC')`);
    if (q.to) constraints.push(sql`d."createdAt" < ((${q.to}::date + 1)::timestamp AT TIME ZONE 'Europe/Rome' AT TIME ZONE 'UTC')`);
    if (q.agenda === "none") constraints.push(sql`COALESCE(d.agenda->>'due', d.agenda->>'remind') IS NULL`);
    if (q.agenda === "done") constraints.push(sql`d.agenda->>'done' = 'true'`);
    if (q.agenda === "active" || q.agenda === "late")
      constraints.push(sql`COALESCE(d.agenda->>'due', d.agenda->>'remind') IS NOT NULL AND d.agenda->>'done' IS DISTINCT FROM 'true'`);
    if (q.agenda === "late") constraints.push(sql`d.agenda->>'due' < ${todayInRome()}`);
    if (q.text) {
      // Literal terms, including % and _. Never match raw text or identifiers inside the analysis.
      const fields = sql`lower(concat_ws(' ', d."fileName", replace(d.type::text, '_', ' '),
        CASE WHEN d.status = 'DONE' THEN concat_ws(' ',
          CASE WHEN jsonb_typeof(d.analysis->'fornitore') = 'string' THEN left(d.analysis->>'fornitore',120) END,
          CASE WHEN jsonb_typeof(d.analysis->'datore_lavoro') = 'string' THEN left(d.analysis->>'datore_lavoro',120) END,
          CASE WHEN jsonb_typeof(d.analysis->'periodo') = 'string' THEN left(d.analysis->>'periodo',120) END,
          CASE WHEN jsonb_typeof(d.analysis->'competenza') = 'string' THEN left(d.analysis->>'competenza',120) END) END))`;
      for (const word of new Set(q.text.split(/\s+/))) constraints.push(sql`strpos(${fields}, lower(${word})) > 0`);
    }
    const direction = q.sort === "old" ? sql`ASC` : sql`DESC`;
    const after = q.sort === "old" ? sql`>` : sql`<`;
    const source = sql`FROM "Document" d JOIN "AnalysisProfile" p ON p.id = d."profileId" AND p."userId" = d."userId"
      WHERE ${Prisma.join(constraints, " AND ")}`;
    const rows = await prisma.$queryRaw<(Row & { total: number })[]>(sql`
      SELECT ${summaryColumns}, count(*) OVER()::int AS total
      ${source}
      ${cursor ? sql`AND (d."createdAt", d.id) ${after}
        (SELECT a."createdAt", a.id FROM "Document" a WHERE a.id = ${cursor} AND a."userId" = ${userId})` : Prisma.empty}
      ORDER BY d."createdAt" ${direction}, d.id ${direction}
      ${q.review ? Prisma.empty : sql`LIMIT ${DASHBOARD_DOCUMENT_PAGE_SIZE + 1}`}`);
    // Review classification must match the dashboard, including ambiguous amounts.
    const matches = q.review ? rows.filter(row =>
      reviewNotice(row.type, row.analysis as Record<string, unknown>)?.kind === q.review) : rows;
    return Response.json({ ...documentPage(matches), total: q.review ? matches.length : rows[0]?.total ?? 0 },
      { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiError(error);
  }
}
