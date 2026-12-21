import test from "node:test";
import assert from "node:assert/strict";
import { readLines } from "../lib/ai/read-lines.ts";
import { correct, fieldValue, reviewIssues } from "../lib/ai/review.ts";
import { validateBollettaOutput, validateBustaPagaOutput } from "../lib/ai/validate.ts";
import { identify } from "../lib/insights/series.ts";
import { verificaBustaPaga } from "../lib/parsers/bustapaga.ts";
import { rowAngle, straightenPhoto } from "../lib/ai/photo.ts";

const pay = "BUSTA_PAGA";
const columns = [
  { intestazione: "Ritenute", importo: 129.19 },
  { intestazione: "Totale competenze", importo: 1220.90 },
];
const base = {
  tipo_rilevato: "busta_paga", stipendio_netto: 1091.71, stipendio_lordo: 1085.40,
  competenza: "04/2026", datore_lavoro: "Ditta esempio", colonne_totali: columns,
};
const inverted = { ...base, competenze_totali: 129.19, trattenute_totali: 1220.90 };
const entry = (analysis: unknown) => identify({
  id: "p", type: pay, createdAt: "2026-04-30", status: "DONE", analysis,
});

test("inclinazione della tabella in entrambi i versi, nessun intervento su righe dritte o dati inutilizzabili", async () => {
  for (const degrees of [-4, 0, 3]) {
    const pixels = new Uint8Array(500 * 600).fill(255);
    for (let y = 90; y < 510; y += 30) {
      for (let x = 70; x < 430; x++) {
        const pos = y + Math.round((x - 250) * Math.tan(degrees * Math.PI / 180));
        pixels[pos * 500 + x] = 50;
      }
    }
    assert.ok(Math.abs(rowAngle(pixels, 500, 600) - degrees) < 0.3);
  }
  assert.equal(rowAngle(new Uint8Array(300 * 300), 300, 300), 0);
  assert.equal(await straightenPhoto("AAAA"), null);
});

test("intestazioni in entrambi gli ordini e netto esatto distinguono competenze e lordo", () => {
  for (const pair of [columns, [...columns].reverse()]) {
    for (const row of [base, inverted]) {
      const data = validateBustaPagaOutput({ ...row, colonne_totali: pair });
      assert.equal(data.competenze_totali, 1220.90);
      assert.equal(data.trattenute_totali, 129.19);
      assert.equal(data.stipendio_lordo, 1085.40);
      assert.equal(verificaBustaPaga(data).metrics.scostamento_quadratura, 0);
    }
  }
});

test("un centesimo di differenza impedisce lo scambio e sospende lo storico fino alla conferma", () => {
  const data = validateBustaPagaOutput({ ...inverted, stipendio_netto: 1091.72 });
  assert.equal(data.competenze_totali, null);
  assert.equal(data.trattenute_totali, null);
  assert.equal(entry(data), "conflict");
  assert.equal(verificaBustaPaga(data).verdict, "da_verificare");
  assert.match(reviewIssues(pay, { ...data }).competenze_totali, /colonne/);
  const partial = correct(pay, { ...data }, { competenze_totali: "1.220,90", trattenute_totali: "" });
  assert.ok(partial);
  assert.deepEqual(partial.campi_ambigui, ["trattenute_totali"]);
  assert.equal(entry(partial), "conflict");
  const done = correct(pay, partial, { trattenute_totali: "129,19", stipendio_netto: "1091,71" });
  assert.deepEqual(done?.campi_ambigui, []);
  assert.equal(typeof entry(done), "object");
});

