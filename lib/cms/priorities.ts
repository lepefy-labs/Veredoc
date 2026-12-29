import type { Report } from "./validation.ts";

type Row = { problem?: string; report: Report };
export const priorities = {
  all: "Tutte",
  blocked: "Bloccate",
  manual: "Verifica manuale",
  clear: "Senza avvisi",
};
export type Priority = keyof typeof priorities;
export function priority(row: Row) {
  if (row.problem || row.report.blocked) return "blocked";
  return row.report.manual ? "manual" : "clear";
}

export function reviewPage<T extends Row>(rows: T[], filter: Priority, source: string) {
  const shared = new Map<
    string,
    { id: string; href: string; label: string; total: number; alerts: number; blocked: number }
  >();
  const counts = { all: 0, blocked: 0, manual: 0, clear: 0 };
  const visible: T[] = [];
  for (const row of rows) {
    let matches = !source;
    // The server already groups URL fragments once per draft.
    for (const check of row.report.checks) {
      const { id, href, label, level } = check;
      if (id === source) matches = true;
      const item = shared.get(id) ?? { id, href: href.split("#")[0], label, total: 0, alerts: 0, blocked: 0 };
      item.total++;
      if (level !== "ok") item.alerts++;
      if (level === "blocked") item.blocked++;
      shared.set(id, item);
    }
    if (!matches) continue;
    const key = priority(row);
    counts.all++;
    counts[key]++;
    if (filter === "all" || key === filter) visible.push(row);
  }
  const sources = [...shared.values()]
    .filter((s) => s.total > 1 && s.alerts > 0)
    .sort((a, b) => b.blocked - a.blocked || b.alerts - a.alerts || a.label.localeCompare(b.label, "it"));
  return { counts, visible, sources };
}
