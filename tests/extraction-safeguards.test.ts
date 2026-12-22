import test from "node:test";
import assert from "node:assert/strict";
import { feeKey, gasNeedsReview, priceKey } from "../lib/ai/bill-evidence.ts";
import { readLines } from "../lib/ai/read-lines.ts";
import { correct, reviewIssues } from "../lib/ai/review.ts";
import { validateBollettaOutput, validateBustaPagaOutput } from "../lib/ai/validate.ts";
import { billComparison } from "../lib/parsers/bill-summary.ts";
import type { BollettaAnalysis } from "../types/bolletta.ts";

const nome = "di cui spesa per la vendita di gas";
const sale = {
  consumi: { nome, prezzo: 0.415, importo: 49.8 }, fissa: { nome, importo: 17 },
  consumo_complessivo: 66.12, rete_consumo: 16.32, fissa_complessiva: 24, rete_fissa: 7, totale: 66.8,
};
const bill = {
  tipo: "gas", tipo_rilevato: "gas", periodo: "01/09/2026 - 31/10/2026", periodo_giorni: 61,
  importo_totale: 119.87, consumi: { valore: 120, unita: "Smc", mensile_stimato: 873 },
  materia_energia: { quota_variabile_prezzo_kwh: 0.551, quota_fissa_eur: 24, quota_fissa_mensile_eur: 12 },
};

test("gas · il controllo manuale distingue prezzo per Smc e quota del periodo", () => {
  const pasted = ["Quota consumi 0,551000 €/Smc 66,12 €", nome + " 0,415000 €/Smc 49,80 €",
    "Quota fissa 12,00 €/mese 24,00 €", nome + " 8,50 €/mese 17,00 €",
    "di cui spesa per rete e oneri di sistema 3,50 €/mese 7,00 €"].join("\n");
  assert.deepEqual(readLines("BOLLETTA_GAS", pasted).values, { [priceKey]: "0,415", [feeKey]: "17" });
});

test("gas · la vendita si riconcilia con consumi, rete e totale senza usare le quote aggregate", () => {
  const valid = validateBollettaOutput({ ...bill, vendita_gas: sale });
  assert.equal(gasNeedsReview(valid), false);
  assert.deepEqual(valid.materia_energia, { quota_variabile_eur: 49.8, quota_variabile_prezzo_kwh: 0.415,
    quota_fissa_eur: 17, quota_fissa_mensile_eur: 8.36, totale_eur: 66.8 });
  assert.equal(valid.consumi?.mensile_stimato, 59.02);
  assert.equal("vendita_gas" in valid, false);
});

test("gas · una lettura aggregata, parziale o discordante non genera un risparmio", () => {
  for (const vendita_gas of [undefined, {}, { ...sale, totale: 90.12 }, { ...sale, rete_fissa: 6 },
    { ...sale, consumi: { ...sale.consumi, prezzo: 0.551 } }, { ...sale, fissa: { nome, importo: 8.5 } },
    { ...sale, consumi: { ...sale.consumi, nome: "Quota consumi" } },
    { ...sale, fissa: { nome: "Vendita gas e rete", importo: 17 } }]) {
    const data = validateBollettaOutput({ ...bill, vendita_gas });
    assert.equal(data.importo_totale, 119.87);
    assert.equal(data.materia_energia.quota_variabile_prezzo_kwh, null);
    assert.equal(data.materia_energia.quota_fissa_mensile_eur, null);
    assert.equal(gasNeedsReview(data), true);
    assert.match(reviewIssues("BOLLETTA_GAS", { ...data })[priceKey], /Smc/);
  }
});

test("gas · vecchia stima nascosta fino alla conferma di entrambi i valori", () => {
  const legacy = { ...bill, confronto_mercato: { prezzo_kwh_attuale: 0.551, offerte: [{}] } };
  const display = (row: unknown) => billComparison(row as BollettaAnalysis, new Date());
  assert.equal(display(legacy).available, false);
  const partial = correct("BOLLETTA_GAS", legacy, { [priceKey]: "0,415" });
  assert.ok(partial);
  assert.equal(gasNeedsReview(partial), true);
  const done = correct("BOLLETTA_GAS", partial, { [feeKey]: "17,00" });
  assert.ok(done);
  assert.equal(gasNeedsReview(done), false);
  assert.equal(gasNeedsReview(correct("BOLLETTA_GAS", done, { [feeKey]: "" })), true);
});

