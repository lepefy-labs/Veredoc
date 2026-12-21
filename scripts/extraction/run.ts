import { readFile } from "node:fs/promises";
import { join, isAbsolute } from "node:path";
import { createHash } from "node:crypto";
import { evaluate, parseBatch, preflight } from "./batch.ts";
import { object, score, type Outcome } from "./score.ts";

async function main() {
  const [, , mode, root, limit] = process.argv;
  if (!["check", "live", "replay"].includes(mode) || !root || !isAbsolute(root))
    throw new Error("Modalità o percorso mancante.");
  const load = async (name: string): Promise<unknown> => JSON.parse(await readFile(join(root, name), "utf8"));
  const batch = parseBatch(await load("manifest.json"));
  const read = ({ sha256 }: { sha256: string }) => readFile(join(root, sha256));
  if (mode === "check") {
    await preflight(batch, read);
    return { mode, filesChecked: batch.items.length, calls: 0 };
  }
  if (mode === "replay") {
    await preflight(batch, read);
    const saved = await load("first-pass.json");
    if (!object(saved) || !object(saved.results) || Object.keys(saved.results).length !== batch.items.length)
      throw new Error("Risultati incompleti.");
    const results = saved.results;
    const rows = batch.items.map((reference) => {
      const row = results[reference.sha256];
      if (!object(row)) throw new Error("Risultato non associato al file.");
      const raw = row.rawExtracted;
      let outcome: Outcome;
      if (row.failed === true && !("rawExtracted" in row)) outcome = { failed: true };
      else if (object(raw) && !("failed" in row) &&
          !["correzioni", "verifica", "confronto_mercato"].some((key) => key in raw))
        outcome = { raw };
      else throw new Error("Usare la prima estrazione.");
      return { reference, outcome };
    });
    return { mode, calls: 0, groups: score(rows) };
  }
  if (String(batch.items.length) !== limit || !batch.approvedForModel ||
      process.env.VERCEL_ENV === "production" || process.env.CI ||
      (process.env.AI_PROVIDER ?? "anthropic") !== "anthropic" ||
      !process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_API_KEY.startsWith("test-") ||
      process.env.ANTHROPIC_BASE_URL || process.env.ANTHROPIC_LOG)
    throw new Error("Ambiente o numero di analisi non autorizzato.");

  const { AnthropicProvider, MODEL } = await import("../../lib/ai/providers/anthropic.ts");
  const provider = new AnthropicProvider();
  const providerRevision = createHash("sha256").update(
    await readFile(new URL("../../lib/ai/providers/anthropic.ts", import.meta.url))
  ).digest("hex");
  const groups = await evaluate(batch, read, (params) => provider.analyzeDocument(params));
  return { mode, provider: "anthropic", model: MODEL, providerRevision, groups };
}

// Do not log paths, filenames, model output, stack traces or document contents.
main().then((report) => process.stdout.write(JSON.stringify(report, null, 2) + "\n"))
  .catch(() => {
    process.stderr.write("Verifica interrotta. Controllare ambiente, autorizzazioni, manifest e file in area riservata.\n");
    process.exitCode = 1;
  });
