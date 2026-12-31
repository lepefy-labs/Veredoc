import { test } from "node:test";
import assert from "node:assert/strict";
import { scenario, savingsView } from "../lib/insights/savings.ts";
import { exampleHistory } from "../lib/insights/examples.ts";
import { splitAgenda } from "../lib/insights/outcome.ts";
import type { BollettaAnalysis } from "../types/bolletta.ts";

test("la quota fissa può annullare il vantaggio di un prezzo inferiore", () => {
  const current = { name: "Oggi", price: 0.27, fee: 8 };
  const options = [
    { name: "A", price: 0.22, fee: 12 },
    { name: "B", price: 0.24, fee: 11 },
  ];
  assert.equal(scenario(current, options, 180)?.annual, 60);
  assert.equal(scenario(current, options, 80)?.monthly, 0);
  assert.equal(scenario(current, options, 60)?.monthly, -1);
  assert.equal(scenario(current, options, 0)?.best.name, "B");
  assert.equal(scenario(current, [], 0), null);
  assert.equal(scenario(current, options, NaN), null);
});

test("campione, consumi, coerenza dei prezzi e anomalie governano le proiezioni", () => {
  const now = new Date("2026-03-10T00:00:00Z");
  const offer = {
    provider: "Test",
    plan_name: "A",
    stima_completa: true,
    prezzo_kwh: 0.22,
    quota_fissa_mensile: 12,
    costo_mensile_stimato: 51.6,
    risparmio_mensile: 5,
  };
  const data = {
    tipo: "luce",
    importo_totale: 86.4,
    periodo: "04/2026",
    periodo_giorni: 30,
    consumi: { unita: "kWh", valore: 180, mensile_stimato: 180 },
    materia_energia: { quota_fissa_mensile_eur: 8, quota_variabile_prezzo_kwh: 0.27 },
    confronto_mercato: {
      offerte: [offer],
      offerte_aggiornate_al: now.toISOString(),
      stima_affidabile: true,
      prezzo_kwh_attuale: 0.27,
      quota_fissa_mensile_attuale: 8,
      kwh_mese_stimati: 180,
      costo_materia_mensile_attuale: 56.6,
      percentuale_sopra_media: 10,
    },
  };
  const view = (changes = {}, issues = {}) =>
    savingsView(
      { ...data, confronto_mercato: { ...data.confronto_mercato, ...changes } } as unknown as BollettaAnalysis,
      now,
      issues,
    );
  assert.equal(view().result?.annual, 60);
  assert.deepEqual(
    view().alternatives?.map((r) => r?.units),
    [144, 216],
  );
  assert.equal(savingsView({ ...data, periodo_giorni: 31 } as unknown as BollettaAnalysis, now, {}).result, null);
  for (const change of [
    { offerte_aggiornate_al: "2026-01-01" },
    { kwh_mese_stimati: 181 },
    { offerte: [{ ...offer, risparmio_mensile: 500 }] },
    { offerte: [...Array(10).fill(offer), { ...offer, quota_fissa_mensile: null }] },
  ])
    assert.equal(view(change).result, null);
  assert.equal(view({}, { "consumi.valore": "incerto" }).result, null);
});

test("effetto sul netto distinto dal segno della trattenuta", () => {
  assert.match(exampleHistory(true).changes[0].impact!.amount, /−60,00/);
  assert.equal(exampleHistory(false).changes[0].impact?.label, "Ricalcolo");
  assert.equal(exampleHistory(false).changes[1].impact?.only, false);
});

test("l’esito non sostituisce le date e non è una conferma di risparmio", () => {
  const dates = { due: "2027-01-10", remind: null, kind: null };
  assert.deepEqual(splitAgenda({ ...dates, outcome: "pending" }), { dates, outcome: "pending" });
  assert.deepEqual(splitAgenda({ outcome: "verified" }), { dates: null, outcome: null });
});
