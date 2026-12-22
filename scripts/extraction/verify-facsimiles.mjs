// Fixed synthetic corpus only. No user uploads, database, external paths,
// API route or prompt overrides. This is separate from the private batch CLI.
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";

const env = process.env;
const release = "Verifica vendita gas e scadenze e isola le righe dubbie dei cedolini [qa10-6297fea]";
const expires = Date.parse("2026-12-22T22:05:00Z");
const selected = env.VERCEL_ENV === "production" && env.VERCEL_GIT_COMMIT_REF === "main" &&
  env.VERCEL_GIT_COMMIT_MESSAGE?.trim() === release && Date.now() < expires;

async function verify() {
  console.log("QA10 preflight");
  const { AnthropicProvider, MODEL } = await import("../../lib/ai/providers/anthropic.ts");
  if (MODEL !== "claude-haiku-4-5" || (env.AI_PROVIDER ?? "anthropic") !== "anthropic" ||
      !env.ANTHROPIC_API_KEY || env.ANTHROPIC_API_KEY.startsWith("test-") ||
      env.ANTHROPIC_BASE_URL || env.ANTHROPIC_LOG) {
    console.log("QA10 configuration mismatch");
    return;
  }
  const { makeVariants } = await import("../../tests/fixtures/variants.mjs");
  const { validateDocumentBuffer } = await import("../../lib/documents/upload-validation.ts");
  const { score, checkReference } = await import("./score.ts");
  const { fieldValue } = await import("../../lib/ai/review.ts");
  const { validateBollettaOutput, validateBustaPagaOutput } = await import("../../lib/ai/validate.ts");
  const references = JSON.parse(await readFile(new URL("../../tests/fixtures/phase9.json", import.meta.url), "utf8"));
  const batch = [];
  for (const id of ["gas", "luce", "premio", "trasferta"]) {
    const variants = await makeVariants(id);
    for (const quality of ["pdf", "nitida", "media", "difficile"]) {
      const format = quality === "pdf" ? "pdf" : "photo";
      const file = id + "-" + quality;
      const reference = { ...references[id], format };
      checkReference(reference);
      const bytes = variants[quality];
      const mimeType = validateDocumentBuffer(bytes, format === "pdf" ? "application/pdf" : "image/jpeg");
      const sha256 = createHash("sha256").update(bytes).digest("hex");
      const payroll = reference.type === "BUSTA_PAGA";
      const group = (payroll ? "payroll_" : "bill_") + format;
      batch.push({ file, sha256, reference, group, payroll,
        params: { mimeType, fileBase64: bytes.toString("base64"), documentType: reference.type } });
    }
  }
  if (batch.length !== 16 || new Set(batch.map((d) => d.sha256)).size !== 16 ||
      batch.some(({ reference }) => Object.values(reference.expected).filter((v) => v !== null).length !== 8))
    throw Error("corpus");

  // A cache-restoring rebuild during the short release window must skip the batch.
  await mkdir(".next/cache", { recursive: true });
  await writeFile(".next/cache/qa10-6297fea.done", "started", { flag: "wx" });
  console.log("QA10 verified", MODEL, batch.length, "unique files");
  const provider = new AnthropicProvider();
  const results = [];
  for (const { file, reference, group, payroll, params, sha256 } of batch) {
    let outcome, usage;
    const start = Date.now();
    try {
      const { raw, usage: tokens } = await provider.analyzeDocument(params);
      usage = tokens;
      outcome = { raw };
    } catch (error) {
      outcome = { failed: true };
      console.log("QA10 unavailable", file, Number.isInteger(error?.status) ? error.status : "response");
    }
    const row = { reference, outcome };
    results.push(row);
    const after = score([row])[group];
    const raw = outcome.raw;
    const valid = after.validated ? (payroll ? validateBustaPagaOutput(raw) : validateBollettaOutput(raw)) : {};
    const details = {};
    for (const [key, counts] of Object.entries(after.fields)) {
      const output = fieldValue(valid, key);
      const input = fieldValue(raw ?? {}, key);
      // The report only contains known synthetic field names, status codes
      // and numeric readings. Never print model prose or exception messages.
      if ((!counts.correct && !counts.absent) || input !== output) {
        details[key] = [Object.keys(counts).find((k) => counts[k]),
          Number.isFinite(input) ? input : null, Number.isFinite(output) ? output : null];
      }
    }
    console.log("QA10 file " + JSON.stringify({ file, classified: after.classified, validated: after.validated,
      sha256, usage, ms: Date.now() - start, rejectedRows: valid.righe_incomplete ?? null,
      gasVerified: valid.vendita_gas_verificata, dateCandidate: !!raw?.scadenza, correct: after.totals.correct, readable: after.readable, details }));
  }
  for (const [group, result] of Object.entries(score(results))) {
    console.log("QA10 group " + JSON.stringify({ group, ...result.totals }));
  }
  console.log("QA10 complete", results.length);
}

// Never make publication depend on the availability of the model.
if (selected) {
  const deadline = setTimeout(() => {
    console.log("QA10 timeout");
    process.exit(0);
  }, 420000);
  deadline.unref();
  try {
    await verify();
  } catch (error) {
    const reason = error?.message === "corpus" ? "corpus" : "preflight or execution";
    console.log("QA10 stopped", error?.code === "EEXIST" ? "already started" : reason);
  } finally {
    clearTimeout(deadline);
  }
}
