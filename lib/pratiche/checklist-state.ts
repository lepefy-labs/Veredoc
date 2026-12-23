import { cafChoices, cafGroups, cafList, readCafState, type CafChoice, type CafState } from "./caf-checklist.ts";
import { readResidence, residenceList, type ResidenceState } from "./residence-checklist.ts";
import { preparationList } from "./preparation-list.ts";
import type { GuidePath } from "./guide-paths.ts";

export type ChecklistKey = { edition: string; slug: string; mode: "guide" | "caf" };
export type ChecklistState = {
  answers: number[];
  choice: CafChoice;
  showAll: boolean;
  items: CafState | ResidenceState | string[];
};
export type SavedList = { state: ChecklistState; revision: string; updatedAt: string };
export type ChecklistAccount = { userId: string; saved: SavedList | null } | null | "unavailable";

export function emptyChecklist(key: ChecklistKey): ChecklistState {
  return {
    answers: [], choice: "pending", showAll: false,
    items: key.mode === "caf" ? {} : key.edition === "pv_residenza_1" ? readResidence("") : [],
  };
}

export function checklistUrl(key: ChecklistKey) {
  return "/guide/" + key.slug + (key.mode === "caf" ? "?modalita=caf" : "");
}

export function checklistProgress(key: ChecklistKey, state: ChecklistState, path: GuidePath, documents: { title: string; detail: string }[]) {
  const first = path.options[state.answers[0]];
  const result = first && "fields" in first ? first : first?.options[state.answers[1]];
  const target = first && !result ? "#percorso" : "#documenti";
  if (key.mode === "caf") {
    const items = cafList(result?.preparation);
    const groups = cafGroups(state.items as CafState, items, state.choice);
    return { ready: groups.ready.length, total: items.length - groups.skip.length, target };
  }
  const residence = key.edition === "pv_residenza_1" ? state.items as ResidenceState : null;
  const checked = residence ? residence.checked : state.items as string[];
  const base = residence ? residenceList(documents, residence).items : documents;
  const { items } = preparationList(base, result?.preparation, state.showAll);
  const ready = items.filter((item) => item === result?.preparation ? state.choice === "ready" : checked.includes(item.title));
  return { ready: ready.length, total: items.length, target };
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

// Accept only values produced by this edition. Never persist free text, example data or files.
export function parseChecklist(value: unknown, key: ChecklistKey, path: GuidePath, titles: string[]): ChecklistState | null {
  if (!record(value) || Object.keys(value).length !== 4) return null;
  const { answers, choice, showAll, items } = value;
  if (!Array.isArray(answers) || answers.length > 2 || !answers.every((n) => n === 0 || n === 1)) return null;
  const primary = path.options[answers[0]];
  if (answers.length === 2 && (!primary || !("options" in primary))) return null;
  const result = primary && "fields" in primary ? primary : primary?.options[answers[1]];
  if (typeof showAll !== "boolean" || (showAll && !result?.preparation.other?.length)) return null;
  if (typeof choice !== "string" || !Object.hasOwn(cafChoices, choice)) return null;
  if (choice !== "pending" && (!result || (key.mode !== "caf" && choice !== "ready"))) return null;
  const base = { answers, choice: choice as CafChoice, showAll };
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
