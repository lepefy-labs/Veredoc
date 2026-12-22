import assert from "node:assert/strict";
import test from "node:test";
import { AnthropicProvider, DEFAULT_MODEL, DOCUMENT_MAX_TOKENS, MODEL,
  rankPublishedInstructions } from "../lib/ai/providers/anthropic.ts";

test("Haiku 5.5 è il modello predefinito delle nuove letture", () => {
  assert.equal(DEFAULT_MODEL, "claude-haiku-5-5");
  assert.equal(MODEL, process.env.ANTHROPIC_MODEL?.trim() || DEFAULT_MODEL);
  if (MODEL === DEFAULT_MODEL) assert.equal(DOCUMENT_MAX_TOKENS, 8192);
});

test("trasporto Anthropic simulato · JSON, blocchi di ragionamento e risposta interrotta", async (t) => {
  const saved = new Map(["ANTHROPIC_API_KEY", "ANTHROPIC_BASE_URL", "GUIDE_ASSISTANT_MODEL"]
    .map((key) => [key, process.env[key]] as const));
  const fetchBefore = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = fetchBefore;
    for (const [key, value] of saved) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  process.env.ANTHROPIC_API_KEY = "test-anthropic-key";
  process.env.ANTHROPIC_BASE_URL = "http://127.0.0.1:1";
  delete process.env.GUIDE_ASSISTANT_MODEL;
  const calls: Record<string, unknown>[] = [];
  let stop = "end_turn";
  let output = '{"tipo_rilevato":"gas"}';
  globalThis.fetch = async (input, init) => {
    const body = typeof init?.body === "string" ? init.body : input instanceof Request ? await input.text() : "";
    calls.push(JSON.parse(body));
    return Response.json({
      id: "msg_test", type: "message", role: "assistant", model: MODEL, stop_reason: stop,
      content: [{ type: "thinking", thinking: "", signature: "test" }, { type: "text", text: output }],
      usage: { input_tokens: 123, output_tokens: 456 },
    });
  };
  const client = new AnthropicProvider();
  const doc = { fileBase64: "JVBERi0=", mimeType: "application/pdf", documentType: "BOLLETTA_GAS" } as const;
  const result = await client.analyzeDocument(doc);
  assert.deepEqual(result.raw, { tipo_rilevato: "gas" });
  assert.equal(result.model, MODEL);
  assert.deepEqual(result.usage, { inputTokens: 123, outputTokens: 456 });
  assert.equal(calls[0].model, MODEL);
  assert.equal(calls[0].max_tokens, DOCUMENT_MAX_TOKENS);
  assert.equal(calls[0].thinking, undefined);
  stop = "max_tokens";
  await assert.rejects(client.analyzeDocument(doc), /limite di token/);
  stop = "refusal";
  await assert.rejects(client.analyzeDocument(doc), /incompleta/);
  stop = "end_turn";
  output = "[0]";
  const selection = await rankPublishedInstructions("Argomento", [{ title: "Titolo", detail: "Dettaglio" }]);
  assert.equal(selection.output, "[0]");
  assert.equal(calls[3].model, MODEL);
  assert.equal(calls[3].max_tokens, 40);
  if (MODEL === DEFAULT_MODEL) assert.deepEqual(calls[3].thinking, { type: "disabled" });
  assert.equal(calls.length, 4);
});
