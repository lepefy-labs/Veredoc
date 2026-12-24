import assert from "node:assert/strict";
import test from "node:test";
import { agendaWindow, beforeDeadline, parseSchedule, scheduleEvents, splitSavedChecklist, todayInRome } from "../lib/pratiche/checklist-schedule.ts";
import { emptyChecklist, parseChecklist, type ChecklistKey } from "../lib/pratiche/checklist-state.ts";
import { guidePath } from "../lib/pratiche/guide-paths.ts";

const schedule = { due: "2028-03-01", remind: "2028-02-29", kind: "review" } as const;

test("l’agenda lascia sempre visibili gli eventi di oggi anche con molte scadenze arretrate", () => {
  const events = (days: number[]) => days.map(days => ({ days }));
  assert.deepEqual(agendaWindow(events([-8, 3, 0, -4, 0, 0, 0, -1])), {
    visible: events([-1, 0, 0, 0, 0]), remaining: events([-8, -4, 3]),
  });
  assert.deepEqual(agendaWindow(events([-5, -2, -3, -1])).visible, events([-3, -2, -1]));
  assert.deepEqual(agendaWindow(events([10, 4, 1, 8])).visible, events([1, 4, 8]));
});

test("le date personali sono indipendenti e il promemoria può coincidere con la scadenza", () => {
  for (const dates of [schedule, { ...schedule, due: null }, { ...schedule, remind: schedule.due },
    { due: schedule.due, remind: null, kind: null }, null]) {
    assert.deepEqual(parseSchedule(dates), dates);
  }
  for (const invalid of [undefined, [], {}, false, { due: null, remind: null, kind: null },
    { ...schedule, due: "2028-02-28" }, { ...schedule, due: "2028-04-31" },
    { ...schedule, remind: "2027-02-29" }, { ...schedule, remind: "2028-02-20T12:00Z" },
    { ...schedule, remind: null }, { ...schedule, kind: null }, { ...schedule, due: 2028 },
    { ...schedule, kind: "constructor" }, { ...schedule, notes: "test" }]) {
    assert.equal(parseSchedule(invalid), undefined);
  }
});

test("la data di Roma e gli anticipi non cambiano con l’ora legale o il fuso del dispositivo", () => {
  assert.equal(todayInRome(new Date("2026-03-28T22:59Z")), "2026-03-28");
  assert.equal(todayInRome(new Date("2026-03-28T23:00Z")), "2026-03-29");
  assert.equal(todayInRome(new Date("2026-03-29T22:00Z")), "2026-03-30");
  assert.equal(todayInRome(new Date("2026-10-25T22:00Z")), "2026-10-25");
  assert.equal(beforeDeadline("2028-03-01", 1), "2028-02-29");
  assert.equal(beforeDeadline("2026-03-30", 3), "2026-03-27");
  assert.equal(beforeDeadline("2027-01-02", 7), "2026-12-26");
  assert.equal(beforeDeadline("", 1), "");
});

test("le date restano visibili dopo il giorno scelto, con lo scarto in giorni di calendario", () => {
  assert.deepEqual(scheduleEvents(schedule, "2028-02-29").map(e => [e.label, e.days]), [
    ["Controllare la lista", 0], ["Scadenza", 1],
  ]);
  assert.deepEqual(scheduleEvents(schedule, "2028-03-02").map(e => e.days), [-2, -1]);
  assert.deepEqual(scheduleEvents({ ...schedule, due: null }, "2028-02-22").map(e => e.days), [7]);
});

test("i salvataggi precedenti rimangono leggibili e le date non entrano nelle bozze della guida", () => {
  const key: ChecklistKey = { edition: "pv_isee_1", slug: "preparazione-dsu-isee", mode: "caf" };
  const path = guidePath(key.edition)!;
  const state = { ...emptyChecklist(key), answers: [1], items: { family: "ready" } };
  assert.deepEqual(splitSavedChecklist(state), { state, schedule: null });
  assert.deepEqual(splitSavedChecklist({ ...state, schedule }), { state, schedule });
  assert.deepEqual(splitSavedChecklist({ ...state, schedule: "test" }), { state, schedule: null });
  assert.equal(parseChecklist({ ...state, schedule }, key, path, []), null);
  assert.deepEqual(parseChecklist(splitSavedChecklist({ ...state, schedule }).state, key, path, []), state);
});
