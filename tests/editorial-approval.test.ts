import { reviewPage } from "../lib/cms/priorities.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { differences, emphasis } from "../lib/cms/changes.ts";
import { hash, sourceReport, type Reading } from "../lib/cms/validation.ts";

test("Confronto per campo indipendente dall'ordine delle chiavi e con caratteri Unicode", () => {
  const a = { title: "Città", guide: { steps: [{ text: "Prima" }] } };
  assert.deepEqual(differences(a, { guide: a.guide, title: a.title }), []);
  const changes = differences(a, { title: "Città nuova", guide: { steps: [], checks: ["Controllo"] } });
  assert.deepEqual(
    changes.map((c) => [c.before, c.after]),
    [
      ["Città", "Città nuova"],
      ["Prima", undefined],
      [undefined, "Controllo"],
    ],
  );
  assert.deepEqual(emphasis("Città 🟢 oggi", "Città 🔴 oggi")("after"), ["Città ", "🔴", " oggi"]);
});

const href = "https://www.inps.it/esempio";
const id = hash(href);
const content = [{ href }, { source: { href: href + "#a" } }];
const now = new Date();
const reading: Reading = {
  id,
  digest: "a",
  firstDigest: "a",
  status: 200,
  error: null,
  checkedAt: now,
  successAt: now,
};
const check = (patch: Partial<Reading>) =>
  sourceReport(content, new Map([[id, { ...reading, ...patch }]]), new Map([[id, "a"]]), now.getTime());
test("Un solo controllo per URL, con blocco per fonti assenti, non autorizzate o rimosse", () => {
  assert.equal(check({}).checks.length, 1);
  for (const value of [[], { href: "https://example.invalid/path" }])
    assert.ok(sourceReport(value, new Map(), new Map()).blocked);
  for (const status of [404, 410]) assert.ok(check({ status, error: "http" }).blocked);
  assert.ok(check({ error: "address" }).blocked);
});
test("La conferma decade al cambio della fonte o dello stato di lettura", () => {
  const clean = check({});
  assert.equal(clean.checks[0].level, "ok");
  for (const patch of [
    { digest: "b" },
    { status: 403, error: "http" },
    { successAt: new Date(now.getTime() - 49 * 3600000) },
  ]) {
    const result = check(patch);
    assert.equal(result.manual, 1);
    assert.equal(result.blocked, false);
    assert.notEqual(result.token, clean.token);
  }
});

test("Priorità per guida e avvisi per fonte condivisa restano distinti", () => {
  const rows = [
    { report: check({}) },
    { report: check({ digest: "b" }) },
    { report: check({ status: 410 }) },
    { report: check({}), problem: "Errore nella guida" },
    { report: sourceReport([], new Map(), new Map()) },
  ];
  const page = reviewPage(rows, "all", "");
  assert.deepEqual(page.counts, { all: 5, blocked: 3, manual: 1, clear: 1 });
  assert.equal(page.sources.length, 1);
  assert.deepEqual(page.sources[0], { id, label: href, href, total: 4, alerts: 2, blocked: 1 });
  const filtered = reviewPage(rows, "blocked", id);
  assert.deepEqual(filtered.visible, [rows[2], rows[3]]);
  assert.equal(filtered.counts.all, 4);
  assert.deepEqual(reviewPage(rows, "manual", id).visible, [rows[1]]);
  assert.deepEqual(reviewPage(rows.slice(0, 1), "all", "").sources, []);
});
