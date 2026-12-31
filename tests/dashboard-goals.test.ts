import { test } from "node:test";
import assert from "node:assert/strict";
import { prioritize, latestBills, type Goal } from "../lib/dashboard/goals.ts";

const today = "2026-04-04";
const goal: Goal = {
  key: "a",
  category: "dates",
  title: "A",
  action: "Vedi",
  label: "Data",
  detail: "Verifica",
  href: "#a",
  priority: 60,
  schedule: { due: today, remind: "2026-04-02", kind: "payment" },
};

test("una data per obiettivo, la scadenza di oggi supera un promemoria passato", () => {
  const review: Goal = { ...goal, category: "checks", priority: 3 };
  const rows = [
    review,
    goal,
    { ...goal, key: "b", schedule: { ...goal.schedule!, due: "2026-04-01" } },
    { ...goal, key: "c", schedule: { ...goal.schedule!, done: true as const } },
  ];
  const sorted = prioritize(rows, today);
  assert.deepEqual(
    sorted.map((r) => r.key),
    ["b", "a"],
  );
  assert.match(sorted[1].label, /Scadenza oggi/);
  assert.equal(prioritize(rows, today, "checks")[0].category, "checks");
  assert.match(prioritize(rows, "2026-04-02", "dates")[1].label, /Promemoria oggi/);
});

test("data suggerita sempre distinta da una scadenza confermata", () => {
  const proposed = { ...goal, key: "b", schedule: null, proposed: "2026-04-01" };
  const sorted = prioritize([proposed, goal], today);
  assert.match(sorted[1].label, /Data da confermare/);
  assert.equal(prioritize([{ ...goal, schedule: null }], today).length, 0);
});

test("il periodo più recente prevale sull’ordine di caricamento, per profilo e servizio", () => {
  const bill = { id: "a", profileId: "casa", type: "BOLLETTA_LUCE", analysis: { periodo: "04/2026" } };
  const rows = [
    bill,
    { ...bill, id: "b", analysis: { periodo: "03/2026" } },
    { ...bill, id: "c", profileId: "altro" },
    { ...bill, id: "d", type: "BOLLETTA_GAS" },
  ];
  assert.deepEqual(latestBills(rows), ["a", "c", "d"]);
  assert.deepEqual(latestBills([...rows, { ...bill, id: "dup" }]), ["c", "d"]);
  assert.deepEqual(latestBills([{ ...bill, analysis: { periodo: "aprile" } }]), []);
});

test("una sola scheda collega la lista alla sua data senza confonderla con un’altra pratica", () => {
  const list: Goal = {
    ...goal,
    category: "practices",
    href: "/guide/test#documenti",
    action: "Riprendi la lista",
    priority: 32,
  };
  const rows = [goal, list, { ...list, key: "online" }];
  const overview = prioritize(rows, today);
  assert.equal(overview.length, 2);
  assert.equal(overview[0].href, list.href);
  assert.equal(overview[0].timing?.href, goal.href);
  assert.equal(prioritize(rows, today, "dates")[0].href, goal.href);
});
