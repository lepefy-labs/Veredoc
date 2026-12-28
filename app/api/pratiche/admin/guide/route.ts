import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { apiUser, apiError } from "@/lib/pratiche/api";
import { isPracticeReviewer } from "@/lib/pratiche/admin";
import { PracticeError } from "@/lib/pratiche/service";
import { schema, summary, validatePublication, type Content } from "@/lib/pratiche/cms-schema";
import { plans } from "@/lib/pratiche/life-plans";
import { PUBLIC_EDITIONS } from "@/lib/pratiche/editorial-editions";

const slugSchema = z
  .string()
  .min(2)
  .max(95)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const send = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
async function reviewer() {
  const user = await apiUser();
  if (user instanceof NextResponse) return user;
  return isPracticeReviewer(user.userId) ? user : send({ error: "Accesso riservato." }, 403);
}
export async function GET(request: Request) {
  const user = await reviewer();
  if (user instanceof NextResponse) return user;
  const p = new URL(request.url).searchParams;
  const slug = p.get("slug");
  try {
    if (!slug) {
      const q = (p.get("q") || "").trim().slice(0, 100);
      const after = p.get("after") || "";
      const items = await prisma.$queryRaw`SELECT slug,live,revision,"updatedAt",draft IS NOT NULL AS pending,
        coalesce(draft->>'title',summary->>'title') AS title FROM "EditorialGuide"
        WHERE slug > ${after} AND position(lower(${q}) in lower(slug||' '||coalesce(draft->>'title','')||' '||coalesce(summary->>'title','')))>0
        ORDER BY slug LIMIT 31`;
      return send({ items });
    }
    const [row] = await prisma.$queryRaw<object[]>`SELECT g.slug,g.live,g.revision,g.draft,g.linked,
      p.content AS published FROM "EditorialGuide" g
      LEFT JOIN "EditorialPublication" p ON p.slug=g.slug AND p.revision=g.live WHERE g.slug=${slug}`;
    if (!row) return send({ error: "Guida assente." }, 404);
    const history = await prisma.$queryRaw`SELECT revision,"publishedAt",content->>'title' AS title
      FROM "EditorialPublication" WHERE slug=${slug} ORDER BY revision DESC LIMIT 30`;
    return send({ ...row, history });
  } catch (e) {
    return apiError(e);
  }
}

const command = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("save"),
    slug: slugSchema,
    revision: z.int().nonnegative(),
    content: schema,
  }),
  z.strictObject({
    action: z.literal("restore"),
    slug: slugSchema,
    revision: z.int().positive(),
    from: z.int().positive(),
  }),
  z.strictObject({
    action: z.literal("publish"),
    slug: slugSchema,
    revision: z.int().positive(),
    verified: z.literal(true),
  }),
  z.strictObject({ action: z.literal("retire"), slug: slugSchema, revision: z.int().positive() }),
]);
export async function POST(request: Request) {
  const user = await reviewer();
  if (user instanceof NextResponse) return user;
  if (
    request.headers.get("x-veredoc-editor") !== "1" ||
    request.headers.get("content-type") !== "application/json"
  )
    return send({ error: "Richiesta non valida." }, 403);
  try {
    const reader = request.body?.getReader();
    if (!reader) return send({ error: "Bozza mancante." }, 400);
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 120000) {
        await reader.cancel();
        return send({ error: "Guida troppo grande." }, 413);
      }
      chunks.push(value);
    }
    const raw = Buffer.concat(chunks).toString("utf8");
    const result = command.safeParse(JSON.parse(raw));
    if (!result.success) {
      const issue = result.error.issues[0];
      return send({ error: "Controlla " + issue.path.join(" / ") + ". " + issue.message }, 400);
    }
    const cmd = result.data;
    const { action, slug, revision } = cmd;
    const next = revision + 1;
    await prisma.$transaction(async (tx) => {
      const [row] = await tx.$queryRaw<{ revision: number; live: number | null; draft: Content | null }[]>`
        SELECT revision,live,draft FROM "EditorialGuide" WHERE slug=${slug} FOR UPDATE`;
      if ((row?.revision ?? 0) !== revision)
        throw new PracticeError("Guida modificata da un altro editor. Riaprila prima di salvare.", 409);
      if (!row && action === "save") {
        if (
          plans.some((p) => p.slug === slug) ||
          PUBLIC_EDITIONS.some((e) => e.slug === slug) ||
          ["temi", "percorsi"].includes(slug) ||
          (await tx.procedureDefinition.count({ where: { slug } }))
        )
          throw new PracticeError("Indirizzo già utilizzato.", 409);
        await tx.$executeRaw`INSERT INTO "EditorialGuide"(slug,edition,draft)
          VALUES(${slug},${"cms_" + randomUUID()},${JSON.stringify(cmd.content)}::jsonb)`;
      } else if (action === "publish") {
        const draft = schema.parse(row.draft) as Content;
        const [last] = await tx.$queryRaw<{ content: Content }[]>`SELECT content FROM "EditorialPublication"
          WHERE slug=${slug} ORDER BY revision DESC LIMIT 1`;
        const problem = validatePublication(draft, last?.content);
        if (problem) throw new PracticeError(problem, 400);
        await tx.$executeRaw`INSERT INTO "EditorialPublication"(slug,revision,content,author)
          VALUES(${slug},${next},${JSON.stringify(draft)}::jsonb,${user.userId})`;
        await tx.$executeRaw`UPDATE "EditorialGuide" SET draft=NULL,live=${next},revision=${next},
          summary=${JSON.stringify(summary(draft))}::jsonb,"updatedAt"=now() WHERE slug=${slug}`;
      } else {
        let draft: unknown = row.draft;
        if (action === "save") draft = cmd.content;
        if (action === "restore" || action === "retire") {
          const [source] = await tx.$queryRaw<{ content: Content }[]>`SELECT content FROM "EditorialPublication"
            WHERE slug=${slug} AND revision=${action === "restore" ? cmd.from : row.live}`;
          if (!source) throw new PracticeError("Versione non trovata.", 404);
          draft = action === "restore" ? source.content : (row.draft ?? source.content);
        }
        await tx.$executeRaw`UPDATE "EditorialGuide" SET draft=${JSON.stringify(draft)}::jsonb,revision=${next},
          ${action === "retire" ? Prisma.sql`live=NULL,summary=NULL,` : Prisma.empty}
          "updatedAt"=now() WHERE slug=${slug}`;
      }
      await tx.knowledgeAudit.create({
        data: {
          entityType: "EDITORIAL_GUIDE",
          entityId: slug,
          action,
          actorId: user.userId,
          metadata: { revision: next },
        },
      });
    });
    return send({ revision: next });
  } catch (e) {
    if (e instanceof SyntaxError || e instanceof z.ZodError)
      return send({ error: "Controlla la bozza prima di pubblicare." }, 400);
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.meta?.code === "23505")
      return send({ error: "Indirizzo già utilizzato." }, 409);
    return apiError(e);
  }
}
