import { strict as assert } from "node:assert";
import { test } from "node:test";
import { practicalGuide } from "../lib/pratiche/guide-content.ts";
import { housingOptions, readResidence, residenceList } from "../lib/pratiche/residence-checklist.ts";
import { billComparison } from "../lib/parsers/bill-summary.ts";
import type { BollettaAnalysis } from "../types/bolletta.ts";

test("la preparazione mantiene i dati comuni ed esclude le alternative anche con spunte storiche", () => {
  const docs = practicalGuide("pv_residenza_1")!.documents;
  assert.equal(docs.length, 5);
  const legacy = readResidence(JSON.stringify(docs.map((item) => item.title)));
  assert.equal(residenceList(docs, legacy).complete, false);
  assert.deepEqual(residenceList(docs, legacy).items, [docs[0]]);
  for (const [index, housing] of housingOptions.entries()) {
    const list = residenceList(docs, { ...legacy, housing, extras: "needed" });
    assert.match(list.items[1].title, [/proprietà/, /affitto/, /ospite/][index]);
    assert.deepEqual(list.items, [docs[0], docs[index + 1], docs[4]]);
    assert.equal(list.complete, true);
    assert.equal(residenceList(docs, { ...legacy, housing }).complete, false);
  }
  assert.equal(residenceList(docs, readResidence('{"checked":[null],"housing":"x","extras":"y"}')).pending.length, 2);
  assert.equal(residenceList(docs, readResidence("{")).missing.length, 1);
});

test("risparmi solo con quote note, confronto completo e offerte aggiornate", () => {
  const now = new Date("2026-03-10T00:00:00Z");
  const market = {
    prezzo_kwh_attuale: 0.21, stima_affidabile: true, percentuale_sopra_media: 0,
    costo_materia_mensile_attuale: 35, offerte_aggiornate_al: now.toISOString(),
    offerte: [{ stima_completa: true, offerta_fine: null }],
  };
  function evaluate(changes: Record<string, unknown>, fee: number | null = 0) {
    return billComparison({
      tipo: "luce", materia_energia: { quota_fissa_mensile_eur: fee },
      confronto_mercato: { ...market, ...changes },
    } as unknown as BollettaAnalysis, now).reliable;
  }
  assert.equal(evaluate({}), true);
  assert.equal(evaluate({}, null), false);
  for (const change of [
    { offerte: [] }, { stima_affidabile: false }, { percentuale_sopra_media: null },
    { offerte_aggiornate_al: "2026-02-01" }, { offerte_aggiornate_al: null },
    { offerte: [{ stima_completa: true, offerta_fine: "2026-03-09" }] },
    { offerte: [{ stima_completa: false }] },
  ]) assert.equal(evaluate(change), false);
});