test("nessun totale inventato da intestazioni incomplete, ripetute o riferite ai progressivi", () => {
  for (const pair of [undefined, [columns[0]], [columns[0], columns[0]],
    [columns[0], { intestazione: "Competenze progressive", importo: 1220.90 }]]) {
    const data = validateBustaPagaOutput({ ...base, colonne_totali: pair, trattenute_totali: 129.19 });
    assert.equal(data.competenze_totali, null);
    assert.equal(data.trattenute_totali, 129.19);
  }
  const conflict = validateBustaPagaOutput({ ...base, competenze_totali: 1085.40, trattenute_totali: 129.19 });
  assert.deepEqual(conflict.campi_ambigui, ["competenze_totali"]);
  assert.equal(conflict.trattenute_totali, 129.19);
});

test("recupero da una sola riga esplicita, anche per lo zero. Le trattenute discordanti restano escluse", () => {
  const tax = { nome: "IRPEF netta dopo detrazioni", importo: 0, tipo: "trattenuta" };
  const insurance = { nome: "INPS a carico dipendente", importo: 99.75, tipo: "trattenuta" };
  const voci = [tax, insurance, { ...tax, nome: "IRPEF lorda", importo: 226.70 }];
  const data = validateBustaPagaOutput({ ...base, voci });
  assert.equal(data.irpef, 0);
  assert.equal(data.contributi_inps, 99.75);
  const clash = validateBustaPagaOutput({ ...base, voci, irpef: 29.44 });
  assert.equal(clash.irpef, null);
  assert.deepEqual(clash.campi_ambigui, ["irpef"]);
  assert.equal(validateBustaPagaOutput(clash).irpef, null);
  const duplicate = validateBustaPagaOutput({ ...base, voci: [...voci, insurance] });
  assert.equal(duplicate.contributi_inps, null);
  const off = validateBustaPagaOutput({ ...base, colonne_totali: [], competenze_totali: 1085.40,
    trattenute_totali: 129.19, voci: [{ ...insurance, importo: 0 }, { ...tax, importo: 29.44 }] });
  assert.equal(off.irpef, null);
  assert.equal(off.contributi_inps, null);
  assert.equal(entry(off), "conflict");
});

test("righe incollate con colonne invertite, assenti e in conflitto", () => {
  const expected = { competenze_totali: "1220,9", trattenute_totali: "129,19" };
  const text = "Totali del mese | 1.220,90 € | 129,19 €";
  assert.deepEqual(readLines(pay, "Descrizione Competenze Trattenute\n" + text).values, expected);
  assert.deepEqual(readLines(pay, "Ritenute | Competenze\nTotale 129,19 1.220,90").values, expected);
  assert.deepEqual(readLines(pay, text).values, {});
  const conflict = readLines(pay, "Competenze Trattenute\n" + text + "\nTrattenute Competenze");
  assert.deepEqual(conflict.values, {});
  assert.equal(conflict.ambiguous.length, 2);
});

test("quota coincidente con il trasporto senza riscontro di vendita sospende il costo mensile", () => {
  const type = "BOLLETTA_GAS", key = "materia_energia.quota_fissa_eur";
  const raw = { tipo: "gas", tipo_rilevato: "gas", importo_totale: 110.90, periodo: "04/2026", periodo_giorni: 30,
    materia_energia: { quota_fissa_eur: 21.80, quota_fissa_mensile_eur: 21.80 },
    rete_e_oneri: { trasporto_rete_eur: 21.80 } };
  const data = validateBollettaOutput(raw);
  assert.equal(data.materia_energia.quota_fissa_eur, null);
  assert.equal(data.materia_energia.quota_fissa_mensile_eur, null);
  assert.match(reviewIssues(type, { ...data })[key], /trasporto/);
  const fixed = correct(type, { ...data }, { [key]: "11,50" });
  assert.ok(fixed);
  assert.equal(fieldValue(fixed, "materia_energia.quota_fissa_mensile_eur"), 11.50);
  assert.deepEqual(fixed.campi_ambigui, []);
  const confirmed = validateBollettaOutput({ ...raw,
    voci_dettaglio: [{ nome: "Quota fissa di vendita del gas", importo: 21.80 }] });
  assert.equal(confirmed.materia_energia.quota_fissa_eur, 21.80);
});
