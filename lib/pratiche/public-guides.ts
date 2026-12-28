import { cache } from "react";
import { catalog, praticheEnabled, praticheSchemaReady } from "./service";
import { practicalGuide, type PracticalGuide } from "./guide-content";
import { guideChecks, guideUpdate } from "./guide-checks";
import { guidePath } from "./guide-paths";
import { guideExercises } from "./guide-exercises";
import { structuredGuide } from "./event-guides";
import { PUBLIC_EDITIONS } from "./editorial-editions";
import { publishedRows } from "../cms/reader";
import { exercises, type Content, type Summary } from "./cms-schema";

type Card = {
  slug: string;
  versionId: string;
  title: string;
  description: string;
  reviewedOn?: string;
  lastModified?: string;
  documentCount: number;
  stepCount: number;
  navigation?: Content["navigation"];
  linked: boolean;
  live?: number;
};
type Detail = Card & {
  guide: PracticalGuide;
  path?: Content["path"];
  checks?: ReturnType<typeof guideChecks>;
  cases: ReturnType<typeof guideExercises>;
};

const publishedCatalog = cache((slug?: string) =>
  catalog(
    PUBLIC_EDITIONS.map((e) => e.slug),
    slug ? [slug] : undefined,
  ),
);
export async function publishedFocus(slug: string, versionId: string, id: string) {
  const workflow = (await publishedCatalog(slug)).find((e) => e.versionId === versionId)?.workflow;
  return workflow && [...workflow.questions, ...workflow.steps].find((item) => item.id === id)?.title;
}
const enabled = cache(async () => praticheEnabled() && (await praticheSchemaReady()));
async function read(slugs?: string[], bodies = false) {
  const cards: Card[] = [],
    details: Detail[] = [];
  if (!(await enabled()) || slugs?.length === 0) return { cards, details };
  const [entries, rows] = await Promise.all([
    slugs && slugs.length > 1
      ? catalog(
          PUBLIC_EDITIONS.map((e) => e.slug),
          slugs,
        )
      : publishedCatalog(slugs?.[0]),
    publishedRows<Content,Summary>("guide", slugs, bodies),
  ]);
  const available = new Map(entries.filter((e) => e.available).map((e) => [e.slug, e]));
  const managed = new Set(rows.map((r) => r.slug));
  for (const row of rows) {
    if (!row.live || !row.summary || !row.publishedAt) continue;
    if (row.linked && available.get(row.slug)?.versionId !== row.edition) continue;
    const card = {
      ...row.summary,
      slug: row.slug,
      versionId: row.edition,
      linked: row.linked,
      live: row.live,
      lastModified: row.publishedAt.toISOString().slice(0, 10),
    };
    cards.push(card);
    const c = row.content;
    if (c) details.push({ ...card, guide: c.guide, checks: c.checks, path: c.path, cases: exercises(c) });
  }
  for (const item of available.values()) {
    const { slug, versionId, title } = item;
    if (managed.has(slug) || !versionId) continue;
    const legacy = PUBLIC_EDITIONS.find((e) => e.slug === slug && e.versionId === versionId);
    const guide = legacy ? practicalGuide(versionId) : item.publicGuide;
    if (!guide) continue;
    const path = guidePath(versionId),
      checks = guideChecks(versionId);
    const card = {
      slug,
      versionId,
      title,
      linked: true,
      description: legacy?.editorial?.description ?? item.description,
      reviewedOn:
        legacy?.editorial?.reviewedOn ??
        item.sources.flatMap((s) => (s.verifiedAt ? [s.verifiedAt.toISOString().slice(0, 10)] : [])).sort()[0],
      lastModified:
        structuredGuide(versionId)?.reviewedOn ??
        (checks ? guideUpdate : item.publishedAt?.toISOString().slice(0, 10)),
      documentCount: guide.documents.length,
      stepCount: guide.steps.length,
    };
    cards.push(card);
    if (bodies) details.push({ ...card, guide, checks, path, cases: path ? guideExercises(versionId, path) : [] });
  }
  return { cards: cards.sort((a, b) => a.title.localeCompare(b.title, "it")), details };
}
export async function guideCards(slugs: readonly string[]) {
  return (await read([...new Set(slugs)])).cards;
}
export const publicGuides = cache(async () => (await read()).cards);
export const publicGuide = cache(async (slug: string) => (await read([slug], true)).details[0]);
export async function checklistGuides(slugs: string[]) {
  return (await read([...new Set(slugs)], true)).details;
}
