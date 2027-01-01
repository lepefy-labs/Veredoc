import { AnalysisStatus, DocumentType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { DASHBOARD_DOCUMENT_PAGE_SIZE, reviewNotice, summarizeDocument, type DashboardDocumentPage, type ReviewFilter } from "./summary";
import { archiveSeries, forReport, identify } from "@/lib/insights/series";
import { compare, type Comparison } from "@/lib/insights/compare";

type DocumentRow = Parameters<typeof summarizeDocument>[0];

const indexFields = Prisma.sql`
    'tipo', d.analysis->'tipo',
    'campi_ambigui', d.analysis->'campi_ambigui', 'competenze_totali', d.analysis->'competenze_totali', 'trattenute_totali', d.analysis->'trattenute_totali',
    'importo_totale', d.analysis->'importo_totale', 'stipendio_netto', d.analysis->'stipendio_netto',
    'fornitore', d.analysis->'fornitore', 'datore_lavoro', d.analysis->'datore_lavoro',
    'periodo', d.analysis->'periodo', 'competenza', d.analysis->'competenza'
`;

// Keep this projection aligned with reviewFields and reportReview. Never read
// line items, original files or raw extractions to build the review list.
const reviewColumns = Prisma.sql`
  d.id, d."profileId", d.type::text AS type, d.status::text AS status, d."createdAt",
  CASE WHEN d.status = 'DONE' AND jsonb_typeof(d.analysis) = 'object' THEN jsonb_build_object(
    ${indexFields},
    'stipendio_lordo', d.analysis->'stipendio_lordo', 'irpef', d.analysis->'irpef',
    'contributi_inps', d.analysis->'contributi_inps', 'righe_incomplete', d.analysis->'righe_incomplete',
    'verifica', jsonb_build_object('checks', CASE WHEN jsonb_typeof(d.analysis#>'{verifica,checks}') = 'array'
      THEN d.analysis#>'{verifica,checks}' ELSE '[]'::jsonb END),
    'correzioni', d.analysis->'correzioni', 'periodo_giorni', d.analysis->'periodo_giorni',
    'scadenza', d.analysis->'scadenza', 'scadenza_verificata', d.analysis->'scadenza_verificata',
    'vendita_gas_verificata', d.analysis->'vendita_gas_verificata',
    'consumi', CASE WHEN jsonb_typeof(d.analysis->'consumi') = 'object' THEN jsonb_build_object(
      'valore', d.analysis#>'{consumi,valore}', 'unita', d.analysis#>'{consumi,unita}') END,
    'materia_energia', jsonb_build_object(
      'quota_variabile_prezzo_kwh', d.analysis#>'{materia_energia,quota_variabile_prezzo_kwh}',
      'quota_fissa_eur', d.analysis#>'{materia_energia,quota_fissa_eur}',
      'quota_fissa_mensile_eur', d.analysis#>'{materia_energia,quota_fissa_mensile_eur}'),
    'altro', jsonb_build_object('canone_rai_eur', d.analysis#>'{altro,canone_rai_eur}')
  ) END AS analysis
`;
export const summaryColumns = Prisma.sql`${reviewColumns}, d."fileName"`;

export function documentPage(rows: DocumentRow[]): DashboardDocumentPage {
  const page = rows.slice(0, DASHBOARD_DOCUMENT_PAGE_SIZE);
  return {
    documents: page.map(summarizeDocument),
    nextCursor: rows.length > DASHBOARD_DOCUMENT_PAGE_SIZE ? page[page.length - 1].id : null,
  };
}

export async function readFirstDocumentPages(userId: string) {
  const rows = await prisma.$queryRaw<DocumentRow[]>(Prisma.sql`
    SELECT page.*
    FROM "AnalysisProfile" p
    CROSS JOIN LATERAL (
      SELECT ${summaryColumns}
      FROM "Document" d
      WHERE d."profileId" = p.id AND d."userId" = p."userId" AND d.status <> 'DELETED' AND d."deletedAt" IS NULL
      ORDER BY d."createdAt" DESC, d.id DESC
      LIMIT ${DASHBOARD_DOCUMENT_PAGE_SIZE + 1}
    ) page
    WHERE p."userId" = ${userId}
    ORDER BY page."createdAt" DESC, page.id DESC
  `);

  const byProfile = new Map<string, DocumentRow[]>();
  for (const row of rows) {
    const documents = byProfile.get(row.profileId) ?? [];
    documents.push(row);
    byProfile.set(row.profileId, documents);
  }
  return byProfile;
}

export async function readNextDocumentPage(userId: string, profileId: string, cursor: string, filter: ReviewFilter | null) {
  if (filter) {
    const index = await readReviewIndex(userId, { profileId, cursor });
    const pages = await matchingPages(userId, index, filter);
    return documentPage(pages.get(profileId) ?? []);
  }
  // Anche dopo uno spostamento o un soft delete, la riga conserva la coppia di ordinamento.
  const rows = await prisma.$queryRaw<DocumentRow[]>(Prisma.sql`
    SELECT ${summaryColumns}
    FROM "Document" d
    JOIN "AnalysisProfile" p ON p.id = d."profileId" AND p."userId" = d."userId"
    JOIN "Document" anchor ON anchor.id = ${cursor} AND anchor."userId" = d."userId"
    WHERE d."profileId" = ${profileId} AND d."userId" = ${userId} AND d.status <> 'DELETED' AND d."deletedAt" IS NULL
      AND (d."createdAt", d.id) < (anchor."createdAt", anchor.id)
    ORDER BY d."createdAt" DESC, d.id DESC
    LIMIT ${DASHBOARD_DOCUMENT_PAGE_SIZE + 1}
  `);
  return documentPage(rows);
}

type InsightRow = {
  id: string;
  profileId: string;
  type: DocumentType;
  status: AnalysisStatus;
  createdAt: Date;
  analysis: Prisma.JsonValue;
};

export async function readReviewIndex(userId: string, after?: { profileId: string; cursor: string }, energyOnly = false, profileId?: string) {
  const rows = await prisma.$queryRaw<(InsightRow & { profileLabel: string; tracking:unknown;revision:string; variable:number|null; sale:number|null })[]>(Prisma.sql`
    SELECT ${reviewColumns}, p.label AS "profileLabel", d.xmin::text AS revision, d.agenda->'tracking' AS tracking,
      d.analysis#>'{materia_energia,quota_variabile_eur}' AS variable, d.analysis#>'{materia_energia,totale_eur}' AS sale
    FROM "Document" d
    JOIN "AnalysisProfile" p ON p.id = d."profileId" AND p."userId" = d."userId"
    ${after ? Prisma.sql`JOIN "Document" anchor ON anchor.id = ${after.cursor} AND anchor."userId" = d."userId"` : Prisma.empty}
    WHERE d."userId" = ${userId} AND d.status = 'DONE' AND d."deletedAt" IS NULL
      AND jsonb_typeof(d.analysis) = 'object'
      ${profileId ? Prisma.sql`AND d."profileId" = ${profileId}` : Prisma.empty}
      ${energyOnly ? Prisma.sql`AND d.type IN ('BOLLETTA_LUCE','BOLLETTA_GAS')` : Prisma.empty}
      ${after ? Prisma.sql`AND d."profileId" = ${after.profileId}
        AND (d."createdAt", d.id) < (anchor."createdAt", anchor.id)` : Prisma.empty}
    ORDER BY d."createdAt" DESC, d.id DESC
  `);
  return rows.map((row) => ({
    ...row, review: reviewNotice(row.type, row.analysis as Record<string, unknown>),
  }));
}

type ReviewIndex = Awaited<ReturnType<typeof readReviewIndex>>;

// Filter before pagination, including documents outside the ten latest uploads.
export async function matchingPages(userId: string, index: ReviewIndex, filter: ReviewFilter) {
  const selected = new Map<string, ReviewIndex>();
  for (const row of index) {
    if (row.review?.kind !== filter) continue;
    const group = selected.get(row.profileId) ?? [];
    if (group.length <= DASHBOARD_DOCUMENT_PAGE_SIZE) group.push(row);
    selected.set(row.profileId, group);
  }
  const ids = Array.from(selected.values()).flat().map((row) => row.id);
  const pages = new Map<string, DocumentRow[]>();
  if (!ids.length) return pages;
  const names = await prisma.document.findMany({
    where: { userId, id: { in: ids }, status: "DONE", deletedAt: null },
    select: { id: true, profileId: true, fileName: true },
  });
  const byId = new Map(names.map((doc) => [doc.id, doc]));
  for (const [profileId, group] of selected) {
    pages.set(profileId, group.flatMap((row) => {
      const doc = byId.get(row.id);
      return doc?.profileId === profileId ? [{ ...row, fileName: doc.fileName }] : [];
    }));
  }
  return pages;
}

// Period labels are free text. Read only the fields needed to find the
// chronological window, never a fixed number of uploads or entire files.
async function historyIndex(userId: string, scope: InsightRow) {
  return prisma.$queryRaw<InsightRow[]>(Prisma.sql`
    SELECT d.id, d."profileId", d.type::text AS type, d.status::text AS status, d."createdAt",
      jsonb_build_object(${indexFields}) AS analysis
    FROM "Document" d
    JOIN "AnalysisProfile" p ON p.id = d."profileId" AND p."userId" = d."userId"
    WHERE d."userId" = ${userId} AND d.status = 'DONE' AND d."deletedAt" IS NULL
      AND jsonb_typeof(d.analysis) = 'object'
      AND d."profileId" = ${scope.profileId} AND d.type = ${scope.type}::"DocumentType"
  `);
}

async function windowDetails(userId: string, ids: string[], scope?: InsightRow) {
  if (!ids.length) return [];
  return prisma.document.findMany({
    where: {
      userId, id: { in: ids }, status: "DONE", deletedAt: null,
      ...(scope && { profileId: scope.profileId, type: scope.type }),
    },
    select: { id: true, profileId: true, type: true, status: true, createdAt: true, analysis: true },
  });
}

export async function readReportComparison(userId: string, doc: InsightRow): Promise<Comparison> {
  const indexed = await historyIndex(userId, doc);
  if (!indexed.some((row) => row.id === doc.id)) return { changes: [], reason: "unavailable" };
  const selection = forReport(doc, indexed);
  if (!selection.anchor) return { changes: [], reason: selection.reason };
  const { prior, skipped, anchor, newer } = selection;
  const rows = await windowDetails(userId, prior.map((item) => item.doc.id), doc);
  const changes = prior.flatMap((item) => {
    const row = rows.find((r) => r.id === item.doc.id);
    if (!row) return [];
    const previous = identify(row);
    if (typeof previous === "string") return [];
    const result = compare(anchor, previous);
    return result ? [result] : [];
  });
  return {
    changes, skipped, reason: changes.length ? undefined : selection.reason ?? "unavailable",
    newer: newer && { id: newer.doc.id, period: newer.period.label },
  };
}

export async function readInsightDocuments(userId: string, index: ReviewIndex) {
  const windows = archiveSeries(index);
  const rows = await windowDetails(userId, windows.flatMap((group) => group.map((item) => item.doc.id)));
  const byProfile = new Map<string, InsightRow[]>();
  for (const row of rows) {
    const documents = byProfile.get(row.profileId) ?? [];
    documents.push(row);
    byProfile.set(row.profileId, documents);
  }
  return byProfile;
}
