import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { sendDigest } from "./alert-email";
import { calendarDate, todayInRome } from "@/lib/pratiche/checklist-schedule";
import { alerts, editors, sections, inventorySQL, reserveSQL, type Entry } from "./alerts";
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
export function version(row: Entry) {
  return hash(
    JSON.stringify([
      row.module,
      row.slug,
      row.revision,
      row.live,
      row.deadline,
      row.links.map((l) => [l.id, l.digest, l.changed]),
    ]),
  );
}
export async function inventory(modules: string[]) {
  const today = todayInRome();
  const rows = await prisma.$queryRawUnsafe<Entry[]>(inventorySQL, modules);
  return rows
    .map((row) => ({ ...row, ...alerts(row, today), token: version(row) }))
    .sort(
      (a, b) =>
        Number(b.days < 0) - Number(a.days < 0) ||
        Number(!!b.changed) - Number(!!a.changed) ||
        a.days - b.days ||
        a.slug.localeCompare(b.slug),
    );
}
export async function dispatchEditorial() {
  if (process.env.CMS_ALERTS_ENABLED === "false" || !process.env.BREVO_API_KEY?.trim()) return;
  const people = await prisma.user.findMany({
    where: { id: { in: editors() }, accountState: { emailVerifiedAt: { not: null } } },
    select: { id: true, email: true },
  });
  if (!people.length) return;
  const rows = await inventory([...new Set(people.flatMap((p) => sections(p.id)))]);
  await prisma.$executeRaw`UPDATE "EditorialDispatch" SET state='unknown' WHERE state='sending' AND updated<now()-interval '10 minutes'`;
  let sent = 0;
  for (const person of people) {
    const allowed = sections(person.id);
    const keys = new Map<string, string>();
    for (const row of rows.filter((r) => allowed.includes(r.module))) {
      for (const event of row.events) {
        const reason = event.includes("/sources/") ? "Fonte modificata" : row.label;
        keys.set(hash(event), reason + " · " + row.title + " · " + calendarDate(row.deadline));
      }
    }
    if (!keys.size) continue;
    const batch = randomUUID();
    const claimed = await prisma.$queryRawUnsafe<{ event: string; attempts: number }[]>(
      reserveSQL,
      person.id,
      [...keys.keys()],
      batch,
    );
    if (!claimed.length) continue;
    const state = await sendDigest(
      person.email,
      batch,
      claimed.map((c) => keys.get(c.event)!),
    );
    await prisma.$executeRaw`UPDATE "EditorialDispatch" SET state=CASE WHEN attempts>=5 AND ${state}::text='retry' THEN 'failed' ELSE ${state} END,updated=now() WHERE batch=${batch}::uuid`;
    if (++sent >= 2) break;
  }
}
