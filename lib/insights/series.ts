import { inconsistentNet, validParty } from "../ai/review.ts";
import { parsePeriod, type Period } from "./period.ts";

export const INSIGHT_DOCUMENT_LIMIT = 4;
export interface HistoryDocument {
  id: string;
  profileId?: string | null;
  type: string;
  status: string;
  analysis: unknown;
  createdAt: Date | string;
  deletedAt?: Date | string | null;
}
export type Fields = Record<string, unknown>;
export function record(value: unknown): Fields {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Fields : {};
}
export function numeric(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}
export function normalized(value: unknown) {
  return typeof value === "string" ? value.trim().toLowerCase().replace(/\s+/g, " ") : "";
}

export interface Entry {
  doc: HistoryDocument;
  period: Period;
  party: string;
  service: string;
  amount: number;
  key: string;
}
export type Missing = "date" | "party" | "amount" | "conflict" | "none" | "overlap" | "unavailable";

export function identify(doc: HistoryDocument): Entry | Missing {
  if (doc.status !== "DONE" || doc.deletedAt) return "unavailable";
  const data = record(doc.analysis);
  const payroll = doc.type === "BUSTA_PAGA";
  const service = payroll ? "cedolino" : normalized(data.tipo);
  if (!payroll && !(
    (doc.type === "BOLLETTA_LUCE" && service === "luce") ||
    (doc.type === "BOLLETTA_GAS" && service === "gas") ||
    (doc.type === "BOLLETTA_INTERNET" && (service === "internet" || service === "telefonia"))
  )) return "unavailable";
  const period = parsePeriod(payroll ? data.competenza : data.periodo, payroll);
  if (!period) return "date";
  const name = payroll ? data.datore_lavoro : data.fornitore;
  const party = normalized(name);
  if (typeof name !== "string" || !validParty(party)) return "party";
  if (payroll && inconsistentNet(data)) return "conflict";
  const amount = numeric(payroll ? data.stipendio_netto : data.importo_totale);
  if (Array.isArray(data.campi_ambigui) && data.campi_ambigui.includes(payroll ? "stipendio_netto" : "importo_totale")) return "amount";
  if (amount === null || !Number.isSafeInteger(Math.round(amount * 100))) return "amount";
  return { doc, period, service, amount, party: name.trim(), key: JSON.stringify([doc.profileId, doc.type, service, party]) };
}

function byEnd(a: Entry, b: Entry) {
  return b.period.end - a.period.end || b.period.start - a.period.start || a.doc.id.localeCompare(b.doc.id);
}

function entries(docs: HistoryDocument[]) {
  return docs.map(identify).filter((entry): entry is Entry => typeof entry !== "string").sort(byEnd);
}

// A period shared by multiple documents may represent a correction, another
// supply or a supplementary payslip. Do not silently pick between them.
function earlier(anchor: Entry, sorted: Entry[]) {
  const prior: Entry[] = [];
  let cutoff = anchor.period.start;
  let skipped = false;
  for (let i = 0; i < sorted.length && prior.length < INSIGHT_DOCUMENT_LIMIT - 1; i++) {
    const item = sorted[i];
    if (item.period.start > anchor.period.end || item.doc.id === anchor.doc.id) continue;
    if (item.period.end >= cutoff) {
      skipped = true;
      continue;
    }
    const next = sorted[i + 1];
    if (next && next.period.end >= item.period.start) {
      skipped = true;
      cutoff = item.period.start;
      continue;
    }
    prior.push(item);
    cutoff = item.period.start;
  }
  return { prior, skipped };
}

type Selection =
  | { reason: Missing; anchor?: undefined; prior?: undefined; skipped?: undefined; newer?: undefined }
  | { reason?: Missing; anchor: Entry; prior: Entry[]; skipped: boolean; newer?: Entry };

export function forReport(doc: HistoryDocument, docs: HistoryDocument[]): Selection {
  const anchor = identify(doc);
  if (typeof anchor === "string") return { reason: anchor } as const;
  const series = entries(docs).filter((entry) => entry.key === anchor.key && entry.doc.id !== doc.id);
  const { prior, skipped } = earlier(anchor, series);
  const newer = series.find((item) => item.period.start > anchor.period.end);
  return { anchor, prior, skipped, newer, reason: prior.length ? undefined : skipped ? "overlap" : "none" } as const;
}

// Keep one window per profile and document type, preferring the most recent
// series with a usable comparison. The input may be in any upload order.
export function archiveSeries(docs: HistoryDocument[]) {
  const groups = new Map<string, Entry[]>();
  for (const entry of entries(docs)) {
    const group = groups.get(entry.key) ?? [];
    group.push(entry);
    groups.set(entry.key, group);
  }
  const windows = new Map<string, Entry[]>();
  for (const group of groups.values()) {
    const anchor = group[0];
    const key = JSON.stringify([anchor.doc.profileId, anchor.doc.type]);
    if (windows.has(key) || group.length < 2 || group[1].period.end >= anchor.period.start) continue;
    const { prior } = earlier(anchor, group.slice(1));
    if (prior.length) windows.set(key, [anchor, ...prior]);
  }
  return [...windows.values()];
}
