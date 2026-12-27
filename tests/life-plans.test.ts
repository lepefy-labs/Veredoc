import test from "node:test";
import assert from "node:assert/strict";
import { plans, matchingPlans, savedPlan, planKey, planProgress, planRows, parsePlan, sources } from "../lib/pratiche/life-plans.ts";

test("piani: tutte le combinazioni producono voci uniche, fonti e progressi coerenti", () => {
  let total = 0;
  for (const plan of plans) {
    const key = planKey(plan);
    assert.equal(savedPlan(key), plan);
    assert.equal(savedPlan({ ...key, mode: "caf" }), undefined);
    assert.equal(savedPlan({ ...key, edition: "pv_isee_1" }), undefined);
    const cases = plan.questions.reduce<number[][]>((prev, [, ...choices]) =>
      prev.flatMap(row => choices.map((_, i) => [...row, i])), [[]]);
    for (const answers of cases) {
      total++;
      const { ids, tasks, documents } = planRows(plan, answers);
      assert.ok(tasks.length && documents.length);
      assert.equal(new Set(ids).size, ids.length);
      for (const task of tasks) {
        assert.ok(task.id && task.title && task.detail);
        assert.equal(new URL(sources[task.source].url).protocol, "https:");
      }
      const state = parsePlan({ answers, choice: "pending", showAll: false, items: ids }, plan);
      assert.ok(state);
      const result = planProgress(plan, state);
      assert.equal(result.ready, result.total);
      assert.deepEqual(result.groups, []);
      assert.equal(planProgress(plan, { ...state, items: [] }).next, tasks[0].title);
    }
  }
  assert.equal(total, 58);
});

test("piani: scarta campi arbitrari, risposte incomplete, duplicati e attività non applicabili", () => {
  const valid = { answers: [0, 0, 0], items: ["voltura"], choice: "pending", showAll: false };
  for (const patch of [{ extra: true }, { answers: [0] }, { answers: [3,0,0] }, { answers: [0,1.5,0] },
    { answers: [0,1,0] }, { items: ["voltura","voltura"] }, { items: ["testo libero"] }, { items: {} },
    { showAll: true }, { choice: "ready" }]) assert.equal(parsePlan({ ...valid, ...patch }, plans[0]), null);
});

test("piani: domande e percorsi pertinenti, senza promesse di ammissibilità", () => {
  const [home, child, job] = plans;
  assert.deepEqual(matchingPlans("Ho cambiato casa"), [home]);
  assert.deepEqual(matchingPlans("È nata mia figlia"), [child]);
  assert.deepEqual(matchingPlans("NASpI"), [job]);
  assert.deepEqual(matchingPlans("pensionato"), []);
  assert.deepEqual(planRows(home, [2,3,1]).tasks.map(t => t.id), ["tari"]);
  assert.deepEqual(planRows(child, [1,0,0,1]).tasks.map(t => t.id), ["pediatra","aggiornamento","bonus"]);
  assert.deepEqual(planRows(job, [0,0,0]).tasks.map(t => t.id), ["naspi","siisl","corrente"]);
  assert.deepEqual(planRows(job, [2,2,1]).tasks.map(t => t.id), ["verifica-2-2","dsu","corrente"]);
});
