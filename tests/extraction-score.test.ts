import { createHash } from "node:crypto";
import pdfLib from "pdf-lib";
import { evaluate, parseBatch, preflight } from "../scripts/extraction/batch.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { checkReference, score, type Reference } from "../scripts/extraction/score.ts";

const { PDFDocument } = pdfLib;
const bill: Reference = {
  type: "BOLLETTA_LUCE", format: "pdf",
  expected: {
    importo_totale: "0,00", periodo: "01/04/2026 - 30/04/2026", fornitore: "#",
    scadenza: "?", periodo_giorni: "30", "consumi.valore": "123,40",
    "materia_energia.quota_variabile_prezzo_kwh": "0,123456",
    "materia_energia.quota_fissa_eur": null, "altro.canone_rai_eur": null,
  },
};
const raw = {
  tipo_rilevato: "luce", tipo: "luce", importo_totale: 0, periodo: "Aprile 2026",
  periodo_giorni: 30, consumi: { valore: 123.4, unita: "kWh" },
  materia_energia: { quota_variabile_prezzo_kwh: 0.123456 },
};
const payroll: Reference = {
  type: "BUSTA_PAGA", format: "photo",
  expected: { stipendio_netto: "1.200,35", stipendio_lordo: "1800", datore_lavoro: "#", competenza: "04/2026",
    competenze_totali: "?", trattenute_totali: "?", contributi_inps: null, irpef: "90" },
};

test("synthetic score · four separate groups and undefined accuracy for empty groups", () => {
  const result = score([{ reference: bill, outcome: { raw } }, { reference: payroll, outcome: {
    raw: { tipo_rilevato: "busta_paga", stipendio_netto: 1200.36, competenza: "Aprile 2026",
      datore_lavoro: "Ditta inventata", contributi_inps: 0, irpef: 90 },
  } }]);
  assert.equal(result.bill_pdf.readable, 5);
  assert.equal(result.bill_pdf.accuracy, 1);
  assert.equal(result.bill_pdf.totals.absent, 2);
  assert.equal(result.bill_photo.accuracy, null);
  assert.equal(result.payroll_pdf.accuracy, null);
  assert.equal(result.payroll_photo.accuracy, 0.5);
  assert.equal(result.payroll_photo.totals.wrong, 1);
  assert.equal(result.payroll_photo.totals.omitted, 1);
  assert.equal(result.payroll_photo.totals.invented, 1);
  assert.equal(result.payroll_photo.totals.filledRedacted, 1);
  assert.equal(result.payroll_photo.totals.illegible, 2);
  assert.doesNotMatch(JSON.stringify(result), /Ditta inventata|1200|2026/);
});

test("synthetic score · failed, invalid and misclassified files retain all readable targets", () => {
  const result = score([
    { reference: bill, outcome: { failed: true } },
    { reference: bill, outcome: { raw: { tipo_rilevato: "gas" } } },
    { reference: bill, outcome: { raw: { tipo_rilevato: "luce" } } },
    { reference: bill, outcome: { raw } },
  ]).bill_pdf;
  assert.equal(result.files, 4);
  assert.equal(result.validated, 1);
  assert.equal(result.failed, 1);
  assert.equal(result.wrongType, 1);
  assert.equal(result.invalid, 1);
  assert.equal(result.totals.unavailable, 6);
  assert.equal(result.readable, 20);
  assert.equal(result.accuracy, 0.25);
});

test("synthetic score · wrong units, shifted dates and sixth decimal count as errors", () => {
  const r = score([{ reference: bill, outcome: { raw: {
    ...raw, periodo: "05/2026", consumi: { valore: 123.4, unita: "Smc" },
    materia_energia: { quota_variabile_prezzo_kwh: 0.123455 }, importo_totale: null,
  } } }]).bill_pdf;
  assert.equal(r.totals.wrong, 3);
  assert.equal(r.fields.importo_totale.omitted, 1);
  assert.equal(r.fields.periodo_giorni.correct, 1);
});

test("incomplete or invalid annotations never produce a score", () => {
  assert.throws(() => checkReference({ ...bill, expected: { importo_totale: "0" } }));
  for (const scadenza of ["31/04/2026", "", 0, undefined]) {
    assert.throws(() => checkReference({ ...bill, expected: { ...bill.expected, scadenza } }));
  }
  assert.throws(() => checkReference({ ...bill, type: "constructor" }));
  assert.throws(() => checkReference({ ...bill, format: "screenshot" }));
});
const checks = {
  independentReview: true, realDocuments: true, anonymizationReviewed: true,
  completeDocuments: true, approvedForModel: true,
};
function digest(bytes: Buffer) {
  return createHash("sha256").update(bytes).digest("hex");
}

test("synthetic transport · intact PDF and PNG bytes, no answers or transcription sent to provider", async () => {
  const pdf = await PDFDocument.create();
  pdf.addPage();
  pdf.addPage();
  const bytes = Buffer.from(await pdf.save());
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64");
  const a = { ...bill, sha256: digest(bytes), pages: 2 };
  const b = { ...payroll, sha256: digest(png), pages: 1, cameraOriginal: true };
  const batch = parseBatch({ ...checks, items: [a, b] });
  const result = await evaluate(batch, async (item) => item.format === "pdf" ? bytes : png, async (input) => {
    assert.deepEqual(Object.keys(input).sort(), ["documentType", "fileBase64", "mimeType"]);
    if (input.mimeType === "application/pdf") {
      assert.equal(input.fileBase64, bytes.toString("base64"));
      return { raw, provider: "mock" };
    }
    assert.equal(input.mimeType, "image/png");
    assert.equal(input.fileBase64, png.toString("base64"));
    return { raw: { tipo_rilevato: "busta_paga", stipendio_netto: 1200.35 }, provider: "mock" };
  });
  assert.equal(result.bill_pdf.validated, 1);
  assert.equal(result.payroll_photo.validated, 1);
  assert.equal(result.payroll_photo.fields.stipendio_netto.correct, 1);
  assert.throws(() => parseBatch({ ...checks, items: [a, a] }));
  assert.throws(() => parseBatch({ ...checks, items: [{ ...b, cameraOriginal: false }] }));
  assert.throws(() => parseBatch({ ...checks, anonymizationReviewed: false, items: [a] }));
  assert.throws(() => parseBatch({ ...checks, items: [] }));
});

test("synthetic preflight · rejected batch, missing permission or mismatched bytes make zero calls", async () => {
  const pdf = await PDFDocument.create();
  pdf.addPage();
  const bytes = Buffer.from(await pdf.save());
  const good = { ...bill, sha256: digest(bytes), pages: 1 };
  pdf.setAuthor("Synthetic");
  const tagged = Buffer.from(await pdf.save());
  const bad = { ...good, sha256: digest(tagged) };
  const read = async (item: { sha256: string }) => item.sha256 === good.sha256 ? bytes : tagged;
  let calls = 0;
  const mock = async () => { calls++; return { raw, provider: "mock" }; };
  await assert.rejects(evaluate(parseBatch({ ...checks, items: [good, bad] }), read, mock));
  await assert.rejects(evaluate(parseBatch({ ...checks, items: [good], approvedForModel: false }), read, mock));
  await assert.rejects(preflight(parseBatch({ ...checks, items: [{ ...good, pages: 2 }] }), read));
  await assert.rejects(preflight(parseBatch({ ...checks, items: [bad] }), async () => bytes));
  assert.equal(calls, 0);
});
