// Fixed synthetic corpus only. No user uploads, database, external paths,
// API route or prompt overrides. This is separate from the private batch CLI.
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";

import { sameCorpus, summarize } from "./haiku-metrics.mjs";

const env = process.env;
const release = "Confronta Haiku 5.5 e 4.5 sugli stessi 16 facsimili [qa11-b533202]";
const expires = Date.parse("2026-12-22T22:20:00Z");
const candidate = "claude-haiku-5-5";
const selected = env.VERCEL_ENV === "production" && env.VERCEL_GIT_COMMIT_REF === "main" &&
  env.VERCEL_GIT_COMMIT_MESSAGE?.trim() === release && Date.now() < expires;

async function verify() {
  console.log("QA11 preflight");
  const { documentContent, MODEL } = await import("../../lib/ai/providers/anthropic.ts");
  if (MODEL !== "claude-haiku-4-5" || (env.AI_PROVIDER ?? "anthropic") !== "anthropic" ||
      !env.ANTHROPIC_API_KEY || env.ANTHROPIC_API_KEY.startsWith("test-") ||
      env.ANTHROPIC_BASE_URL || env.ANTHROPIC_LOG) {
    console.log("QA11 configuration mismatch");
    return;
  }
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const baseline = JSON.parse(await readFile(new URL("../../tests/fixtures/haiku45.json", import.meta.url), "utf8"));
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
  if (baseline.model !== MODEL || !sameCorpus(baseline.records, batch) ||
      batch.some(({ reference }) => Object.values(reference.expected).filter((v) => v !== null).length !== 8))
    throw Error("corpus");

  // A cache-restoring rebuild during the short release window must skip the batch.
  await mkdir(".next/cache", { recursive: true });
  await writeFile(".next/cache/qa11-b533202.done", "started", { flag: "wx" });
  console.log("QA11 verified", candidate, batch.length, "matched files");
  console.log("QA11 baseline", JSON.stringify(summarize(baseline.model, baseline.records)));

  // Only this standalone process selects the candidate. Keep the same
  // documentContent, 4096 token cap and JSON parsing as the application.
  // Limit to one inference request per file. Never fall back to another model.
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, timeout: 110_000, maxRetries: 0 });
  const measures = [];
  const results = [];
  for (const { file, reference, group, payroll, params, sha256 } of batch) {
    let outcome, usage, stop;
    const start = Date.now();
    try {
      const content = await documentContent(params);
      const response = await client.messages.create({
        model: candidate, max_tokens: 4096, messages: [{ role: "user", content }],
      });
      if (response.model !== candidate && !/^claude-haiku-5-5-\d{8}$/.test(response.model)) {
        console.log("QA11 stopped unexpected model");
        return;
      }
      if (!results.length) console.log("QA11 resolved", response.model);
      usage = { inputTokens: response.usage.input_tokens, outputTokens: response.usage.output_tokens };
      stop = ["end_turn", "max_tokens", "refusal"].includes(response.stop_reason) ? response.stop_reason : "other";
      const text = response.content.find((block) => block.type === "text")?.text ?? "";
      const match = text.match(/\{[\s\S]*\}/);
      outcome = { raw: match ? JSON.parse(match[0]) : null };
    } catch (error) {
      outcome = { failed: true };
      const status = Number.isInteger(error?.status) ? error.status : null;
      console.log("QA11 unavailable", file, status ?? (usage ? "parse" : "request"));
      if ([400, 401, 403, 404].includes(status)) {
        // Check the model catalogue for a deployment/access issue.
        try {
          const models = await client.models.list({ limit: 100 });
          const ids = models.data.map((m) => m.id).filter((id) => /^claude-haiku-\d-\d(-\d{8})?$/.test(id));
          console.log("QA11 listed Haiku", JSON.stringify(ids));
        } catch { console.log("QA11 catalogue unavailable"); }
        console.log("QA11 stopped configuration", status);
        return;
      }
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
    const ms = Date.now() - start;
    const keys = (reason) => Object.keys(after.fields).filter((k) => after.fields[k][reason]);
    if (usage) measures.push({ file, sha256, ms, ...usage, correct: after.totals.correct,
      wrong: keys("wrong"), omitted: keys("omitted"), invented: keys("invented") });
    console.log("QA11 file " + JSON.stringify({ file, classified: after.classified, validated: after.validated,
      sha256, usage, ms, stop, rejectedRows: valid.righe_incomplete ?? null,
      gasVerified: valid.vendita_gas_verificata, dateCandidate: !!raw?.scadenza, correct: after.totals.correct, readable: after.readable, details }));
  }
  for (const [group, result] of Object.entries(score(results))) {
    console.log("QA11 group " + JSON.stringify({ group, ...result.totals }));
  }
  if (sameCorpus(baseline.records, measures))
    console.log("QA11 candidate", JSON.stringify(summarize(candidate, measures)));
  else console.log("QA11 incomplete usage", measures.length);
  console.log("QA11 complete", results.length);
}

// Never make publication depend on the availability of the model.
if (selected) {
  const deadline = setTimeout(() => {
    console.log("QA11 timeout");
    process.exit(0);
  }, 420000);
  deadline.unref();
  try {
    await verify();
  } catch (error) {
    const reason = error?.message === "corpus" ? "corpus" : "preflight or execution";
    console.log("QA11 stopped", error?.code === "EEXIST" ? "already started" : reason);
  } finally {
    clearTimeout(deadline);
  }
}
