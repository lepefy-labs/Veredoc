// Fixed synthetic corpus only. No user uploads, database, external paths,
// API route or prompt overrides. This is separate from the private batch CLI.
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";

const env = process.env;
const release = "Verifica gli otto facsimili con il modello di Veredoc [qa8-95ebf34]";
const expires = Date.parse("2026-12-22T21:21:00Z");
const selected = env.VERCEL_ENV === "production" && env.VERCEL_GIT_COMMIT_REF === "main" &&
  env.VERCEL_GIT_COMMIT_MESSAGE?.trim() === release && Date.now() < expires;

async function verify() {
  console.log("QA8 preflight");
  const { AnthropicProvider, MODEL } = await import("../../lib/ai/providers/anthropic.ts");
  if (MODEL !== "claude-haiku-4-5" || (env.AI_PROVIDER ?? "anthropic") !== "anthropic" ||
      !env.ANTHROPIC_API_KEY || env.ANTHROPIC_API_KEY.startsWith("test-") ||
      env.ANTHROPIC_BASE_URL || env.ANTHROPIC_LOG) {
    console.log("QA8 configuration mismatch");
    return;
  }
  const { make } = await import("../../tests/fixtures/facsimiles.mjs");
  const { validateDocumentBuffer } = await import("../../lib/documents/upload-validation.ts");
  const { score, checkReference } = await import("./score.ts");
  const { fieldValue } = await import("../../lib/ai/review.ts");
  const { validateBollettaOutput, validateBustaPagaOutput } = await import("../../lib/ai/validate.ts");
  const fixture = JSON.parse(await readFile(new URL("../../tests/fixtures/phase6.json", import.meta.url), "utf8"));
  const batch = [];
  for (const [index, id] of ["luce", "gas", "ordinario", "rimborso"].entries()) {
    const generated = await make(id, index);
    for (const format of ["pdf", "photo"]) {
      const file = id + (format === "pdf" ? ".pdf" : ".jpg");
      const prior = fixture.records.find((row) => row.file === file);
      const reference = { ...fixture.references[id], format };
      checkReference(reference);
      const bytes = generated[format];
      const mimeType = validateDocumentBuffer(bytes, format === "pdf" ? "application/pdf" : "image/jpeg");
      const sha256 = createHash("sha256").update(bytes).digest("hex");
      if (sha256 !== prior?.sha256) throw Error("fingerprint");
      const payroll = reference.type === "BUSTA_PAGA";
      const group = (payroll ? "payroll_" : "bill_") + format;
      const before = score([{ reference, outcome: { raw: prior.observed } }])[group];
      if (!before.validated || before.totals.correct !== prior.correct) throw Error("baseline");
      batch.push({ file, sha256, reference, group, before, payroll,
        params: { mimeType, fileBase64: bytes.toString("base64"), documentType: reference.type } });
    }
  }
  if (batch.length !== 8 || new Set(batch.map((d) => d.sha256)).size !== 8 ||
      batch.reduce((n, d) => n + d.before.readable, 0) !== 64 ||
      batch.reduce((n, d) => n + d.before.totals.omitted, 0) !== 4) throw Error("corpus");

  // A cache-restoring rebuild during the short release window must skip the batch.
  await mkdir(".next/cache", { recursive: true });
  await writeFile(".next/cache/qa8-95ebf34.done", "started", { flag: "wx" });
  console.log("QA8 verified", MODEL, batch.length, "SHA-256");
  const provider = new AnthropicProvider();
  const results = [];
  for (const { file, reference, group, payroll, params, before } of batch) {
    let outcome;
    try {
      const { raw } = await provider.analyzeDocument(params);
      outcome = { raw };
    } catch (error) {
      outcome = { failed: true };
      console.log("QA8 unavailable", file, Number.isInteger(error?.status) ? error.status : "response");
    }
    const row = { reference, outcome };
    results.push(row);
    const after = score([row])[group];
    const raw = outcome.raw;
    const valid = after.validated ? (payroll ? validateBustaPagaOutput(raw) : validateBollettaOutput(raw)) : {};
    const details = {};
    for (const [key, counts] of Object.entries(after.fields)) {
      const old = before.fields[key];
      const output = fieldValue(valid, key);
      const input = fieldValue(raw ?? {}, key);
      // The report only contains known synthetic field names, status codes
      // and numeric readings. Never print model prose or exception messages.
      if (old.omitted || (!counts.correct && !counts.absent) || input !== output) {
        details[key] = [Object.keys(counts).find((k) => counts[k]),
          Number.isFinite(input) ? input : null, Number.isFinite(output) ? output : null];
      }
    }
    console.log("QA8 file " + JSON.stringify({ file, classified: after.classified, validated: after.validated,
      previous: before.totals.correct, correct: after.totals.correct, readable: after.readable, details }));
  }
  for (const [group, result] of Object.entries(score(results))) {
    console.log("QA8 group " + JSON.stringify({ group, ...result.totals }));
  }
  console.log("QA8 complete", results.length);
}

// Never make publication depend on the availability of the model.
if (selected) {
  const deadline = setTimeout(() => {
    console.log("QA8 timeout");
    process.exit(0);
  }, 180000);
  deadline.unref();
  try {
    await verify();
  } catch (error) {
    const reason = ["fingerprint", "baseline", "corpus"].includes(error?.message) ? error.message : "preflight or execution";
    console.log("QA8 stopped", error?.code === "EEXIST" ? "already started" : reason);
  } finally {
    clearTimeout(deadline);
  }
}
