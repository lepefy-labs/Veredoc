// Standard USD per million tokens, no batch or prompt caching.
// https://platform.claude.com/docs/en/models/haiku-5-5/overview
// https://platform.claude.com/docs/en/models/haiku-4-5/overview
export function costUsd(model, inputTokens, outputTokens) {
  if (![inputTokens, outputTokens].every((n) => Number.isSafeInteger(n) && n >= 0))
    throw Error("usage");
  if (model === "claude-haiku-4-5") return (inputTokens + outputTokens * 5) / 1e6;
  if (model === "claude-haiku-5-5") {
    const rate = inputTokens > 100000 ? 0.50 : 0.10;
    return (inputTokens + outputTokens * 5) * rate / 1e6;
  }
  throw Error("model");
}

export function sameCorpus(records, batch) {
  const files = new Map(records.map((row) => [row.file, row.sha256]));
  return records.length === 16 && batch.length === 16 && files.size === 16 &&
    new Set(batch.map((row) => row.sha256)).size === 16 &&
    batch.every(({ file, sha256 }) => /^[a-f0-9]{64}$/.test(sha256) && files.get(file) === sha256);
}

// The unit is a single file, including image processing and validation.
// Keep incomplete API measurements out of cost / latency comparisons.
export function summarize(model, records) {
  if (!records.length || records.some((r) => !Number.isFinite(r.ms) || r.ms < 0 ||
      !Number.isInteger(r.correct) || r.correct < 0 || r.correct > 8)) throw Error("records");
  const times = records.map((r) => r.ms).sort((a, b) => a - b);
  const mid = Math.floor(times.length / 2);
  const sum = (pick) => records.reduce((n, r) => n + pick(r), 0);
  return {
    files: records.length,
    correct: sum((r) => r.correct),
    exact: records.filter((r) => r.correct === 8 && !r.invented.length).length,
    wrong: sum((r) => r.wrong.length),
    omitted: sum((r) => r.omitted.length),
    invented: sum((r) => r.invented.length),
    inputTokens: sum((r) => r.inputTokens),
    outputTokens: sum((r) => r.outputTokens),
    usd: Number(sum((r) => costUsd(model, r.inputTokens, r.outputTokens)).toFixed(8)),
    meanMs: sum((r) => r.ms) / times.length,
    medianMs: (times[mid] + times[Math.floor((times.length - 1) / 2)]) / 2,
    maxMs: times[times.length - 1],
  };
}