test("scadenza · pagamento corrente esplicito, calendario reale e nessuna data incompatibile", () => {
  const due = { nome: "Quando scade?", data: "24/11/2026" };
  const read = (date_documento: unknown, scadenza = "2026-11-24") =>
    validateBollettaOutput({ ...bill, tipo: "luce", tipo_rilevato: "luce", scadenza, date_documento });
  const result = read([due, { nome: "Bolletta emessa il", data: "06/11/2026" }]);
  assert.equal(result.scadenza, "2026-11-24");
  assert.equal("date_documento" in result, false);
  for (const date_documento of [[], null, [{ ...due, nome: "Saldata il" }],
    [{ ...due, nome: "Condizioni in scadenza il" }], [due, { ...due, nome: "Emessa il" }],
    [due, { ...due, data: "19/09/2026" }], [due, { nome: "Emessa il", data: "25/11/2026" }]]) {
    const value = read(date_documento);
    assert.equal(value.scadenza, null);
    assert.ok(value.campi_ambigui?.includes("scadenza"));
    const cleared = correct("BOLLETTA_LUCE", { ...value }, { scadenza: "" });
    assert.deepEqual(cleared?.campi_ambigui, []);
  }
  assert.equal(read([{ ...due, data: "31/11/2026" }], "2026-11-31").scadenza, null);
});

const pay = { tipo_rilevato: "busta_paga", stipendio_netto: 1377.38, stipendio_lordo: 1375.6,
  competenze_totali: 1540, trattenute_totali: 162.62, irpef_lorda: 281.2, detrazioni: 281.2,
  irpef: 281.2, contributi_inps: 281.2 };
const held = (nome: string, importo: number) => ({ nome, importo, tipo: "trattenuta" });
const inps = held("INPS a carico dipendente", 126.42);
const tax = held("IRPEF netta dopo detrazioni", 0);
const meal = held("Quota mensa", 36.2);

test("cedolino · lo zero e il contributo espliciti richiedono la quadratura delle ritenute", () => {
  const data = validateBustaPagaOutput({ ...pay, voci: [inps, tax, meal] });
  assert.equal(data.irpef, 0);
  assert.equal(data.contributi_inps, 126.42);
  for (const voci of [[], [tax, meal], [inps, tax], [inps, tax, { ...meal, importo: 36.19 }],
    [held(inps.nome, 281.2), held(tax.nome, 281.2), meal]]) {
    const uncertain = validateBustaPagaOutput({ ...pay, voci });
    assert.equal(uncertain.contributi_inps, null);
    assert.equal(uncertain.irpef, null);
    assert.equal(uncertain.voci.some((row) => row.importo === 281.2), false);
    assert.equal(uncertain.stipendio_netto, 1377.38);
  }
});

test("cedolino · errori nelle righe facoltative restano circoscritti", () => {
  const data = validateBustaPagaOutput({ ...pay, voci: [inps, meal, tax, { tipo: "errato", nome: "X", importo: 1 }],
    eventi_periodo: [{ tipo: "altro", descrizione: "Rimborso", importo: 164.4 }, null],
    saldi_assenze: [{ tipo: "ferie", residuo: "??" }, { tipo: "rol", residuo: 2 }] });
  assert.equal(data.righe_incomplete, 3);
  assert.equal(data.eventi_periodo?.length, 1);
  assert.equal(data.saldi_assenze?.length, 1);
  assert.equal(data.stipendio_lordo, 1375.6);
  assert.equal(data.contributi_inps, 126.42);
  assert.throws(() => validateBustaPagaOutput({ tipo_rilevato: "busta_paga", voci: [null] }));
});
