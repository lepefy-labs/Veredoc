import { validDay } from "../pratiche/checklist-schedule.ts";
import { DOCUMENTO_LABEL } from "../config/constants.ts";
import type { DashboardDocumentPage } from "./summary.ts";

export const states = {
  DONE: "Analisi completata", ERROR: "Errore", PROCESSING: "In elaborazione",
  PENDING: "In attesa", AWAITING_CONFIRMATION: "Da confermare",
};
export const agendaOptions = { active: "Date attive", late: "Scadenza superata", done: "Completate", none: "Senza date" };
export const emptySearch = {
  text: "", profile: "", type: "", status: "", review: "", agenda: "", from: "", to: "", sort: "recent",
};
export type ArchiveQuery = typeof emptySearch;
export type SearchResult = DashboardDocumentPage & { total: number };

export function parseSearch(input: unknown): ArchiveQuery | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const query = { ...emptySearch };
  for (const [key, value] of Object.entries(input)) {
    if (!Object.hasOwn(query, key) || typeof value !== "string" || value.length > 120 || value.includes("\0")) return null;
    query[key as keyof ArchiveQuery] = value.trim();
  }
  const { type, status, review, from, to, sort, agenda } = query;
  if ((type && !Object.hasOwn(DOCUMENTO_LABEL, type)) || (status && !Object.hasOwn(states, status)) ||
    (agenda && !Object.hasOwn(agendaOptions, agenda)) || !["", "verifica", "incompleti"].includes(review) ||
    !["recent", "old"].includes(sort) || (from && !validDay(from)) || (to && !validDay(to)) ||
    (from && to && from > to)) return null;
  return query;
}

export async function fetchArchive(query: ArchiveQuery, cursor?: string): Promise<SearchResult> {
  const response = await fetch("/api/documents/search", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, cursor }),
  });
  if (!response.ok) throw new Error("Ricerca non disponibile");
  return response.json();
}
