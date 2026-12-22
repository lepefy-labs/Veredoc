import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import pdfLib from "pdf-lib";
import sharp from "sharp";
import { makeVariants } from "./fixtures/variants.mjs";
import { checkReference } from "../scripts/extraction/score.ts";
import { validateDocumentBuffer } from "../lib/documents/upload-validation.ts";

const references = JSON.parse(readFileSync(new URL("./fixtures/phase9.json", import.meta.url), "utf8"));
const profiles = { nitida: 1800, media: 1230, difficile: 870 };

for (const id of ["gas", "luce", "premio", "trasferta"]) {
  test("nuovi facsimili senza chiamate IA · " + id, async (t) => {
    const files: Record<string, Buffer> = await makeVariants(id);
    assert.deepEqual(Object.keys(files), ["pdf", ...Object.keys(profiles)]);
    assert.equal((await pdfLib.PDFDocument.load(files.pdf)).getPageCount(), 1);
    const hashes = new Set<string>();
    for (const [quality, bytes] of Object.entries(files)) {
      const format = quality === "pdf" ? "pdf" : "photo";
      const reference = { ...references[id], format };
      checkReference(reference);
      assert.equal(Object.values(reference.expected).filter((v) => v !== null).length, 8);
      assert.equal(validateDocumentBuffer(bytes), format === "pdf" ? "application/pdf" : "image/jpeg");
      if (format === "photo") {
        const { width, height } = await sharp(bytes).metadata();
        const target = profiles[quality as keyof typeof profiles];
        assert.equal(width, target);
        assert.equal(height, Math.round(target * 1.36));
      }
      const hash = createHash("sha256").update(bytes).digest("hex");
      hashes.add(hash);
      t.diagnostic("Corpus9 " + id + "-" + quality + " " + hash);
    }
    assert.equal(hashes.size, 4);
  });
}
