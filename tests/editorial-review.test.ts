import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
import { inspectSource } from "../lib/cms/monitor/probe.ts";
import { compareReading, validateReview, applyProposal, targets } from "../lib/cms/review.ts";
import type { Content } from "../lib/pratiche/cms-schema.ts";

const guide: Content = JSON.parse(
  readFileSync(new URL("../supabase/seeds/editorial_26.sql", import.meta.url), "utf8").split("$guides$")[1],
)[0].content;
const quote = "Consegna il documento entro 25 giorni.";
const reading = {
  source: "demo",
  url: "https://www.inps.it/demo",
  label: "Esempio",
  digest: "new",
  original: "Modulo A. Consegna il documento entro 10 giorni.",
  excerpt: "Modulo A. " + quote,
  unavailable: false,
};
const change = compareReading(reading);
const suggestion = { id: 3, reason: "Termine aggiornato", quote, replacement: quote };
const result = (...proposals: object[]) =>
  validateReview(JSON.stringify({ summary: "Aggiornamento", proposals }), change, guide);
test("revisione · confronto parziale, testo mancante, rimozioni e controlli sospesi", () => {
  assert.deepEqual(change.added, [quote]);
  assert.deepEqual(change.removed, ["Consegna il documento entro 10 giorni."]);
  for (const patch of [
    { original: null },
    { unavailable: true },
    { excerpt: null },
    { excerpt: "Modulo A." },
    { excerpt: reading.original },
  ]) {
    assert.ok(compareReading({ ...reading, ...patch }).reason);
  }
  assert.equal(
    compareReading({
      ...reading,
      excerpt: Array.from({ length: 10 }, (_, i) => "Testo " + i + ".").join(" "),
    }).partial,
    true,
  );
});
test("revisione · limiti della proposta e protezione della bozza", () => {
  const proposal = result(suggestion).proposals[0];
  const copy = applyProposal(guide, proposal)!;
  assert.equal(copy.guide.documents[0].detail, quote);
  assert.notEqual(guide.guide.documents[0].detail, quote);
  assert.equal(applyProposal(copy, proposal), undefined);
  assert.deepEqual(copy.path, guide.path);
  assert.equal(copy.reviewedOn, guide.reviewedOn);
  assert.equal(result().proposals.length, 0);
  assert.ok(!JSON.stringify(targets(guide)).includes('"href"'));
  for (const patch of [
    { id: 999 },
    { quote: change.removed[0] },
    { replacement: "Entro 8595 giorni." },
    { replacement: "https://example.org" },
    { href: "link" },
    { replacement: "<script>" },
  ]) {
    assert.throws(() => result({ ...suggestion, ...patch }));
  }
  assert.throws(() => result(suggestion, suggestion));
  assert.throws(() => validateReview("bad", change, guide));
});
test("revisione · lettura di un PDF testuale e confronto con HTML senza script", async () => {
  const doc = await PDFDocument.create();
  doc.addPage().drawText("Esempio di revisione editoriale per la pratica.", { x: 10, y: 720, size: 10 });
  doc
    .getPage(0)
    .drawText("Presentare il documento allo sportello entro il termine previsto.", {
      x: 10,
      y: 680,
      size: 10,
    });
  const body = Buffer.from(await doc.save());
  const pdf = await inspectSource(reading.url, async () => ({ status: 200, body }));
  assert.match(pdf.excerpt ?? "", /Presentare il documento/);
  const html = await inspectSource(reading.url, async () => ({
    status: 200,
    type: "text/html",
    body: Buffer.from("<main>" + quote.repeat(4) + "<script>escluso</script></main>"),
  }));
  assert.equal(html.excerpt, quote.repeat(4));
});
