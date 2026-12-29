import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { enforceRateLimits } from "@/lib/security/rate-limit-server";
import { completeSource } from "./monitor/sql";
import { approved, inspectSource } from "./monitor/probe";
import { references, sourceReport, type Reading } from "./validation";
import { differences } from "./changes";
import type { ModuleId } from "./modules";

export class EditorialError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export type Publication<T> = {
  id: ModuleId;
  schema: z.ZodType<T>;
  summary: (content: T) => { title: string };
  validatePublication: (content: T, previous?: T) => string | undefined;
  stamp?: (content: T, date: string) => T;
};
type Draft<T> = { slug: string; live: number | null; revision: number; draft: T; previous: T | null };
type Tx = Prisma.TransactionClient;

export async function reports<T>(tx: Tx, id: ModuleId, rows: { draft: T; slug: string }[], lock = false) {
  const ids = [...new Set(rows.flatMap((r) => [...references(r.draft).keys()]))];
  const readings = ids.length
    ? await tx.$queryRaw<
        Reading[]
      >`SELECT id,digest,"firstDigest",status,error,"checkedAt","successAt" FROM "EditorialSource" WHERE id=ANY(${ids}::text[]) ORDER BY id ${lock ? Prisma.sql`FOR SHARE` : Prisma.empty}`
    : [];
  const refs = await tx.$queryRaw<
    { slug: string; source: string; baseline: string | null }[]
  >`SELECT slug,source,baseline FROM "EditorialReference" WHERE module=${id} AND slug=ANY(${rows.map((r) => r.slug)}::text[])`;
  const byId = new Map(readings.map((r) => [r.id, r]));
  return rows.map(({ slug, draft }) =>
    sourceReport(
      draft,
      byId,
      new Map(refs.filter((r) => r.slug === slug).map((r) => [r.source, r.baseline])),
    ),
  );
}
export async function queue<T>(a: Publication<T>, p: URLSearchParams) {
  const after = p.get("after") ?? "",
    q = (p.get("q") ?? "").trim().slice(0, 100);
  const rows = await prisma.$queryRaw<
    Draft<T>[]
  >`SELECT e.slug,e.live,e.revision,e.draft,p.content AS previous FROM "EditorialEntry" e
 JOIN "EditorialPublication" p ON p.module=e.module AND p.slug=e.slug AND p.revision=e.live
 WHERE e.module=${a.id} AND e.draft IS NOT NULL AND e.slug>${after}
 AND strpos(lower(e.slug||' '||coalesce(e.draft->>'title','')||' '||coalesce(e.summary->>'title','')),lower(${q}))>0 ORDER BY e.slug LIMIT 31`;
  const page = rows.slice(0, 30);
  const results = await reports(prisma, a.id, page);
  return {
    more: rows.length > 30,
    items: page.map(({ slug, revision, live, draft, previous }, i) => {
      const parsed = a.schema.safeParse(draft);
      return {
        slug,
        revision,
        live,
        title: parsed.success ? a.summary(parsed.data).title : slug,
        report: results[i],
        problem: parsed.success
          ? a.validatePublication(parsed.data, previous ?? undefined)
          : "Controlla i campi della bozza.",
        changes: differences(previous, draft),
      };
    }),
  };
}

