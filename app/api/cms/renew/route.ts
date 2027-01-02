import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { sections, inventorySQL, alerts, type Entry } from "@/lib/cms/alerts";
import { version } from "@/lib/cms/alert-server";
import { beforeDeadline, todayInRome } from "@/lib/pratiche/checklist-schedule";
import { z } from "zod";

export async function POST(request: Request) {
  const actor = (await auth())?.user?.id;
  if (!actor || request.headers.get("x-veredoc-editor") !== "1") return new Response(null, { status: 403 });
  const data = z
    .strictObject({
      module: z.string(),
      slug: z.string().max(120),
      token: z.string().length(64),
      confirmed: z.literal(true),
      note: z.string().trim().min(10).max(500),
    })
    .safeParse(await request.json().catch(() => null));
  if (!data.success) return new Response(null, { status: 400 });
  const { module, slug, token, note } = data.data;
  if (!sections(actor).includes(module)) return new Response(null, { status: 403 });
  const today = todayInRome();
  const deadline =
    module === "bonus" ? [beforeDeadline(today, -90), "2027-12-31"].sort()[0] : beforeDeadline(today, -90);
  const ok = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT live FROM "EditorialEntry" WHERE module=${module} AND slug=${slug} FOR UPDATE`;
    await tx.$queryRaw`SELECT s.id FROM "EditorialSource" s JOIN "EditorialReference" r ON r.source=s.id WHERE r.module=${module} AND r.slug=${slug} ORDER BY s.id FOR UPDATE OF s,r`;
    const [row] = await tx.$queryRawUnsafe<Entry[]>(inventorySQL + " AND e.slug=$2", [module], slug);
    if (
      !row ||
      version(row) !== token ||
      !alerts(row, today).ready ||
      deadline < today ||
      deadline < row.deadline ||
      (deadline === row.deadline && !alerts(row, today).changed)
    )
      return false;
    await tx.$executeRaw`INSERT INTO "EditorialRenewal"(module,slug,live,actor,note,previous,deadline,evidence) VALUES(${module},${slug},${row.live},${actor},${note},${row.deadline}::date,${deadline}::date,${JSON.stringify(row.links)}::jsonb)`;
    await tx.$executeRaw`UPDATE "EditorialReference" r SET baseline=s.digest,original=s.excerpt FROM "EditorialSource" s WHERE r.source=s.id AND r.module=${module} AND r.slug=${slug}`;
    await tx.$executeRaw`UPDATE "EditorialEntry" SET summary=summary||jsonb_build_object('reviewedOn',${today}::text,'deadline',${deadline}::text) WHERE module=${module} AND slug=${slug}`;
    return true;
  });
  return new Response(null, { status: ok ? 204 : 409 });
}
