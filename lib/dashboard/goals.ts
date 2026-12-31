import {
  calendarDate,
  daysBetween,
  scheduleEvents,
  type ChecklistSchedule,
} from "../pratiche/checklist-schedule.ts";
import { parsePeriod } from "../insights/period.ts";

export type Category = "practices" | "documents" | "checks" | "dates" | "savings";
export type Goal = {
  key: string;
  category: Category;
  title: string;
  label: string;
  detail: string;
  href: string;
  action: string;
  priority: number;
  progress?: [number, number];
  schedule?: ChecklistSchedule | null;
  proposed?: string;
  missing?: string;
  timing?: { label: string; href: string };
};

// Keep different actions reachable in each category, but only one per item on the overview.
export function prioritize(goals: Goal[], today: string, category?: Category) {
  const ranked = goals.flatMap<Goal & { day?: string }>((goal) => {
    if (goal.category !== "dates") return [goal];
    if (goal.proposed) {
      const days = daysBetween(today, goal.proposed);
      return [
        {
          ...goal,
          priority: days < 0 ? 48 : days < 7 ? 18 : 58,
          label: "Data da confermare · " + calendarDate(goal.proposed),
        },
      ];
    }
    if (!goal.schedule || goal.schedule.done) return [];
    const events = scheduleEvents(goal.schedule, today);
    // A missed reminder must not obscure a due date that has arrived.
    const event = events.find((e) => !e.reminder && e.days <= 0) ?? events.find((e) => e.days >= 0) ?? events[0];
    if (!event) return [];
    const timing =
      event.days < 0
        ? event.reminder
          ? "Promemoria passato"
          : "Scadenza superata"
        : (event.reminder ? "Promemoria" : "Scadenza") +
          (event.days === 0 ? " oggi" : event.days === 1 ? " domani" : "");
    return [
      {
        ...goal,
        label: timing + " · " + calendarDate(event.day),
        detail: event.reminder ? event.label : goal.detail,
        priority:
          event.days < 0
            ? event.reminder
              ? 45
              : 0
            : event.days === 0
              ? 1
              : event.days < 7
                ? 10 + event.days
                : 60,
        day: event.day,
      },
    ];
  });
  const dates = new Map(ranked.filter((g) => g.category === "dates").map((g) => [g.key, g]));
  const lists = new Map(ranked.filter((g) => g.category === "practices").map((g) => [g.key, g]));
  const items = ranked
    .map((g) => ({ ...g, day: g.day ?? g.proposed ?? "" }))
    .sort((a, b) => a.priority - b.priority || a.day.localeCompare(b.day));
  const distinct = new Map<string, Goal>();
  for (const item of items) {
    if ((category && category !== item.category) || distinct.has(item.key)) continue;
    const date = dates.get(item.key);
    const list = lists.get(item.key);
    if (date && list && category !== "dates") {
      distinct.set(item.key, { ...list, priority: item.priority, timing: { label: date.label, href: date.href } });
    } else if (date && item.category === "checks") {
      distinct.set(item.key, { ...item, timing: { label: date.label, href: date.href } });
    } else distinct.set(item.key, item);
  }
  return [...distinct.values()];
}

type Candidate = { id: string; profileId: string; type: string; analysis: unknown };
// Never resurrect an older tariff just because the newest bill has an incomplete comparison.
export function latestBills(rows: Candidate[]) {
  const groups = new Map<string, { id: string; end: number; duplicate: boolean }>();
  for (const row of rows) {
    if (row.type !== "BOLLETTA_LUCE" && row.type !== "BOLLETTA_GAS") continue;
    const period = parsePeriod((row.analysis as { periodo?: unknown } | null)?.periodo);
    if (!period) continue;
    const key = row.profileId + "|" + row.type;
    const last = groups.get(key);
    if (!last || period.end > last.end) groups.set(key, { id: row.id, end: period.end, duplicate: false });
    else if (period.end === last.end) last.duplicate = true;
  }
  return [...groups.values()].filter((g) => !g.duplicate).map((g) => g.id);
}
