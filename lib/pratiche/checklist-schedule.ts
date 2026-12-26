export const reminderKinds = {
  payment: "Verificare il pagamento",
  document: "Controllare il documento",
  prepare: "Preparare i documenti",
  review: "Controllare la lista",
  appointment: "Appuntamento",
  submit: "Inviare la richiesta",
  status: "Verificare l’esito",
};

export type ChecklistSchedule = {
  done?: true;
  due: string | null;
  remind: string | null;
  kind: keyof typeof reminderKinds | null;
};

const rome = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit" });
const italian = new Intl.DateTimeFormat("it-IT", { timeZone: "UTC", dateStyle: "medium" });

export function todayInRome(now = new Date()) {
  return rome.format(now);
}

// Calendar days, not instants. Use UTC for arithmetic even on a clock-change weekend.
export function calendarDate(day: string) {
  return italian.format(new Date(day));
}

export function daysBetween(from: string, to: string) {
  return (Date.parse(to) - Date.parse(from)) / 86400000;
}

export function validDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const day = new Date(value);
  return Number.isFinite(day.getTime()) && day.toISOString().slice(0, 10) === value;
}

export function beforeDeadline(due: string, days: number) {
  if (!validDay(due)) return "";
  const date = new Date(Date.parse(due) - days * 86400000).toISOString().slice(0, 10);
  return validDay(date) ? date : "";
}

// null explicitly clears both dates. Invalid input must never clear a saved reminder.
export function parseSchedule(value: unknown): ChecklistSchedule | null | undefined {
  if (value === null) return null;
  if (!value || typeof value !== "object" || Array.isArray(value)) return;
  const { due, remind, kind, done } = value as Record<string, unknown>;
  const completed = done === true ? { done: true as const } : {};
  if (Object.keys(value).length !== (done === true ? 4 : 3)) return;
  if (due !== null && !validDay(due)) return;
  if (remind !== null && !validDay(remind)) return;
  if (remind === null) return due && kind === null ? { due, remind, kind, ...completed } : undefined;
  if (due && remind > due) return;
  if (typeof kind !== "string" || !Object.hasOwn(reminderKinds, kind)) return;
  return { ...completed, due, remind, kind: kind as keyof typeof reminderKinds };
}

// The guide's four-field state and anonymous drafts never contain account dates.
export function splitSavedChecklist(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return { state: value, schedule: null };
  const { schedule, ...state } = value as Record<string, unknown>;
  return { state, schedule: parseSchedule(schedule) ?? null };
}

export function scheduleEvents(schedule: ChecklistSchedule, today: string) {
  const events = [];
  if (schedule.remind && schedule.kind) {
    const day = schedule.remind;
    events.push({ day, label: reminderKinds[schedule.kind], reminder: true, days: daysBetween(today, day) });
  }
  if (schedule.due) {
    const day = schedule.due;
    events.push({ day, label: "Scadenza", reminder: false, days: daysBetween(today, day) });
  }
  return events;
}

// Show a chronological window around today, including the last missed event.
export function agendaWindow<T extends { days: number }>(events: T[]) {
  const sorted = [...events].sort((a, b) => a.days - b.days);
  const past = sorted.filter(event => event.days < 0).length;
  const throughToday = sorted.filter(event => event.days <= 0).length;
  const start = Math.max(0, Math.min(past - 1, sorted.length - 3));
  const end = Math.max(start + 3, throughToday);
  return {
    visible: sorted.slice(start, end),
    remaining: [...sorted.slice(0, start), ...sorted.slice(end)],
  };
}
