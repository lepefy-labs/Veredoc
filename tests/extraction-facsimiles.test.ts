import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { documentContent } from "../lib/ai/providers/anthropic.ts";
import { readLines } from "../lib/ai/read-lines.ts";
import { validateDocumentBuffer } from "../lib/documents/upload-validation.ts";
import { score, type Reference } from "../scripts/extraction/score.ts";
import { make } from "./fixtures/facsimiles.mjs";

type Case = { file: string; sha256: string; observed: Record<string, unknown>; correct: number };
const fixture: { references: Record<string, Omit<Reference, "format">>; records: Case[] } =
  JSON.parse(readFileSync(new URL("./fixtures/phase6.json", import.meta.url), "utf8"));

// Simulate literal rows from the document generator, never from expected
// answers. This checks how a legible reading is used, not model accuracy.
function simulateRows(printed: string[][]) {
  return printed.flatMap(([nome, token]) => {
    const s = token.trim().replace(/ *€$/, "");
    if (!/^(?:\d{1,3}\.)*\d{1,3},\d{2}$/.test(s)) return [];
    return [{ nome, importo: Number(s.replaceAll(".", "").replace(",", ".")) }];
  });
}

for (const [index, id] of ["luce", "gas", "ordinario", "rimborso"].entries()) {
  for (const format of ["pdf", "photo"] as const) {
    const name = id + (format === "pdf" ? ".pdf" : ".jpg");
    test("facsimile senza chiamate IA · " + name, async (t) => {
      const row = fixture.records.find((r) => r.file === name);
      assert.ok(row);
      const reference = { ...fixture.references[id], format };
      const generated = await make(id, index);
      const bytes = generated[format];
      const mimeType = validateDocumentBuffer(bytes);
      assert.equal(mimeType, format === "pdf" ? "application/pdf" : "image/jpeg");
      const same = createHash("sha256").update(bytes).digest("hex") === row.sha256;
      // Font rendering / JPEG codecs may differ between platforms.
      if (format === "pdf") assert.ok(same);
      const blocks = await documentContent({
        fileBase64: bytes.toString("base64"), mimeType, documentType: reference.type,
      });
      const photo = format === "photo";
      assert.deepEqual(blocks.map((b) => b.type), photo ? ["image", "image", "text"] : ["document", "text"]);
      if (photo) {
        const [full, detail] = blocks;
        assert.ok(full.type === "image" && detail.type === "image");
        assert.notEqual(full.source.data, detail.source.data);
        assert.equal(validateDocumentBuffer(Buffer.from(detail.source.data, "base64")), "image/jpeg");
      }

      const key = (reference.type === "BUSTA_PAGA" ? "payroll_" : "bill_") + format;
      const run = (raw: unknown) => score([{ reference, outcome: { raw } }])[key];
      // Legacy records predate labelled dates and sale breakdowns. A
      // replay alone must now abstain. Add separate transcriptions of
      // the old printed rows only to the simulated regression.
      const legacy = run(row.observed);
      const unverified = id === "gas" ? 2 : id === "luce" ? 1 : 0;
      assert.equal(legacy.totals.correct, row.correct - unverified);
      const proof = id === "luce" ? { date_documento: [{ nome: "Scadenza", data: "21/04/2026" }] }
        : id === "gas" ? { vendita_gas: {
          consumi: { nome: "Materia gas", prezzo: 0.4278, importo: 53.26 },
          fissa: { nome: "Quota fissa di vendita del gas", importo: 11.50 },
        } } : {};
      const supported = { ...row.observed, ...proof };
      const before = run(supported);
      assert.equal(before.totals.correct, row.correct);
      assert.equal(before.totals.omitted, before.readable - row.correct);
      const after = run(photo ? { ...supported, riscontri: simulateRows(generated.printed) } : supported);
      assert.equal(after.validated, 1);
      assert.equal(after.totals.correct, before.readable);
      assert.equal(after.totals.absent, id === "gas" ? 1 : 0);
      assert.equal(after.totals.invented, 0);
      if (photo) {
        const lines = generated.printed.map((pair: string[]) => pair.join(" | ")).join("\n");
        const { values } = readLines(reference.type, lines);
        for (const [field, result] of Object.entries(before.fields)) {
          if (result.omitted) assert.equal(values[field], String(Number(reference.expected[field]?.replace(",", "."))).replace(".", ","));
        }
      }
      t.diagnostic(name + " · SHA-256 " + (same ? "identico" : "diverso") +
        " · senza nuovi riscontri " + legacy.totals.correct + " · con righe simulate " + after.totals.correct + "/" + after.readable);
    });
  }
}
