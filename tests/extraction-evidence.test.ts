import assert from "node:assert/strict";
import test from "node:test";
import { documentContent } from "../lib/ai/providers/anthropic.ts";
import { readLines } from "../lib/ai/read-lines.ts";
import { correct, reviewIssues } from "../lib/ai/review.ts";
import { validateBollettaOutput, validateBustaPagaOutput } from "../lib/ai/validate.ts";

const pay = { tipo_rilevato: "busta_paga", stipendio_netto: 1091.71, competenze_totali: 1220.9, trattenute_totali: 129.19 };
const gross = { nome: "Retribuzione lorda del mese", importo: 1085.4 };
const inps = { nome: "INPS a carico dipendente", importo: 99.75, tipo: "trattenuta" };
const bill = { tipo_rilevato: "luce", tipo: "luce", periodo: "01/02/2026 - 31/03/2026", periodo_giorni: 59, importo_totale: 106.27 };
const fee = { nome: "Quota fissa materia energia", importo: 16 };

test("il lordo richiede una riga mensile univoca, anche quando il netto è maggiore", () => {
  for (const riscontri of [[], [gross, gross], [{ ...gross, importo: "1.085,40" }],
    [{ ...gross, importo: 123.456 }], [{ ...gross, nome: "Imponibile previdenziale" }],
    [{ ...gross, nome: "Retribuzione lorda progressiva" }], [{ ...gross, nome: "Totale competenze" }]]) {
    assert.equal(validateBustaPagaOutput({ ...pay, riscontri }).stipendio_lordo, null);
  }
  const data = validateBustaPagaOutput({ ...pay, riscontri: [gross] });
  assert.equal(data.stipendio_lordo, 1085.4);
  assert.equal(data.competenze_totali, 1220.9);
  assert.equal("riscontri" in data, false);
  const conflict = validateBustaPagaOutput({ ...pay, stipendio_lordo: 1220.9, riscontri: [gross] });
  assert.equal(conflict.stipendio_lordo, null);
  assert.match(reviewIssues("BUSTA_PAGA", { ...conflict }).stipendio_lordo, /lordo/);
  const fixed = correct("BUSTA_PAGA", { ...conflict }, { stipendio_lordo: "1.085,40" });
  assert.deepEqual(fixed?.campi_ambigui, []);
  assert.equal(fixed?.stipendio_lordo, 1085.4);
});

test("l’INPS confuso con un importo fiscale richiede una riga esplicita e due quadrature", () => {
  const raw = { ...pay, contributi_inps: 226.7, irpef_lorda: 226.7, irpef: 0 };
  const voci = [inps, { ...inps, nome: "IRPEF netta dopo detrazioni", importo: 0 },
    { ...inps, nome: "Quota mensa", importo: 29.44 }];
  assert.equal(validateBustaPagaOutput({ ...raw, voci }).contributi_inps, 99.75);
  for (const change of [{ voci: [] }, { voci: [inps] }, { stipendio_netto: 1091.72 }, { irpef_lorda: null },
    { riscontri: [{ ...inps, importo: 99.74 }] }]) {
    const data = validateBustaPagaOutput({ ...raw, voci, ...change });
    assert.equal(data.contributi_inps, null);
    assert.ok(data.campi_ambigui?.includes("contributi_inps"));
    assert.equal(data.irpef, 0);
  }
  const employer = { ...inps, nome: "INPS a carico azienda" };
  assert.equal(validateBustaPagaOutput({ ...pay, riscontri: [employer] }).contributi_inps, null);
});

test("quota del periodo separata da prezzo mensile, potenza e trasporto", () => {
  const data = validateBollettaOutput({ ...bill, riscontri: [fee] });
  assert.equal(data.materia_energia.quota_fissa_eur, 16);
  assert.equal(data.materia_energia.quota_fissa_mensile_eur, 8.14);
  assert.equal(validateBollettaOutput({ ...bill, periodo_giorni: 58, riscontri: [fee] }).materia_energia.quota_fissa_mensile_eur, null);
  for (const nome of ["Quota fissa materia mensile", "Quota fissa di trasporto", "Quota fissa di vendita e potenza"]) {
    assert.equal(validateBollettaOutput({ ...bill, riscontri: [{ nome, importo: 8 }] }).materia_energia.quota_fissa_eur, null);
  }
  const clash = validateBollettaOutput({ ...bill, materia_energia: { quota_fissa_eur: 8, quota_fissa_mensile_eur: 8 }, riscontri: [fee] });
  assert.equal(clash.materia_energia.quota_fissa_eur, null);
  assert.equal(clash.materia_energia.quota_fissa_mensile_eur, null);
  const replay = validateBollettaOutput({ ...clash, voci_dettaglio: [fee] });
  assert.equal(replay.materia_energia.quota_fissa_eur, null);
  assert.deepEqual(readLines("BOLLETTA_LUCE", "Quota fissa materia energia 2 mesi x 8,00 €").values, {});
  assert.deepEqual(readLines("BUSTA_PAGA", "Lordo mensile 1.200,00\nStipendio lordo mese 1.300,00").ambiguous, ["stipendio_lordo"]);
});

test("la modalità testo esclude sia la foto originale sia l’ingrandimento", async () => {
  const blocks = await documentContent({ fileBase64: "ORIGINALE_RISERVATO", mimeType: "image/png",
    documentType: "BUSTA_PAGA", textOverride: "Testo oscurato" });
  assert.deepEqual(blocks.map((b) => b.type), ["text"]);
  assert.ok(!JSON.stringify(blocks).includes("ORIGINALE_RISERVATO"));
});
