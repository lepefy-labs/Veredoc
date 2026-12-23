import type { Preparation } from "./guide-paths.ts";

type DocumentItem = { title: string; detail: string };

// Use the original titles used by saved checklists. Unknown titles stay visible.
export function preparationList(documents: DocumentItem[], plan?: Preparation, showAll = false) {
  if (!plan) return { items: documents, other: [] };
  const first = documents.filter(({ title }) => title === plan.first);
  const rest = documents.filter(({ title }) => title !== plan.first);
  const other = rest.filter(({ title }) => plan.other?.includes(title));
  const common = rest.filter(({ title }) => !plan.other?.includes(title));
  return { items: [plan, ...first, ...common, ...(showAll ? other : [])], other };
}
