import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { Content, Summary } from "./cms-schema";

export type PublishedRow = {
  slug: string;
  edition: string;
  linked: boolean;
  live: number | null;
  summary: Summary | null;
  content: Content | null;
  publishedAt: Date | null;
};

// Single-statement snapshot. Never select drafts or historical bodies for a directory.
export async function publishedRows(slugs?: string[], bodies = false): Promise<PublishedRow[]> {
  if (slugs && !slugs.length) return [];
  try {
    const [tables] = await prisma.$queryRaw<
      { ready: boolean }[]
    >`SELECT to_regclass('"EditorialGuide"') IS NOT NULL AS ready`;
    if (!tables.ready) return [];
    return await prisma.$queryRaw<PublishedRow[]>(Prisma.sql`SELECT g.slug,g.edition,g.linked,g.live,g.summary,
      p."publishedAt",${bodies ? Prisma.sql`p.content` : Prisma.sql`NULL`} AS content
      FROM "EditorialGuide" g LEFT JOIN "EditorialPublication" p ON p.slug=g.slug AND p.revision=g.live
      WHERE (g.live IS NOT NULL OR g.linked) ${slugs ? Prisma.sql`AND g.slug IN (${Prisma.join(slugs)})` : Prisma.empty}`);
  } catch (error) {
    // Pre-011 installations only. Do not mask connectivity or permissions errors.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2010" &&
      error.meta?.code === "42P01"
    )
      return [];
    throw error;
  }
}
