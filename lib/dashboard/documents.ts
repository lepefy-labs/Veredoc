import { AnalysisStatus, DocumentType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { DASHBOARD_DOCUMENT_PAGE_SIZE, summarizeDocument, type DashboardDocumentPage } from "./summary";
import { archiveSeries, forReport, identify } from "@/lib/insights/series";
import { compare, type Comparison } from "@/lib/insights/compare";

type DocumentRow = Parameters<typeof summarizeDocument>[0];

const summaryColumns = Prisma.sql`
  d.id, d."profileId", d.type::text AS type, d."fileName", d.status::text AS status, d."createdAt",
  jsonb_build_object(
    'campi_ambigui', d.analysis->'campi_ambigui', 'competenze_totali', d.analysis->'competenze_totali', 'trattenute_totali', d.analysis->'trattenute_totali',
    'importo_totale', d.analysis->'importo_totale', 'stipendio_netto', d.analysis->'stipendio_netto',
    'fornitore', d.analysis->'fornitore', 'datore_lavoro', d.analysis->'datore_lavoro',
    'periodo', d.analysis->'periodo', 'competenza', d.analysis->'competenza'
  ) AS analysis
`;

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
      WHERE d."profileId" = p.id AND d."userId" = p."userId" AND d.status <> 'DELETED'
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

export async function readNextDocumentPage(userId: string, profileId: string, cursor: string) {
  // Anche dopo uno spostamento o un soft delete, la riga conserva la coppia di ordinamento.
  const rows = await prisma.$queryRaw<DocumentRow[]>(Prisma.sql`
    SELECT ${summaryColumns}
    FROM "Document" d
    JOIN "AnalysisProfile" p ON p.id = d."profileId" AND p."userId" = d."userId"
    JOIN "Document" anchor ON anchor.id = ${cursor} AND anchor."userId" = d."userId"
    WHERE d."profileId" = ${profileId} AND d."userId" = ${userId} AND d.status <> 'DELETED'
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

// Period labels are free text. Read only the fields needed to find the
// chronological window, never a fixed number of uploads or entire files.
async function historyIndex(userId: string, scope?: InsightRow) {
  const filter = scope ? Prisma.sql`AND d."profileId" = ${scope.profileId} AND d.type = ${scope.type}::"DocumentType"` : Prisma.empty;
  return prisma.$queryRaw<InsightRow[]>(Prisma.sql`
    SELECT d.id, d."profileId", d.type::text AS type, d.status::text AS status, d."createdAt",
      jsonb_build_object(
        'tipo', d.analysis->'tipo', 'periodo', d.analysis->'periodo', 'competenza', d.analysis->'competenza',
        'fornitore', d.analysis->'fornitore', 'datore_lavoro', d.analysis->'datore_lavoro',
        'campi_ambigui', d.analysis->'campi_ambigui', 'competenze_totali', d.analysis->'competenze_totali', 'trattenute_totali', d.analysis->'trattenute_totali',
        'importo_totale', d.analysis->'importo_totale', 'stipendio_netto', d.analysis->'stipendio_netto'
      ) AS analysis
    FROM "Document" d
    JOIN "AnalysisProfile" p ON p.id = d."profileId" AND p."userId" = d."userId"
    WHERE d."userId" = ${userId} AND d.status = 'DONE' AND d."deletedAt" IS NULL
      AND jsonb_typeof(d.analysis) = 'object' ${filter}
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

export async function readInsightDocuments(userId: string) {
  const windows = archiveSeries(await historyIndex(userId));
  const rows = await windowDetails(userId, windows.flatMap((group) => group.map((item) => item.doc.id)));
  const byProfile = new Map<string, InsightRow[]>();
  for (const row of rows) {
    const documents = byProfile.get(row.profileId) ?? [];
    documents.push(row);
    byProfile.set(row.profileId, documents);
  }
  return byProfile;
}
