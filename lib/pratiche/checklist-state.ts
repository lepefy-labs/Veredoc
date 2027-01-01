import { cafChoices, cafGroups, cafList, readCafState, type CafChoice, type CafState } from "./caf-checklist.ts";
import { readResidence, residenceList, type ResidenceState } from "./residence-checklist.ts";
import { preparationList } from "./preparation-list.ts";
import type { GuidePath } from "./guide-paths.ts";

export type ChecklistKey = { profileId?: string; edition: string; slug: string; mode: "guide" | "caf" };
export const outcomeLabels = {
  more: "Mi hanno chiesto un’integrazione",
  waiting: "Attendo una risposta",
  done: "Ho concluso",
};
export type GuideOutcome = keyof typeof outcomeLabels;

export type ChecklistState = {
  year?: number;
  outcome?: GuideOutcome;
  answers: number[];
  choice: CafChoice;
  showAll: boolean;
  items: CafState | ResidenceState | string[];
};
export type SavedList = { state: ChecklistState; revision: string; updatedAt: string };
export type FamilyProfile = { id: string; label: string; isDefault: boolean };
export type ChecklistAccount = { profiles: FamilyProfile[]; userId: string; saved: SavedList | null } | null | "unavailable";

export function emptyChecklist(key: ChecklistKey): ChecklistState {
  return {
    answers: [], choice: "pending", showAll: false,
    items: key.mode === "caf" ? {} : key.edition === "pv_residenza_1" ? readResidence("") : [],
  };
}

export function checklistUrl(key: ChecklistKey) {
  const query = new URLSearchParams();
  if (key.mode === "caf") query.set("modalita", "caf");
  if (key.profileId) query.set("profilo", key.profileId);
  return "/guide/" + key.slug + (query.size ? "?" + query : "");
}

export function listAnchor(key: ChecklistKey) {
  return "lista-" + key.edition + "-" + key.mode + (key.profileId ? "-" + key.profileId : "");
}

type ChecklistGroup = {
  label: string;
  titles: string[];
};

export type ChecklistProgress = {
  ready: number;
  total: number;
  groups: ChecklistGroup[];
  next: string;
  outcome?: GuideOutcome;
  year?: number;
  target: "#esito" | "#percorso" | "#documenti" | "#promemoria" | "#passaggi" | "#dove";
};

