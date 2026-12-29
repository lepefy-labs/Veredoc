import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { canEdit } from "./modules";

import { EditorialError, inspectDraft, publish, queue, reports, type Publication } from "./approvals";

type Adapter<T> = Publication<T> & {
  reserved: (tx: Prisma.TransactionClient, slug: string) => Promise<boolean>;
};

const slugSchema = z
  .string()
  .min(2)
  .max(95)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const send = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
function apiError(e: unknown) {
  if (e instanceof EditorialError) return send({ error: e.message }, e.status);
  return send({ error: "Errore temporaneo. Riprova." }, 500);
}

export function editorialApi<Content>(adapter: Adapter<Content>) {
  const { id, schema, reserved } = adapter;
  async function reviewer() {
    const userId = (await auth())?.user?.id;
    if (!userId) return send({ error: "Non autenticato." }, 401);
    return canEdit(userId, id) ? { userId } : send({ error: "Accesso riservato." }, 403);
  }
  async function GET(request: Request) {
    const user = await reviewer();
    if (user instanceof NextResponse) return user;
    const p = new URL(request.url).searchParams;
    const slug = p.get("slug");
    try {
      if (p.get("drafts") === "1") return send(await queue(adapter, p));
      if (!slug) {
        const q = (p.get("q") || "").trim().slice(0, 100);
        const after = p.get("after") || "";
        const items =
          await prisma.$queryRaw`SELECT slug,live,revision,"updatedAt",draft IS NOT NULL AS pending,
        coalesce(draft->>'title',summary->>'title') AS title FROM "EditorialEntry"
        WHERE module=${id} AND slug > ${after} AND position(lower(${q}) in lower(slug||' '||coalesce(draft->>'title','')||' '||coalesce(summary->>'title','')))>0
        ORDER BY slug LIMIT 31`;
        return send({ items });
      }
      const [row] = await prisma.$queryRaw<
        { slug: string; draft: Content | null }[]
      >`SELECT g.slug,g.live,g.revision,g.draft,g.linked,
      p.content AS published FROM "EditorialEntry" g
      LEFT JOIN "EditorialPublication" p ON p.module=g.module AND p.slug=g.slug AND p.revision=g.live WHERE g.module=${id} AND g.slug=${slug}`;
      if (!row) return send({ error: "Contenuto assente." }, 404);
      const history = await prisma.$queryRaw`SELECT revision,"publishedAt",content->>'title' AS title
      FROM "EditorialPublication" WHERE module=${id} AND slug=${slug} ORDER BY revision DESC LIMIT 30`;
      const report = row.draft ? (await reports(prisma, id, [row]))[0] : undefined;
      return send({ ...row, history, report });
    } catch (e) {
      return apiError(e);
    }
  }

  const approval = z.strictObject({
    slug: slugSchema,
    revision: z.int().positive(),
    token: z.string().regex(/^[0-9a-f]{64}$/),
    manual: z.boolean(),
  });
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
    approval.extend({ action: z.literal("publish"), verified: z.literal(true) }),
    z.strictObject({
      action: z.literal("publishMany"),
      items: z.array(approval).min(1).max(30),
      verified: z.literal(true),
      date: z.iso.date(),
    }),
    z.strictObject({
      action: z.literal("inspect"),
      slug: slugSchema,
      revision: z.int().positive(),
      source: z.string().regex(/^[0-9a-f]{64}$/),
    }),
    z.strictObject({ action: z.literal("retire"), slug: slugSchema, revision: z.int().positive() }),
  ]);
  async function POST(request: Request) {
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
          return send({ error: "Contenuto troppo grande." }, 413);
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
      if (cmd.action === "inspect") return send(await inspectDraft(id, user.userId, cmd));
      if (cmd.action === "publish") return send(await publish(adapter, [cmd], user.userId));
      if (cmd.action === "publishMany") {
        if (!adapter.stamp || cmd.date !== new Date().toISOString().slice(0, 10))
          return send({ error: "Data di verifica non valida. Ricarica la pagina." }, 400);
        return send(await publish(adapter, cmd.items, user.userId, cmd.date));
      }
      const { action, slug, revision } = cmd;
      const next = revision + 1;
      await prisma.$transaction(async (tx) => {
        const [row] = await tx.$queryRaw<{ revision: number; live: number | null; draft: Content | null }[]>`
        SELECT revision,live,draft FROM "EditorialEntry" WHERE module=${id} AND slug=${slug} FOR UPDATE`;
        if ((row?.revision ?? 0) !== revision)
          throw new EditorialError(
            "Contenuto modificato da un altro editor. Riaprilo prima di salvare.",
            409,
          );
        if (!row && action === "save") {
          if (await reserved(tx, slug)) throw new EditorialError("Indirizzo già utilizzato.", 409);
          await tx.$executeRaw`INSERT INTO "EditorialEntry"(module,slug,edition,draft)
          VALUES(${id},${slug},${"cms_" + randomUUID()},${JSON.stringify(cmd.content)}::jsonb)`;
        } else {
          let draft: unknown = row.draft;
          if (action === "save") draft = cmd.content;
          if (action === "restore" || action === "retire") {
            const [source] = await tx.$queryRaw<
              { content: Content }[]
            >`SELECT content FROM "EditorialPublication"
            WHERE module=${id} AND slug=${slug} AND revision=${action === "restore" ? cmd.from : row.live}`;
            if (!source) throw new EditorialError("Versione non trovata.", 404);
            draft = action === "restore" ? source.content : (row.draft ?? source.content);
          }
          await tx.$executeRaw`UPDATE "EditorialEntry" SET draft=${JSON.stringify(draft)}::jsonb,revision=${next},
          ${action === "retire" ? Prisma.sql`live=NULL,summary=NULL,` : Prisma.empty}
          "updatedAt"=now() WHERE module=${id} AND slug=${slug}`;
        }
        await tx.$executeRaw`INSERT INTO "EditorialAudit"(module,slug,revision,action,actor)
        VALUES(${id},${slug},${next},${action},${user.userId})`;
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

  return { GET, POST };
}
