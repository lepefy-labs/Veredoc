import "server-only";
import { splitAgenda, outcomes } from "../insights/outcome";
import { prisma } from "@/lib/prisma";
import { DOCUMENTO_LABEL } from "@/lib/config/constants";
import { parseSchedule } from "@/lib/pratiche/checklist-schedule";
import { suggestion, type DocumentDates } from "./agenda";

type Row = Parameters<typeof suggestion>[0] & {
  id: string;
  revision: string;
  agenda: unknown;
  createdAt: Date;
};

export async function agendaDocuments(userId: string): Promise<DocumentDates[]> {
  const rows = await prisma.$queryRaw<Row[]>`
    SELECT id, xmin::text AS revision, type::text, "createdAt", agenda,
      analysis->'scadenza' AS due, analysis->'scadenza_verificata' AS verified,
      analysis->'campi_ambigui' AS ambiguous, analysis->'correzioni' AS corrected
    FROM "Document" WHERE "userId" = ${userId} AND status = 'DONE' AND "deletedAt" IS NULL
    ORDER BY "createdAt" DESC, id`;
  // The dashboard should not preload file names from every archive page.
  const date = new Intl.DateTimeFormat("it-IT", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Rome",
  });
  return rows.map((row) => {
    const { outcome, dates } = splitAgenda(row.agenda);
    return {
      id: row.id,
      revision: row.revision,
      title: DOCUMENTO_LABEL[row.type] + " · caricata il " + date.format(row.createdAt),
      outcome: outcome ? outcomes[outcome] : undefined,
      schedule: parseSchedule(dates) ?? null,
      ...suggestion(row),
    };
  });
}
