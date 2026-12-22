import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { costUsd, sameCorpus, summarize } from "../scripts/extraction/haiku-metrics.mjs";

type FileId = { file: string; sha256: string };
const { records, model } = JSON.parse(readFileSync(new URL("./fixtures/haiku45.json", import.meta.url), "utf8"));

test("Haiku · il riferimento è il lotto della fase 10, inclusi errori e omissioni", () => {
  assert.deepEqual(summarize(model, records), {
    files: 16, correct: 122, exact: 11, wrong: 1, omitted: 5, invented: 0,
    inputTokens: 109532, outputTokens: 16605, usd: 0.192557,
    meanMs: 9174.6875, medianMs: 8651, maxMs: 14185,
  });
  const rows = [{ ...records[0], invented: ["scadenza"] }];
  assert.equal(summarize(model, rows).exact, 0);
  assert.throws(() => summarize(model, [{ ...records[0], outputTokens: undefined }]));
});

test("Haiku · sedici nomi e impronte identici, senza duplicati", () => {
  const batch = records.map(({ file, sha256 }: FileId) => ({ file, sha256 })).reverse();
  assert.ok(sameCorpus(records, batch));
  assert.equal(sameCorpus(records, batch.slice(1)), false);
  assert.equal(sameCorpus(records, [...batch.slice(1), batch[1]]), false);
  batch[0].sha256 = "e".repeat(64);
  assert.equal(sameCorpus(records, batch), false);
});

test("Haiku · soglia dei 100.000 token per richiesta e tariffe in USD", () => {
  assert.equal(costUsd("claude-haiku-5-5", 100000, 1000), 0.0105);
  assert.equal(costUsd("claude-haiku-5-5", 100001, 1000), 0.0525005);
  assert.equal(costUsd("claude-haiku-4-5", 100000, 1000), 0.105);
  assert.throws(() => costUsd("unknown", 1, 0));
  assert.throws(() => costUsd(model, 1, -1));
});
