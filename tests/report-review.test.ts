import test from "node:test";
import assert from "node:assert/strict";
import { reportReview } from "../lib/ai/report-review.ts";
import { correct } from "../lib/ai/review.ts";
import { feeKey, priceKey } from "../lib/ai/bill-evidence.ts";

const type = "BUSTA_PAGA";
const pay = {
  competenza: "04/2026", datore_lavoro: "Ditta", stipendio_netto: 1500, stipendio_lordo: 2000,
  competenze_totali: 2000, trattenute_totali: 500, irpef: 0, contributi_inps: 180,
};

test("il netto usa la stessa tolleranza dei confronti e distingue entrambe le direzioni", () => {
  for (const [net, delta] of [[1700, 200], [1400.32, -99.68]]) {
    const review = reportReview(type, { ...pay, stipendio_netto: net });
    assert.equal(review.uncertain, true);
    assert.equal(review.mismatch?.calculated, 1500);
    assert.equal(review.mismatch?.delta, delta);
  }
  const close = reportReview(type, { ...pay, stipendio_netto: 1501 });
  assert.equal(close.mismatch, null);
  assert.equal(close.uncertain, false);
  assert.deepEqual(close.missing, []);
});

test("due colonne discordanti hanno una sola spiegazione e impediscono una quadratura ipotetica", () => {
  const data = { ...pay, stipendio_netto: 1700, campi_ambigui: ["competenze_totali", "trattenute_totali"] };
  const review = reportReview(type, data);
  assert.equal(review.groups.size, 1);
  assert.deepEqual(review.ordered.slice(0, 2).map((f) => f.key), data.campi_ambigui);
  assert.equal(review.mismatch, null);
  assert.equal(review.uncertain, true);
  const partial = correct(type, data, { competenze_totali: "2200" })!;
  assert.equal(reportReview(type, partial).uncertain, true);
  const fixed = correct(type, partial, { trattenute_totali: "500" })!;
  assert.equal(reportReview(type, fixed).uncertain, false);
  assert.equal(reportReview(type, fixed).groups.size, 0);
});

test("una trattenuta dubbia non rende incerto un netto coerente e lo zero resta disponibile", () => {
  const review = reportReview(type, { ...pay, irpef: null, campi_ambigui: ["irpef"], stipendio_lordo: null });
  assert.equal(review.uncertain, false);
  assert.deepEqual(review.missing.map((field) => field.key), ["stipendio_lordo"]);
  assert.equal(review.ordered[0].key, "irpef");
  assert.equal(reportReview(type, pay).issues.irpef, undefined);
  assert.equal(reportReview(type, { ...pay, stipendio_netto: null }).mismatch, null);
});

test("le segnalazioni sul cedolino restano distinte tra campi modificabili e controlli di dettaglio", () => {
  const checks = [
    { id: "contributi", level: "warning", summary: "Controlla la trattenuta" },
    { id: "saldi-assenze-negativi", level: "warning", title: "Saldo ferie negativo" },
    { id: "netto-lordo", level: "info" },
  ];
  const review = reportReview(type, { ...pay, verifica: { checks } });
  assert.equal(review.issues.contributi_inps, checks[0].summary);
  assert.deepEqual(review.otherWarnings, [checks[1]]);
  assert.equal(review.uncertain, false);
});

test("la bolletta separa totale, scadenza, confronto gas e altri dati mancanti", () => {
  const gas = { tipo: "gas", importo_totale: 0, scadenza: null, campi_ambigui: ["scadenza", priceKey, feeKey] };
  const review = reportReview("BOLLETTA_GAS", gas);
  assert.equal(review.uncertain, false);
  assert.deepEqual(review.ordered.slice(0, 3).map((field) => field.key), gas.campi_ambigui);
  assert.ok(review.missing.some((field) => field.key === "fornitore"));
  const missing = reportReview("BOLLETTA_GAS", { ...gas, importo_totale: null });
  assert.equal(missing.uncertain, true);
  assert.equal(missing.ordered[0].key, "importo_totale");
  assert.equal(new Set(missing.ordered.map((field) => field.key)).size, missing.fields.length);
});
