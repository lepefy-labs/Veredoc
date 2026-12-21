import { strict as assert } from "node:assert";
import { test } from "node:test";
import { cafGroups, cafItems, readCafState } from "../lib/pratiche/caf-checklist.ts";

test("il conto può essere incompleto e le esclusioni non contano come documenti pronti", () => {
  const groups = cafGroups({ balance: "ready", average: "ask", lease: "skip", income: "missing" });
  assert.deepEqual(groups.ready.map((item) => item.id), ["balance"]);
  assert.deepEqual(groups.ask.map((item) => item.id), ["average"]);
  assert.deepEqual(groups.skip.map((item) => item.id), ["lease"]);
  assert.equal(groups.pending.length, cafItems.length - 4);
  assert.equal(cafGroups({}).pending.length, cafItems.length);
});

test("i dati locali corrotti o non riconosciuti non entrano nel promemoria", () => {
  for (const value of [null, "", "null", "[]", "{", "42"]) assert.deepEqual(readCafState(value), {});
  const raw = JSON.stringify({ family: "skip", income: "pending", balance: "ready", extra: "constructor", name: "test" });
  assert.deepEqual(readCafState(raw), { balance: "ready" });
});
