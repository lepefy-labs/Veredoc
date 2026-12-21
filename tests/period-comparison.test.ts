import assert from "node:assert/strict";
import test from "node:test";
import { parsePeriod } from "../lib/insights/period.ts";
import { archiveSeries, forReport, identify, type HistoryDocument } from "../lib/insights/series.ts";
import { compare } from "../lib/insights/compare.ts";
import { exampleHistory } from "../lib/insights/examples.ts";
import { buildLongitudinalInsights } from "../lib/insights/history.ts";
import { buildMultiPeriodTrends } from "../lib/insights/trends.ts";

function bill(periodo: string, total = 100, data: Record<string, unknown> = {}, id = periodo): HistoryDocument {
  return { id, profileId: "home", type: "BOLLETTA_LUCE", status: "DONE", createdAt: "2026-03-01",
    analysis: { tipo: "luce", periodo, fornitore: "Energia", importo_totale: total, ...data } };
}
function pay(competenza: string, net: number, data: Record<string, unknown> = {}): HistoryDocument {
  return { ...bill(competenza), type: "BUSTA_PAGA",
    analysis: { datore_lavoro: "Ditta", competenza, stipendio_netto: net, ...data } };
}
function entry(doc: HistoryDocument) {
  const item = identify(doc);
  assert.ok(typeof item !== "string");
  return item;
}

test("mesi italiani, numeri e intervalli inclusivi usano il calendario e richiedono l’anno", () => {
  for (const month of ["gen. 2026", "GENNAIO 2026", "01/2026", "2026-01", "Competenza: 1/2026"]) {
    assert.equal(parsePeriod(month, true)?.start, Date.UTC(2026, 0, 1));
  }
  for (const range of ["dal 1 dicembre 2025 al 31 gennaio 2026", "01/12/2025 – 31/01/2026", "dic-gen 2026", "2025-12-01 - 2026-01-31"]) {
    assert.equal(parsePeriod(range)?.start, Date.UTC(2025, 11, 1));
    assert.equal(parsePeriod(range)?.end, Date.UTC(2026, 0, 31));
  }
  for (const s of [null, "", "febbraio", "31/02/2026 - 03/03/2026", "2026-15", "febbraio 2026 - gennaio 2026", "13a marzo 2026"]) {
    assert.equal(parsePeriod(s), null);
  }
  assert.equal(parsePeriod("01/2026 - 02/2026", true), null);
});

test("ordine del periodo anche per caricamenti tardivi, lacune e massimo tre riferimenti", () => {
  const may = bill("05/2026", 90);
  const apr = { ...bill("04/2026"), createdAt: "2027-01-01" };
  const jan = bill("01/2026");
  const docs = [jan, apr, bill("12/2025"), bill("02/2026"), may];
  const window = forReport(may, docs);
  assert.deepEqual(window.prior?.map((e) => e.doc.id), ["04/2026", "02/2026", "01/2026"]);
  assert.equal(forReport(jan, docs).newer?.doc.id, may.id);
  assert.equal(buildLongitudinalInsights(docs)[0].currentDocumentId, may.id);
  assert.equal(buildMultiPeriodTrends(docs, "home")[0].referenceDocumentId, jan.id);
  assert.match(compare(entry(may), entry(jan))!.notes.join(" "), /non sono consecutivi/);
  assert.equal(compare(entry(jan), entry(may)), null);
});

test("scarta altri profili, servizi, datori, fornitori, analisi incomplete o eliminate", () => {
  const current = bill("aprile 2026");
  const prev = bill("03/2026");
  const docs = [
    { ...prev, profileId: "office" }, { ...prev, status: "PENDING" }, { ...prev, status: "ERROR" },
    { ...prev, deletedAt: new Date() }, { ...prev, status: "DELETED" },
    bill("03/2026", 10, { fornitore: "Altro" }), bill("03/2026", 10, { tipo: "gas" }),
    bill("03/2026", NaN), bill("marzo"), pay("03/2026", 1400),
  ];
  assert.equal(forReport(current, docs).reason, "none");
  assert.equal(forReport(pay("04/2026", 1450), [pay("03/2026", 1700, { datore_lavoro: "Altro" })]).reason, "none");
  assert.equal(forReport(bill("Aprile"), [prev]).reason, "date");
  assert.equal(forReport(bill("04/2026", 10, { fornitore: "N/D" }), [prev]).reason, "party");
  assert.equal(forReport(current, [bill("03/2026", 10, { fornitore: "  ENERGIA  " })]).prior?.length, 1);
  const tel = { ...bill("03/2026", 20, { tipo: "telefonia" }), type: "BOLLETTA_INTERNET" };
  const internet = { ...bill("04/2026", 30, { tipo: "internet" }), type: "BOLLETTA_INTERNET" };
  assert.equal(forReport(internet, [tel]).prior?.length, 0);
});

