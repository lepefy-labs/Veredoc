import "server-only";
import { prisma } from "@/lib/prisma";
import { DOCUMENTO_LABEL } from "@/lib/config/constants";
import { parseSchedule } from "@/lib/pratiche/checklist-schedule";
import { suggestion, type DocumentDates } from "./agenda";

type Row = Parameters<typeof suggestion>[0] & {
  id: string; revision: string; agenda: unknown; fileName: string;
};

export async function agendaDocuments(userId: string): Promise<DocumentDates[]> {
  const rows = await prisma.$queryRaw<Row[]>`
    SELECT id, xmin::text AS revision, type::text, "fileName", agenda,
      analysis->'scadenza' AS due, analysis->'scadenza_verificata' AS verified,
      analysis->'campi_ambigui' AS ambiguous, analysis->'correzioni' AS corrected
    FROM "Document" WHERE "userId" = ${userId} AND status = 'DONE' AND "deletedAt" IS NULL
    ORDER BY "createdAt" DESC, id`;
  return rows.map(row => ({
    id: row.id, revision: row.revision, title: DOCUMENTO_LABEL[row.type] + " · " + row.fileName,
    schedule: parseSchedule(row.agenda) ?? null, ...suggestion(row),
  }));
}