type Approval = { slug: string; revision: number; token: string; manual: boolean };
export async function publish<T>(a: Publication<T>, items: Approval[], actor: string, date?: string) {
  const wanted = new Map(items.map((item) => [item.slug, item]));
  if (wanted.size !== items.length) throw new EditorialError("Selezione duplicata.", 400);
  const id = a.id;
  return prisma.$transaction(
    async (tx) => {
      // Always lock in slug order. Retired entries still need compatibility with their last edition.
      const rows = await tx.$queryRaw<Draft<T>[]>`SELECT e.slug,e.live,e.revision,e.draft,
 (SELECT content FROM "EditorialPublication" p WHERE p.module=e.module AND p.slug=e.slug ORDER BY revision DESC LIMIT 1) AS previous
 FROM "EditorialEntry" e WHERE e.module=${id} AND e.slug=ANY(${[...wanted.keys()]}::text[]) ORDER BY e.slug FOR UPDATE OF e`;
      if (
        rows.length !== items.length ||
        rows.some((r) => !r.draft || r.revision !== wanted.get(r.slug)?.revision || (date && !r.live))
      )
        throw new EditorialError(
          "Una bozza è cambiata o è stata ritirata. Ricarica e ricontrolla la selezione.",
          409,
        );
      const results = await reports(tx, id, rows, true);
      const payload = rows.map(({ draft, slug, revision, previous }, i) => {
        const report = results[i],
          item = wanted.get(slug)!;
        if (item.token !== report.token)
          throw new EditorialError(
            slug + " · Lo stato delle fonti è cambiato. Ricarica e verifica di nuovo.",
            409,
          );
        if (report.blocked || (report.manual && !item.manual))
          throw new EditorialError(slug + " · Controlla le fonti prima di pubblicare.", 400);
        const parsed = a.schema.parse(draft);
        const content = date && a.stamp ? a.stamp(parsed, date) : parsed;
        const problem = a.validatePublication(content, previous ?? undefined);
        if (problem) throw new EditorialError(slug + " · " + problem, 400);
        return { slug, revision: revision + 1, content, summary: a.summary(content) };
      });
      const values = JSON.stringify(payload);
      await tx.$executeRaw`INSERT INTO "EditorialPublication"(module,slug,revision,content,author)
 SELECT ${id},slug,revision,content,${actor} FROM jsonb_to_recordset(${values}::jsonb) AS p(slug text,revision integer,content jsonb)`;
      await tx.$executeRaw`UPDATE "EditorialEntry" e SET live=p.revision,revision=p.revision,draft=NULL,summary=p.summary,"updatedAt"=now()
 FROM jsonb_to_recordset(${values}::jsonb) AS p(slug text,revision integer,summary jsonb)
 WHERE e.module=${id} AND e.slug=p.slug`;
      await tx.$executeRaw`INSERT INTO "EditorialAudit"(module,slug,revision,action,actor)
 SELECT ${id},slug,revision,'publish',${actor} FROM jsonb_to_recordset(${values}::jsonb) AS p(slug text,revision integer)`;
      return { revision: payload[0].revision, published: payload.length };
    },
    { timeout: 20000 },
  );
}

export async function inspectDraft(
  id: ModuleId,
  actor: string,
  cmd: { slug: string; revision: number; source: string },
) {
  const [row] = await prisma.$queryRaw<
    { slug: string; draft: unknown }[]
  >`SELECT slug,draft FROM "EditorialEntry" WHERE module=${id} AND slug=${cmd.slug} AND revision=${cmd.revision} AND draft IS NOT NULL`;
  if (!row) throw new EditorialError("Bozza cambiata. Ricarica la pagina.", 409);
  const link = references(row.draft).get(cmd.source);
  if (!link || !approved(link.url)) throw new EditorialError("Fonte non autorizzata per questa bozza.", 400);
  if (process.env.CMS_MONITOR_ENABLED === "false") throw new EditorialError("Monitoraggio sospeso.", 503);
  const rate = await enforceRateLimits("cms-check", [
    { subject: actor, rule: { name: "cms-check:editor", limit: 60, windowSeconds: 3600 } },
  ]);
  if (!rate.allowed || !rate.enforced)
    throw new EditorialError("Limite dei controlli raggiunto o non disponibile.", 429);
  const token = randomUUID();
  const claimed = await prisma.$executeRaw`INSERT INTO "EditorialSource"(id,url,lease,"nextCheck")
 VALUES(${cmd.source},${link.url},${token},now()+interval '3 minutes')
 ON CONFLICT(id) DO UPDATE SET lease=excluded.lease,"nextCheck"=excluded."nextCheck"
 WHERE ("EditorialSource".lease IS NULL OR "EditorialSource"."nextCheck"<=now())
 AND ("EditorialSource"."checkedAt" IS NULL OR "EditorialSource"."checkedAt"<now()-interval '1 minute')`;
  if (!claimed) throw new EditorialError("Controllo recente o in corso. Ricarica tra un minuto.", 409);
  const r = await inspectSource(link.url);
  if (
    !(await prisma.$executeRawUnsafe(
      completeSource,
      cmd.source,
      token,
      r.status,
      r.error,
      r.digest,
      r.format,
      r.excerpt ?? null,
    ))
  )
    throw new EditorialError("Controllo scaduto. Ricarica lo stato.", 409);
  return { report: (await reports(prisma, id, [row]))[0] };
}