export function checklistProgress(key: ChecklistKey, state: ChecklistState, path: GuidePath, documents: { title: string; detail: string }[]): ChecklistProgress {
  const first = path.options[state.answers[0]];
  const result = first && "fields" in first ? first : first?.options[state.answers[1]];
  const groups: ChecklistGroup[] = [];
  function add(label: string, titles: string[]) {
    if (titles.length) groups.push({ label, titles });
  }
  // The path is optional. Only interrupt preparation for a question already started.
  const followUp = first && "question" in first && !result;
  if (followUp) add("Percorso da completare", [first.question]);
  function summary(ready: number, total: number, next: string, target: ChecklistProgress["target"]): ChecklistProgress {
    const info = { ready, total, groups, ...(state.year && {year:state.year}), ...(state.outcome && {outcome:state.outcome}) };
    if (state.outcome === "done") return {...info, next:"Hai indicato che hai concluso. Controlla se hai ancora promemoria attivi.",target:"#esito"};
    if (state.outcome === "waiting") return {...info, next:"Conserva la ricevuta e verifica la risposta sul canale che hai usato.",target:"#esito"};
    if (state.outcome === "more") return {...info, next:"Rivedi la richiesta ricevuta e aggiorna le voci da integrare.",target:"#documenti"};
    return followUp
      ? { ...info, next: "Rispondi alla seconda domanda per aggiornare la lista.", target: "#percorso" }
      : { ...info, next, target };
  }
  if (key.mode === "caf") {
    const items = cafList(result?.preparation);
    const { ready, skip, missing, ask, pending } = cafGroups(state.items as CafState, items, state.choice);
    const total = items.length - skip.length;
    const excluded = skip.filter(({ id }) => id !== "path" && result?.preparation.caf?.first.includes(id));
    add("Da recuperare", missing.map(item => item.title));
    add("Da chiedere al CAF", ask.map(item => item.title));
    add("Voci escluse da verificare", excluded.map(item => item.title));
    add("Da controllare", pending.map(item => item.title));
    if (missing.length) return summary(ready.length, total, missing[0].detail, "#documenti");
    if (ask.length) return summary(ready.length, total, `Chiedi al CAF «${ask[0].question}»`, "#promemoria");
    if (excluded.length) return summary(ready.length, total, "Verifica se la voce esclusa serve per il percorso scelto.", "#documenti");
    if (pending.length) return summary(ready.length, total, pending[0].detail, "#documenti");
    return summary(ready.length, total, "Rileggi il promemoria e conferma con la sede cosa portare all’appuntamento.", "#promemoria");
  }
  const residence = key.edition === "pv_residenza_1" ? state.items as ResidenceState : null;
  const checked = residence ? residence.checked : state.items as string[];
  const list = residence && residenceList(documents, residence);
  const { items } = preparationList(list?.items ?? documents, result?.preparation, state.showAll);
  const missing = items.filter(item => item === result?.preparation ? state.choice !== "ready" : !checked.includes(item.title));
  const ready = items.length - missing.length;
  if (list) add("Da verificare", list.pending);
  add("Da preparare", missing.map(item => item.title));
  if (residence && !residence.housing) return summary(ready, items.length, "Indica a che titolo abiti nella nuova casa per vedere quali dati preparare.", "#documenti");
  if (residence?.extras === "unknown") return summary(ready, items.length, "Verifica su ANPR o con il Comune se servono altri allegati e aggiorna la lista.", "#documenti");
  if (missing.length) return summary(ready, items.length, missing[0].detail, "#documenti");
  return residence
    ? summary(ready, items.length, "Consulta le istruzioni per la dichiarazione su ANPR e controlla lo stato dell’invio.", "#dove")
    : summary(ready, items.length, "Segui i passaggi della guida per proseguire sul servizio ufficiale.", "#passaggi");
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

// Accept only values produced by this edition. Never persist free text, example data or files.
export function parseChecklist(value: unknown, key: ChecklistKey, path: GuidePath, titles: string[]): ChecklistState | null {
  if (!record(value)) return null;
  const { year, outcome } = value;
  if (Object.keys(value).some(k => !["answers","choice","showAll","items","year","outcome"].includes(k))) return null;
  if ("year" in value && (key.edition !== "pv_isee_1" || typeof year !== "number" || !Number.isInteger(year) || year < 2026 || year > 2099)) return null;
  if ("outcome" in value && (typeof outcome !== "string" || !Object.hasOwn(outcomeLabels,outcome))) return null;
  const { answers, choice, showAll, items } = value;
  if (!Array.isArray(answers) || answers.length > 2 || !answers.every((n) => n === 0 || n === 1)) return null;
  const primary = path.options[answers[0]];
  if (answers.length === 2 && (!primary || !("options" in primary))) return null;
  const result = primary && "fields" in primary ? primary : primary?.options[answers[1]];
  if (typeof showAll !== "boolean" || (showAll && !result?.preparation.other?.length)) return null;
  if (typeof choice !== "string" || !Object.hasOwn(cafChoices, choice)) return null;
  if (choice !== "pending" && (!result || (key.mode !== "caf" && choice !== "ready"))) return null;
  const base = { answers, choice: choice as CafChoice, showAll,
    ...(typeof year === "number" ? {year} : {}), ...(outcome ? {outcome:outcome as GuideOutcome} : {}) };
  if (key.mode === "caf") {
    if (key.edition !== "pv_isee_1" || !record(items)) return null;
    const clean = readCafState(JSON.stringify(items));
    return Object.keys(clean).length === Object.keys(items).length ? { ...base, items: clean } : null;
  }
  const residence = key.edition === "pv_residenza_1";
  const list = residence && record(items) ? items.checked : items;
  if (!Array.isArray(list) || !list.every((title) => titles.includes(title)) || new Set(list).size !== list.length) return null;
  if (!residence) return { ...base, items: list };
  if (!record(items) || Object.keys(items).length !== 3) return null;
  const clean = readResidence(JSON.stringify(items));
  if (clean.housing !== items.housing || clean.extras !== items.extras) return null;
  return { ...base, items: clean };
}
