import test from "node:test";
import assert from "node:assert/strict";
import { readLines } from "../lib/ai/read-lines.ts";
import { correct, reviewIssues, conflictingDays } from "../lib/ai/review.ts";
import { validateBollettaOutput, validateBustaPagaOutput } from "../lib/ai/validate.ts";
import { verificaBustaPaga } from "../lib/parsers/bustapaga.ts";

const bill = "BOLLETTA_LUCE";
const pay = "BUSTA_PAGA";

// Hand-transcribed, identifier-free excerpts. Reference values and sources
// in docs/extraction-check.md. These tests do not invoke the AI provider.
test("estratti pubblici bollette · due importi e due prezzi, nessun subtotale al posto del saldo", () => {
  const etway = readLines(bill, `Totale fornitura in fattura | 188,56 €
Canone TV | 9,00 €
Totale da pagare | 197,56 €`);
  assert.deepEqual(etway.values, { "altro.canone_rai_eur": "9", importo_totale: "197,56" });
  const argos = readLines(bill, "di cui spesa per la vendita di energia elettrica: 0,228879 € per kWh.");
  const sorgenia = readLines(bill, "di cui spesa per vendita energia elettrica: qui 0,194708 €/kWh.");
  const key = "materia_energia.quota_variabile_prezzo_kwh";
  assert.deepEqual(argos.values, { [key]: "0,228879" });
  assert.deepEqual(sorgenia.values, { [key]: "0,194708" });
  const values = correct(bill, {}, { ...etway.values, ...argos.values });
  assert.equal(values?.importo_totale, 197.56);
});

test("estratti pubblici cedolini · due mesi, quattro campi ciascuno e due quadrature", () => {
  for (const [excerpt, month, withheld, gross, net] of [
    ["Totale: 568,28 2.609,66\nTotale netto: 2.041,38\nRATA: Gennaio 2026", "Gennaio 2026", "568,28", "2609,66", "2041,38"],
    ["Totale: 642,80 2.659,05\nTotale netto: 2.016,25\nRATA: Febbraio 2026", "Febbraio 2026", "642,8", "2659,05", "2016,25"],
  ]) {
    const { values } = readLines(pay, excerpt + "\nDescrizione Ritenute Competenze");
    assert.deepEqual(values, { competenza: month, trattenute_totali: withheld, competenze_totali: gross, stipendio_netto: net });
    const data = validateBustaPagaOutput(correct(pay, { tipo_rilevato: "busta_paga" }, values));
    assert.equal(verificaBustaPaga(data).metrics.scostamento_quadratura, 0);
    assert.equal(verificaBustaPaga(data).verdict, "dati_insufficienti");
  }
});

test("assenze, zeri e campi errati restano distinti dai dati utilizzabili", () => {
  const data = validateBustaPagaOutput({
    tipo_rilevato: "busta_paga", stipendio_netto: "1.200,00", stipendio_lordo: 2000, irpef: 0,
    competenze_totali: 2000, trattenute_totali: 800, imponibile_previdenziale: 1500,
  });
  assert.equal(data.irpef, 0);
  assert.equal(data.stipendio_netto, null);
  assert.equal(data.contributi_inps, null);
  assert.equal(verificaBustaPaga(data).metrics.scostamento_quadratura, null);
  assert.equal(verificaBustaPaga(data).metrics.aliquota_contributiva_effettiva, null);
  assert.equal(verificaBustaPaga(data).metrics.rapporto_netto_lordo, null);
  assert.equal(reviewIssues(pay, { ...data }).stipendio_netto, "Dato mancante");
  assert.throws(() => validateBustaPagaOutput({ tipo_rilevato: "busta_paga" }));
  const partial = validateBollettaOutput({ tipo: "luce", tipo_rilevato: "luce", importo_totale: null,
    consumi: { valore: 0, unita: "kWh" }, voci_dettaglio: [{ nome: "IVA", importo: null }] });
  assert.equal(partial.righe_incomplete, 1);
  assert.deepEqual(partial.voci_dettaglio, []);
  assert.equal(partial.importo_totale, null);
  assert.equal(partial.consumi?.valore, 0);
  assert.equal(partial.materia_energia.quota_fissa_mensile_eur, null);
  assert.throws(() => validateBollettaOutput({ tipo: "gas", tipo_rilevato: "luce", importo_totale: 80 }));
});

test("lettura prudente di doppioni, più totali, consumi annui e colonne senza intestazione", () => {
  const result = readLines(bill, "Consumo annuo 380 kWh\nTotale da pagare 10,00 €\nTotale da pagare 21,30 €");
  assert.deepEqual(result, { values: {}, ambiguous: ["importo_totale"] });
  assert.deepEqual(readLines(pay, "Totale: 150 250\nTotale netto 100\nTotale netto 100,00").values, { stipendio_netto: "100" });
  assert.deepEqual(readLines("BOLLETTA_GAS", "Consumo fatturato 78 kWh\nConsumo del periodo 12,5 Smc").values, { "consumi.valore": "12,5" });
});

test("correzioni tipizzate, reversibili e senza mutare i valori di partenza", () => {
  const before = { importo_totale: 12, periodo: "04/2026", periodo_giorni: 31, consumi: { valore: 50, mensile_stimato: 41 } };
  const changed = correct(bill, before, { importo_totale: "1.239,00", "consumi.valore": "72,32", periodo_giorni: "30" });
  assert.equal(changed?.importo_totale, 1239);
  assert.deepEqual(changed?.consumi, { valore: 72.32, unita: "kWh", mensile_stimato: 72.32 });
  assert.equal(before.consumi.valore, 50);
  assert.equal(correct(bill, before, { importo_totale: "" })?.importo_totale, null);
  assert.equal(correct(bill, before, { importo_totale: "-7,12" })?.importo_totale, -7.12);
  for (const bad of [{ verifica: "ok" }, { stipendio_netto: "10" }, { scadenza: "31/02/2026" },
    { importo_totale: "1.200" }, { importo_totale: "0xFF" }, { importo_totale: 0 },
    { periodo_giorni: "0" }, { "consumi.valore": "-4" }, { "consumi.__proto__": "a" }])
    assert.equal(correct(bill, before, bad), null);
  assert.ok(conflictingDays("02/2024", 28));
  assert.ok(!conflictingDays("02/2024", 29));
});
