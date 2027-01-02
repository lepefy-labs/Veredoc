import { safeCallbackPath } from "../lib/security/redirect.ts";
import test from "node:test";
import assert from "node:assert/strict";
import {
  assess,
  blank,
  checked,
  ids,
  isBenefit,
  sources,
  suggestedBenefits,
} from "../lib/opportunities/benefits.ts";
import {
  choices,
  defaults,
  parseAnswers,
  parsePolicy,
  status,
  storedPolicy,
  suggest,
} from "../lib/opportunities/engine.ts";

test("Sette misure con fonti ufficiali e sospensione dopo la revisione", () => {
  assert.equal(ids.length, 7);
  for (const id of ids) {
    assert.ok(sources(id).length);
    assert.equal(safeCallbackPath("/bonus?misura=" + id), "/bonus?misura=" + id);
    assert.equal(safeCallbackPath("/bonus?misura=" + id + "&profilo=altro"), "/dashboard");
    for (const source of sources(id)) {
      const url = new URL(source.url);
      assert.equal(url.protocol, "https:");
      assert.ok(["www.inps.it", "www.arera.it"].includes(url.hostname));
    }
    assert.equal(assess(id, blank, checked).kind, "review");
    assert.equal(assess(id, { ...blank, minor: "within", utilities: "low" }, "2027-04-01").kind, "stale");
    assert.ok(choices(id).includes("granted"));
  }
  assert.equal(isBenefit("constructor"), false);
  assert.equal(isBenefit("caf"), false);
  assert.equal(status("submitted"), "open");
  assert.equal(status("denied"), "closed");
  assert.ok(!choices("water").includes("submitted"));
});
test("ARERA: fascia intermedia richiede il numero di figli, TARI usa la DSU precedente", () => {
  const filters = { ...blank, utilities: "middle", previous: "middle" } as const;
  for (const id of ["electricity", "heating", "water"] as const) {
    assert.equal(assess(id, filters, checked).kind, "review");
    assert.equal(assess(id, { ...filters, large: "yes" }, checked).kind, "possible");
    assert.equal(assess(id, { ...filters, large: "no" }, checked).kind, "outside");
    assert.equal(assess(id, { ...filters, utilities: "high", large: "yes" }, checked).kind, "outside");
    assert.equal(assess(id, { ...filters, utilities: "low" }, checked).kind, "possible");
  }
  assert.equal(assess("waste", { ...filters, large: "yes" }, checked).kind, "review");
  assert.equal(assess("waste", { ...filters, large: "yes", previousLarge: "no" }, checked).kind, "outside");
  assert.match(assess("waste", { ...filters, previousLarge: "yes" }, checked).text, /2026/);
});
test("INPS: indicatore del minore separato e casi di età da approfondire", () => {
  assert.equal(assess("newborn", { ...blank, utilities: "low" }, checked).kind, "review");
  assert.equal(assess("newborn", { ...blank, minor: "within" }, checked).kind, "possible");
  assert.equal(assess("newborn", { ...blank, minor: "over" }, checked).kind, "outside");
  assert.equal(assess("children", { ...blank, age: "older" }, checked).kind, "review");
  assert.equal(assess("nursery", { ...blank, nido: "third" }, checked).kind, "review");
  assert.deepEqual(suggestedBenefits(["light", "birth", "children", "electricity"]), [
    "newborn",
    "children",
    "electricity",
  ]);
});
test("Priorità e sospensioni della fase 45 sono mantenute, isolamento dei collegamenti per profilo", () => {
  const legacy = Object.fromEntries(
    ["caf", "move", "pay", "job", "birth", "children", "nursery", "light", "gas", "switched"].map((t) => [t, 0]),
  );
  assert.equal(parsePolicy(legacy), null);
  const policy = storedPolicy(legacy);
  assert.equal(policy.children, 0);
  assert.equal(policy.pay, 0);
  assert.equal(policy.water, defaults.water);
  assert.equal(parseAnswers(["water", "water"]), null);
  const actions = suggest(["pay", "water", "caf"], {}, policy, "p1", [], [], new Set(), checked);
  assert.deepEqual(
    actions.map((a) => a.href),
    ["/bonus?profilo=p1&misura=water#water"],
  );
  assert.equal(
    suggest(["water"], { water: { value: "granted", day: checked } }, policy, "p1", [], [], new Set(), checked)
      .length,
    0,
  );
});