test("duplicati e periodi sovrapposti non diventano il riferimento del confronto", () => {
  const doc = bill("aprile 2026");
  const march = [bill("03/2026"), bill("mar 2026", 115)];
  assert.equal(forReport(doc, march).reason, "overlap");
  assert.equal(forReport(doc, [bill("15/03/2026 - 02/04/2026")]).reason, "overlap");
  const earlier = bill("febbraio 2026");
  assert.equal(forReport(doc, [...march, earlier]).prior?.[0].doc.id, earlier.id);
  assert.equal(archiveSeries([doc, ...march, earlier])[0][1].doc.id, earlier.id);
  assert.equal(forReport(doc, [doc]).reason, "none");
});

test("bolletta separa quantità e tariffa solo con i prodotti verificati, confronta anche le durate", () => {
  const prev = bill("03/2026", 20, { periodo_giorni: 31, consumi: { valore: 100, unita: "kWh" },
    materia_energia: { totale_eur: 20, quota_variabile_prezzo_kwh: 0.2, quota_variabile_eur: 20 } });
  const current = (unita: string, value: number) => bill("04/2026", 36, { periodo_giorni: 30,
    consumi: { valore: 120, unita }, materia_energia: { totale_eur: 36, quota_variabile_prezzo_kwh: 0.3, quota_variabile_eur: value } });
  const change = compare(entry(current("KWH", 36)), entry(prev))!;
  assert.equal(change.delta, 1600);
  assert.equal(change.percent, "+80%");
  assert.equal(change.reconciled, true);
  assert.match(change.notes.join(" "), /Durate diverse.*Quota variabile · \+4,00.*\+12,00/);
  assert.ok(change.rows.some((r) => r.label === "Consumo medio al giorno"));
  assert.ok(!compare(entry(current("Smc", 36)), entry(prev))!.rows.some((r) => r.label === "Consumi"));
  assert.doesNotMatch(compare(entry(current("kWh", 35)), entry(prev))!.notes.join(" "), /vecchio prezzo/);
});

test("zero e crediti non generano percentuali fuorvianti, importi in centesimi", () => {
  for (const value of [0, -4.5]) {
    const change = compare(entry(bill("04/2026", 1.21)), entry(bill("03/2026", value)))!;
    assert.equal(change.percent, null);
    assert.equal(change.delta, value === 0 ? 121 : 571);
    assert.equal(change.reconciled, false);
    assert.match(change.notes.join(" "), /parziale/);
  }
});

test("cedolino distingue le voci compensate, le righe mancanti e le trattenute senza duplicarle", () => {
  const march = pay("03/2026", 1500, { competenze_totali: 2000, trattenute_totali: 500,
    voci: [{ nome: "Premio", importo: 110, tipo: "competenza" }] });
  const april = pay("04/2026", 1500, { competenze_totali: 2100, trattenute_totali: 600 });
  const change = compare(entry(april), entry(march))!;
  assert.equal(change.headline, "Netto invariato");
  assert.equal(change.reconciled, true);
  assert.match(change.explanation, /si compensano/);
  assert.equal(change.details[0].current, "—");
  assert.equal(change.details[0].change, "Solo prima");
  const conflict = pay("04/2026", 1450, { competenze_totali: 2100, trattenute_totali: 600 });
  assert.equal(identify(conflict), "conflict");
  assert.equal(forReport(conflict, [march]).reason, "conflict");
});

test("esempi pubblici usano gli stessi confronti con un riferimento alternativo", () => {
  const billExamples = exampleHistory(false).changes;
  const payExamples = exampleHistory(true).changes;
  assert.deepEqual(billExamples.map((change) => change.delta), [1200, 1740]);
  assert.deepEqual(payExamples.map((change) => change.delta), [-6000, -3375]);
  assert.match(billExamples[0].explanation, /Ricalcolo/);
  assert.match(payExamples[0].explanation, /Conguaglio/);
  assert.match(payExamples[0].current, /^1\.548,25\s€$/);
  assert.match(payExamples[0].previous, /^1\.608,25\s€$/);
  assert.ok([...billExamples, ...payExamples].every((item) => item.reconciled));
});
