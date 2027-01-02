import { daysBetween } from "../pratiche/checklist-schedule.ts";
import { modules, canEdit } from "./modules.ts";

export function sections(actor: string) {
  return [
    ...Object.keys(modules).filter((m) => canEdit(actor, m as keyof typeof modules)),
    ...(actor && process.env.CMS_OPPORTUNITY_EDITOR_IDS?.split(",").some((x) => x.trim() === actor)
      ? ["bonus"]
      : []),
  ];
}
export function editors() {
  return [
    ...new Set(
      [
        process.env.CMS_OPPORTUNITY_EDITOR_IDS,
        ...Object.values(modules).map(
          (m) =>
            process.env[m.permission] ??
            (m.permission === "CMS_GUIDE_EDITOR_IDS" ? process.env.PRATICHE_REVIEWER_IDS : ""),
        ),
      ].flatMap(
        (s) =>
          s
            ?.split(",")
            .map((x) => x.trim())
            .filter(Boolean) ?? [],
      ),
    ),
  ];
}
export type Entry = {
  module: string;
  slug: string;
  title: string;
  revision: number;
  live: number;
  deadline: string;
  links: { id: string; label: string; url: string; digest: string | null; changed: boolean; ready: boolean }[];
};
export function alerts(row: Entry, today: string) {
  const days = daysBetween(today, row.deadline);
  const stage = days < 0 ? "expired" : days <= 1 ? "last" : days <= 7 ? "week" : days <= 30 ? "month" : "";
  const changed = row.links.filter((l) => l.changed);
  const overdue = row.module === "bonus" ? "Valutazioni sospese" : "Revisione scaduta";
  const label =
    days < 0 ? overdue : days === 0 ? "Scade oggi" : days === 1 ? "Scade domani" : "Scade tra " + days + " giorni";
  const prefix = [row.module, row.slug, row.live].join("/");
  const events: string[] = [];
  if (stage) events.push([prefix, row.deadline, stage].join("/"));
  if (changed.length) events.push(prefix + "/sources/" + changed.map((l) => l.id + "-" + l.digest).join("."));
  return {
    days,
    stage,
    events,
    label,
    changed: changed.length,
    ready: row.links.length > 0 && row.links.every((l) => l.ready),
  };
}
export const inventorySQL = `
SELECT e.module,e.slug,e.live,e.revision,e.summary->>'title' title,
 coalesce(e.summary->>'deadline',to_char((e.summary->>'reviewedOn')::date+90,'YYYY-MM-DD'),'1970-01-01') deadline,
 coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'url',s.url,'label',r.label,'digest',s.digest,
 'changed',s.digest IS DISTINCT FROM coalesce(r.baseline,s."firstDigest"),
 'ready',s.digest IS NOT NULL AND s.error IS NULL AND s."successAt" IS NOT NULL AND s."successAt">=now()-interval '48 hours') ORDER BY s.id)
 from "EditorialReference" r join "EditorialSource" s on s.id=r.source where r.module=e.module AND r.slug=e.slug),'[]') links
FROM "EditorialEntry" e WHERE e.live IS NOT NULL AND e.module=ANY($1::text[])`;
export const reserveSQL = `
INSERT INTO "EditorialDispatch"(recipient,event,batch,state)
SELECT $1,key,$3::uuid,'sending' FROM unnest($2::text[]) key ORDER BY key
ON CONFLICT(recipient,event) DO UPDATE SET batch=excluded.batch,state='sending',updated=now(),attempts="EditorialDispatch".attempts+1
WHERE "EditorialDispatch".state='retry' AND "EditorialDispatch".updated<now()-interval '30 minutes'
RETURNING event,attempts`;
