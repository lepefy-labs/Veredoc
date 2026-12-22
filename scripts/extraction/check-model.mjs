// No API client, documents, environment values or live inference in the build.
if (process.env.VERCEL_ENV === "production") {
  const { MODEL, DEFAULT_MODEL, DOCUMENT_MAX_TOKENS } = await import("../../lib/ai/providers/anthropic.ts");
  const anthropic = (process.env.AI_PROVIDER ?? "anthropic") === "anthropic";
  if (anthropic && MODEL === DEFAULT_MODEL) {
    console.log("Veredoc document model", DEFAULT_MODEL, "max_tokens", DOCUMENT_MAX_TOKENS);
  } else {
    console.warn("Veredoc document model override active");
  }
}
