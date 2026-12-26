import test from "node:test";
import assert from "node:assert/strict";
import { guidePath } from "../lib/pratiche/guide-paths.ts";
import { editorialGuideIds } from "../lib/pratiche/guide-content.ts";
import { guideExercises } from "../lib/pratiche/guide-exercises.ts";
import { calculate, labs, type Lab } from "../lib/pratiche/guide-labs.ts";

test("ogni caso ha una sola soluzione nella scheda della sua edizione", () => {
  const calculators = new Set<string>();
  for (const id of editorialGuideIds) {
    const path = guidePath(id)!;
    const cases = guideExercises(id, path);
    assert.equal(cases.length, 3, id);
    assert.equal(new Set(cases.map(item => item.caseName)).size, 3);
    for (const { field, alternative, context, outcome, lab } of cases) {
      assert.ok(context.trim() && outcome.fields[field]?.[1], id);
      assert.notEqual(outcome.fields[field][1], alternative);
      if (lab) calculators.add(lab);
    }
    assert.deepEqual(guideExercises(id + "_new", path), []);
  }
  assert.deepEqual(calculators, new Set(Object.keys(labs)));
});

function result(lab: Lab, ...values: string[]) {
  const answer = calculate(lab, values);
  assert.ok("result" in answer);
  return answer.result.replaceAll(/\s/g, " ");
}

test("esempi modificabili, centesimi e segno del ricalcolo", () => {
  for (const lab of Object.keys(labs) as Lab[]) assert.ok(result(lab, ...labs[lab].inputs.map(i => i.initial)));
  assert.match(result("rent", "550,01"), /6.600,12 €/);
  assert.match(result("fees", "310", "309.90"), /inferiore.*0,10 €/);
  assert.match(result("fees", "310", "315"), /supera.*5,00 €/);
  assert.match(result("gas", "36", "80"), /0,45 €\/Smc/);
  assert.match(result("daily", "120", "30", "180", "45"), /uguale/);
  assert.match(result("daily", "120", "30", "180", "30"), /più alto/);
  assert.match(result("daily", "120", "30", "0", "30"), /più basso/);
  assert.match(result("adjustment", "68", "−12"), /56,00 €/);
  assert.match(result("adjustment", "68", "12"), /80,00 €/);
  assert.match(result("adults", "3", "1"), /Manca 1/);
  assert.match(result("adults", "3", "2"), /Verifica/);
});

test("nessun risultato se i valori sono mancanti, impossibili o ambigui", () => {
  for (const invalid of ["", " ", "1.200", "100,123", "-80", "1e2", "Infinity", "0x45", "4 5", "1.200,50"])
    assert.ok("error" in calculate("rent", [invalid]));
  assert.ok("error" in calculate("daily", ["1","0","2","30"]));
  assert.ok("error" in calculate("gas", ["50","0"]));
  assert.ok("error" in calculate("adults", ["2","2"]));
  assert.ok("error" in calculate("adults", ["2","0.1"]));
});
