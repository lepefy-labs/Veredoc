import { reportReview } from "../ai/report-review.ts";
// Riepilogo dei documenti per la dashboard: al browser arrivano solo i campi mostrati
// nella lista (niente analisi completa, dati estratti o testo anonimizzato).

export const DASHBOARD_DOCUMENT_PAGE_SIZE = 10;

export type ReviewFilter = "verifica" | "incompleti";
export type ReviewNotice = { kind: ReviewFilter; reason: string; uncertainAmount: boolean };
export type ReviewCounts = Record<ReviewFilter, number>;

export function reviewFilter(value: unknown): ReviewFilter | null {
  return value === "verifica" || value === "incompleti" ? value : null;
}

// Only fixed labels leave the server. Never include a model-generated explanation.
export function reviewNotice(type: string, analysis: Record<string, unknown>): ReviewNotice | null {
  const { groups, ambiguous, missing, otherWarnings, primary, uncertain, mismatch } = reportReview(type, analysis);
  const payroll = type === "BUSTA_PAGA";
  const first = groups.values().next().value?.[0];
  if (uncertain || first || otherWarnings.length) {
    let reason = "Controlla le segnalazioni del cedolino";
    if (mismatch) reason = "Il netto non coincide con competenze meno trattenute";
    else if (uncertain && analysis[primary] == null && !ambiguous.has(primary))
      reason = payroll ? "Netto non disponibile" : "Totale da pagare non disponibile";
    else if (payroll && (ambiguous.has("competenze_totali") || ambiguous.has("trattenute_totali")))
      reason = "Controlla le colonne delle competenze e delle trattenute";
    else if (uncertain) reason = payroll ? "Controlla il netto in busta" : "Controlla il totale da pagare";
    else if (first?.key === "scadenza") reason = "Scadenza da confermare sulla bolletta";
    else if (first?.key.startsWith("materia_energia.") && type === "BOLLETTA_GAS")
      reason = "Controlla le voci di vendita del gas";
    else if (first) reason = "Controlla la voce «" + first.label.replace(/ \(€\)$/, "") + "»";
    else if (otherWarnings[0]?.id === "saldi-assenze-negativi") reason = "Saldo ferie o permessi negativo";
    else if (otherWarnings[0]?.id === "tfr-progressivo") reason = "Controlla il TFR progressivo";
    return { kind: "verifica", reason, uncertainAmount: uncertain };
  }
  if (typeof analysis.righe_incomplete === "number" && analysis.righe_incomplete > 0)
    return { kind: "incompleti", reason: "Voci incomplete escluse dal dettaglio", uncertainAmount: false };
  if (!missing.length) return null;
  const labels = missing.slice(0, 2).map((field) => field.label.replace(/ \(€\)$/, ""));
  return { kind: "incompleti", reason: (missing.length === 1 ? "Dato mancante" : "Dati mancanti") +
    " · " + labels.join(" · ") + (missing.length > 2 ? " (+" + (missing.length - 2) + ")" : ""), uncertainAmount: false };
}

export interface DashboardDocumentPage {
  documents: DashboardDocumentSummary[];
  nextCursor: string | null;
}

export interface DashboardDocumentSummary {
  id: string;
  profileId: string;
  type: string;
  fileName: string;
  status: string;
  createdAt: string;
  amount: number | null;
  counterparty: string | null;
  period: string | null;
  review: ReviewNotice | null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function finiteNumber(value: unknown): number | null {
  const number = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : NaN;
  return Number.isFinite(number) ? number : null;
}

function shortText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, 120) : null;
}

export function summarizeDocument(document: {
  id: string;
  profileId: string;
  type: string;
  fileName: string;
  status: string;
  createdAt: Date;
  analysis: unknown;
}): DashboardDocumentSummary {
  const analysis = document.status === "DONE" ? asRecord(document.analysis) : null;
  const review = analysis ? reviewNotice(document.type, analysis) : null;
  return {
    id: document.id,
    profileId: document.profileId,
    type: document.type,
    fileName: document.fileName,
    status: document.status,
    createdAt: document.createdAt.toISOString(),
    review,
    amount: analysis && !review?.uncertainAmount ? finiteNumber(document.type === "BUSTA_PAGA" ? analysis.stipendio_netto : analysis.importo_totale) : null,
    period: analysis ? shortText(document.type === "BUSTA_PAGA" ? analysis.competenza : analysis.periodo) : null,
    counterparty: analysis ? shortText(analysis.fornitore ?? analysis.datore_lavoro) : null,
  };
}
