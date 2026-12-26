import test from "node:test";
import assert from "node:assert/strict";
import { calendarFile, monthGrid, suggestion } from "../lib/dashboard/agenda.ts";
import { parseSchedule, beforeDeadline } from "../lib/pratiche/checklist-schedule.ts";

test("proposte solo per date valide delle bollette, con precedenza alle ambiguità", () => {
  const bill = { type: "BOLLETTA_GAS", due: "2028-02-29", verified: true, ambiguous: [], corrected: [] };
  assert.deepEqual(suggestion(bill), { suggested: bill.due, uncertain: false });
  assert.equal(suggestion({ ...bill, verified: false }).uncertain, true);
  assert.equal(suggestion({ ...bill, verified: false, corrected: ["scadenza"] }).uncertain, false);
  assert.equal(suggestion({ ...bill, ambiguous: ["scadenza"] }).uncertain, true);
  assert.equal(suggestion({ ...bill, type: "BUSTA_PAGA" }).suggested, null);
  assert.deepEqual(suggestion({ ...bill, due: "2027-02-29" }), { suggested: null, uncertain: true });
});

test("calendario da lunedì, anni bisestili e promemoria da 15 giorni", () => {
  assert.equal(monthGrid("2028-02").at(-1), "2028-02-29");
  assert.equal(monthGrid("2027-02")[0], "2027-02-01");
  assert.equal(monthGrid("2027-08")[6], "2027-08-01");
  assert.equal(beforeDeadline("2028-01-05", 15), "2027-12-21");
  const dates = { due: "2028-01-05", remind: null, kind: null, done: true };
  assert.deepEqual(parseSchedule(dates), dates);
  assert.equal(parseSchedule({ ...dates, done: "true" }), undefined);
});

test("iCalendar usa date intere, UID distinti e nessun dettaglio del documento", () => {
  const events = [true, false].map(reminder => ({ day: "2028-03-26", reminder, id: "x".repeat(90) + reminder, title: "privato" }));
  const file = calendarFile(events, new Date("2028-01-01T10:00:00Z"));
  assert.equal(file.match(/DTSTART;VALUE=DATE:20280326/g)?.length, 2);
  assert.doesNotMatch(file, /privato/);
  assert.ok(file.split("\r\n").every(line => line.length <= 75));
  assert.equal(new Set(file.replaceAll("\r\n ", "").match(/UID:.+/g)).size, 2);
});
