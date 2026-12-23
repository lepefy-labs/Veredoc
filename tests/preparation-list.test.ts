import assert from "node:assert/strict";
import test from "node:test";
import { editorialGuideIds, practicalGuide } from "../lib/pratiche/guide-content.ts";
import { guidePath } from "../lib/pratiche/guide-paths.ts";
import { preparationList } from "../lib/pratiche/preparation-list.ts";
import { cafGroups, cafItems, cafList, readCafState } from "../lib/pratiche/caf-checklist.ts";

function plansFor(id: string) {
  const path = guidePath(id);
  assert.ok(path);
  return path.options.flatMap((option) => "fields" in option ? [option] : option.options)
    .map(({ preparation }) => preparation);
}

test("ogni caso aggiunge una voce distinta e mantiene recuperabili tutti i documenti originali", () => {
  for (const id of editorialGuideIds) {
    const documents = practicalGuide(id)!.documents;
    const original = documents.map(({ title }) => title);
    const plans = plansFor(id);
    assert.deepEqual(preparationList(documents).items, documents);
    assert.equal(new Set(plans.map(({ title }) => title)).size, 3, id);
    for (const plan of plans) {
      assert.ok(plan.title.trim() && plan.detail.trim(), id);
      assert.ok(!original.includes(plan.title), id);
      const { items, other } = preparationList(documents, plan);
      assert.equal(items[0], plan);
      assert.ok(items.length >= 2, id);
      if (plan.first) assert.equal(items[1].title, plan.first, id);
      assert.deepEqual(other.map(({ title }) => title).sort(), [...(plan.other ?? [])].sort(), id);
      const all = preparationList(documents, plan, true);
      assert.deepEqual(all.items, [...items, ...other]);
      assert.deepEqual(all.items.slice(1).map(({ title }) => title).sort(), [...original].sort(), id);
      assert.deepEqual(documents.map(({ title }) => title), original);
    }
  }
});

test("il CAF mette in evidenza i documenti pertinenti e tiene separata la risposta temporanea", () => {
  const stored = readCafState('{"balance":"ready","lease":"skip","path":"ready"}');
  assert.deepEqual(stored, { balance: "ready", lease: "skip" });
  for (const plan of plansFor("pv_isee_1")) {
    assert.ok(plan.caf && plan.caf.question.trim());
    const items = cafList(plan);
    assert.equal(items.length, cafItems.length + 1);
    assert.equal(items[0].id, "path");
    assert.deepEqual(items.slice(1, 1 + plan.caf.first.length).map(({ id }) => id), plan.caf.first);
    const groups = cafGroups(stored, items, "ask");
    assert.deepEqual(groups.ready.map(({ id }) => id), ["balance"]);
    assert.deepEqual(groups.skip.map(({ id }) => id), ["lease"]);
    assert.equal(groups.ask[0].question, plan.caf.question);
    assert.equal(cafGroups(stored, items).pending[0].id, "path");
  }
  assert.equal(cafList(), cafItems);
  assert.deepEqual(stored, { balance: "ready", lease: "skip" });
});
