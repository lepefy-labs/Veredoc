import { validDay, type ChecklistSchedule } from "../pratiche/checklist-schedule.ts";

export type DocumentDates = {
  id: string;
  revision: string;
  outcome?: string;
  title: string;
  schedule: ChecklistSchedule | null;
  suggested: string | null;
  uncertain: boolean;
};

export function suggestion(row: {
  type: string; due: unknown; verified: unknown; ambiguous: unknown; corrected: unknown;
}) {
  const bill = row.type.startsWith("BOLLETTA_");
  const suggested = bill && validDay(row.due) ? row.due : null;
  const ambiguous = Array.isArray(row.ambiguous) && row.ambiguous.includes("scadenza");
  const corrected = Array.isArray(row.corrected) && row.corrected.includes("scadenza");
  return { suggested, uncertain: bill && (ambiguous || (!!row.due && (!suggested || (!corrected && row.verified !== true)))) };
}

export function monthGrid(month: string) {
  const first = new Date(month + "-01T00:00:00Z");
  const offset = (first.getUTCDay() + 6) % 7;
  const last = new Date(first);
  last.setUTCMonth(first.getUTCMonth() + 1, 0);
  return Array.from({ length: offset + last.getUTCDate() }, (_, i) =>
    i < offset ? "" : month + "-" + String(i - offset + 1).padStart(2, "0"));
}

// A local snapshot with stable IDs. No upload of document names to a calendar provider.
export function calendarFile(events: { id: string; day: string; reminder: boolean }[], now: Date) {
  const stamp = now.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Veredoc//Agenda//IT",
    ...events.flatMap(event => [
      "BEGIN:VEVENT", ("UID:" + encodeURIComponent(event.id) + "@veredoc.it").replace(/.{70}(?=.)/g, "$&\r\n "),
      "DTSTAMP:" + stamp, "DTSTART;VALUE=DATE:" + event.day.replaceAll("-", ""),
      "SUMMARY:" + (event.reminder ? "Promemoria" : "Scadenza") + " Veredoc",
      "URL:https://www.veredoc.it/dashboard#scadenzario", "END:VEVENT",
    ]), "END:VCALENDAR", ""].join("\r\n");
}
