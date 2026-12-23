import assert from "node:assert/strict";
import test from "node:test";
import { reviewFilter, summarizeDocument } from "../lib/dashboard/summary.ts";
import { renderOpsAlert, shouldAlert } from "../lib/observability/alert-core.ts";
import { logOperationalEvent, setOperationalErrorHook } from "../lib/observability/operations.ts";

const BASE = {
  id: "doc-1",
  profileId: "p-1",
  type: "BOLLETTA_LUCE",
  fileName: "bolletta.pdf",
  createdAt: new Date("2026-10-01T10:00:00.000Z"),
};

test("archivio · le anomalie prevalgono sui dati mancanti, solo gli importi incerti vengono nascosti", () => {
  const pay = { ...BASE, type: "BUSTA_PAGA", status: "DONE" };
  const analysis = { stipendio_netto: 1600, competenze_totali: 2000, trattenute_totali: 500 };
  const conflict = summarizeDocument({ ...pay, analysis });
  assert.equal(conflict.review?.kind, "verifica");
  assert.match(conflict.review!.reason, /non coincide/);
  assert.equal(conflict.amount, null);
  const columns = summarizeDocument({ ...pay, analysis: { ...analysis, campi_ambigui: ["trattenute_totali"] } });
  assert.match(columns.review!.reason, /colonne/);
  assert.equal(columns.amount, null);
  const gross = summarizeDocument({ ...pay, analysis: { ...analysis, stipendio_netto: 1500, campi_ambigui: ["stipendio_lordo"] } });
  assert.equal(gross.amount, 1500);
  assert.match(gross.review!.reason, /Lordo/);
  const flagged = summarizeDocument({ ...pay, analysis: { stipendio_netto: 0,
    verifica: { checks: [{ id: "saldi-assenze-negativi", level: "warning", title: "PRIVATO", summary: "PRIVATO" }] } } });
  assert.equal(flagged.review?.kind, "verifica");
  assert.equal(flagged.amount, 0);
  assert.doesNotMatch(JSON.stringify(flagged), /PRIVATO/);
});

test("archivio · dati incompleti, avvisi risolti e stati di lavorazione restano separati", () => {
  const bill = { ...BASE, type: "BOLLETTA_INTERNET", status: "DONE" };
  const data = { tipo: "internet", fornitore: "Rete", periodo: "04/2026", periodo_giorni: 30, importo_totale: 0 };
  const summary = (analysis: object) => summarizeDocument({ ...bill, analysis });
  assert.equal(summary(data).review, null);
  assert.equal(summary({ ...data, righe_incomplete: 2 }).review?.kind, "incompleti");
  assert.equal(summary({ ...data, importo_totale: null }).review?.kind, "verifica");
  assert.equal(summary({ ...data, scadenza: "2026-05-04" }).review?.kind, "verifica");
  assert.equal(summary({ ...data, scadenza: "2026-05-04", correzioni: ["scadenza"] }).review, null);
  for (const status of ["ERROR", "PENDING", "PROCESSING", "DELETED", "AWAITING_CONFIRMATION"]) {
    assert.equal(summarizeDocument({ ...bill, status, analysis: { campi_ambigui: ["scadenza"] } }).review, null);
  }
  assert.equal(reviewFilter("incompleti"), "incompleti");
  assert.equal(reviewFilter("errore"), null);
});

test("riepilogo dashboard: solo i campi mostrati", () => {
  const summary = summarizeDocument({
    ...BASE,
    status: "DONE",
    analysis: { importo_totale: 84.2, periodo: "Febbraio 2026", fornitore: "  Fornitore Sintetico ", pod: "IT001E00000000", consumo_kwh: 210 },
  });
  assert.deepEqual(summary, {
    id: "doc-1",
    profileId: "p-1",
    type: "BOLLETTA_LUCE",
    fileName: "bolletta.pdf",
    status: "DONE",
    createdAt: "2026-10-01T10:00:00.000Z",
    amount: 84.2,
    review: { kind: "incompleti", reason: "Dati mancanti · Giorni fatturati · Consumo fatturato (kWh) (+2)", uncertainAmount: false },
    period: "Febbraio 2026",
    counterparty: "Fornitore Sintetico",
  });
  assert.ok(!JSON.stringify(summary).includes("IT001E"));
});

test("riepilogo dashboard: busta paga, valori non numerici e documenti non completati", () => {
  const payroll = summarizeDocument({ ...BASE, type: "BUSTA_PAGA", status: "DONE", analysis: { stipendio_netto: "1850.5", datore_lavoro: "Azienda" } });
  assert.equal(payroll.amount, 1850.5);
  assert.equal(payroll.counterparty, "Azienda");

  const invalid = summarizeDocument({ ...BASE, status: "DONE", analysis: { importo_totale: "n/d", fornitore: "" } });
  assert.equal(invalid.amount, null);
  assert.equal(invalid.counterparty, null);

  // In ERROR l'analisi contiene messaggi tecnici: nessun campo esposto.
  const failed = summarizeDocument({ ...BASE, status: "ERROR", analysis: { importo_totale: 10, fornitore: "X" } });
  assert.equal(failed.amount, null);
  assert.equal(failed.counterparty, null);
});

test("avvisi operativi: eventi attesi esclusi, contenuto solo tecnico", () => {
  assert.equal(shouldAlert("analysis.failed"), false);
  assert.equal(shouldAlert("analysis.worker_crashed"), true);

  const email = renderOpsAlert({
    event: "analysis.worker_crashed",
    fields: { documentId: "doc-1", error: "x".repeat(1000), empty: "", missing: undefined },
    occurredAt: new Date("2026-10-11T08:00:00.000Z"),
    environment: "production",
  });
  assert.equal(email.subject, "[Veredoc] Errore: analysis.worker_crashed");
  assert.ok(email.textContent.includes("documentId: doc-1"));
  assert.ok(!email.textContent.includes("empty:"));
  assert.ok(!email.textContent.includes("x".repeat(301)));
});

test("log operativi: l'hook riceve solo gli errori e non può interrompere il chiamante", () => {
  const received: string[] = [];
  const originals = { error: console.error, warn: console.warn, info: console.info };
  console.error = console.warn = console.info = () => {};
  try {
    setOperationalErrorHook((event) => {
      received.push(event);
      throw new Error("hook rotto");
    });
    logOperationalEvent("evento.info", {});
    logOperationalEvent("evento.warn", {}, "warn");
    assert.doesNotThrow(() => logOperationalEvent("evento.error", { id: 1 }, "error"));
    assert.deepEqual(received, ["evento.error"]);
  } finally {
    setOperationalErrorHook(null);
    Object.assign(console, originals);
  }
});
