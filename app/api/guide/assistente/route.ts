import { guideEvidence, lookupRevision, resolveLookup } from "@/lib/pratiche/assistant-evidence";
import { guideChecks } from "@/lib/pratiche/guide-checks";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { rankPublishedInstructions } from "@/lib/ai/providers/anthropic";
import { logOperationalEvent } from "@/lib/observability/operations";
import { apiError, smallJson } from "@/lib/pratiche/api";
import { assistantTopics, validateSelection, mergeSelection, isAssistantTopic, relevantInstructions } from "@/lib/pratiche/guide-assistant";
import { focusedInstructions } from "@/lib/pratiche/case-assistant";
import { publicGuide, publishedFocus } from "@/lib/pratiche/public-guides";
import { enforceRateLimits } from "@/lib/security/rate-limit-server";

const noStore = { "Cache-Control": "no-store" };

function dailyLimit(value: string | undefined, fallback: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= 500 ? parsed : fallback;
}

function unitCost(inputTokens: number, outputTokens: number) {
  const inputPrice = Number(process.env.GUIDE_ASSISTANT_INPUT_USD_PER_MILLION);
  const outputPrice = Number(process.env.GUIDE_ASSISTANT_OUTPUT_USD_PER_MILLION);
  if (!Number.isFinite(inputPrice) || inputPrice <= 0 || !Number.isFinite(outputPrice) || outputPrice <= 0) return undefined;
  return (inputTokens * inputPrice + outputTokens * outputPrice) / 1_000_000;
}

export async function POST(request: Request) {
  try {
    const body = await smallJson(request);
    const { slug, topic, edition, focus, lookup } = body;
    const search = topic === "ricerca";
    const allowed = search ? ["slug", "topic", "edition", "lookup", "revision"] : ["slug", "topic", "edition", "focus"];
    if (typeof slug !== "string" || !/^[a-z0-9-]{1,100}$/.test(slug) || (!search && !isAssistantTopic(topic)) || Object.keys(body).some(k => !allowed.includes(k))) {
      return NextResponse.json({ error: "Domanda non disponibile." }, { status: 400, headers: noStore });
    }
    const item = await publicGuide(slug);
    if (!item) return NextResponse.json({ error: "Guida non disponibile." }, { status: 404, headers: noStore });

    let question: string;
    let candidates: ReturnType<typeof relevantInstructions>;
    let required: typeof candidates = [];
    if (search) {
      if (edition !== item.versionId || body.revision !== lookupRevision) {
        return NextResponse.json({ error: "Ricarica la guida aggiornata." }, { status: 409, headers: noStore });
      }
      const match = resolveLookup(lookup, guideEvidence(item.guide, guideChecks(item.versionId)));
      if (!match) return NextResponse.json({ error: "Ricerca non valida." }, { status: 400, headers: noStore });
      question = item.title + " · " + match.question;
      candidates = match.candidates;
      required = match.required;
    } else {
      question = assistantTopics[topic];
      candidates = relevantInstructions(item.guide, topic);
    }
    if (!search && (edition !== undefined || focus !== undefined)) {
      if (!(await auth())?.user?.id) return NextResponse.json({ error: "Accedi per continuare." }, { status: 401, headers: noStore });
      if (edition !== item.versionId || typeof focus !== "string" || !/^[a-z][a-z0-9_]{1,63}$/.test(focus))
        return NextResponse.json({ error: "Versione o passaggio non disponibile." }, { status: 400, headers: noStore });
      const title = await publishedFocus(slug, item.versionId, focus);
      if (!title) return NextResponse.json({ error: "Passaggio non disponibile." }, { status: 404, headers: noStore });
      question += " " + title;
      candidates = focusedInstructions(title, candidates);
    }
    candidates = candidates.slice(0, 12);
    let instructions = mergeSelection(candidates, required, null);
    let assisted = false;
    const canRank = required.length < Math.min(3, candidates.length) && candidates.length > (search ? 1 : 3);
    if (canRank && process.env.GUIDE_ASSISTANT_AI_ENABLED === "true" && process.env.ANTHROPIC_API_KEY) {
      const session = await auth();
      if (session?.user?.id) {
        const scopedLimit = { name: "guide-assistant:user", limit: dailyLimit(process.env.GUIDE_ASSISTANT_USER_LIMIT, 8), windowSeconds: 86400 };
        const overallLimit = { name: "guide-assistant:global", limit: dailyLimit(process.env.GUIDE_ASSISTANT_GLOBAL_LIMIT, 50), windowSeconds: 86400 };
        const scoped = await enforceRateLimits("guide-assistant", [{ rule: scopedLimit, subject: session.user.id }]);
        if (scoped.enforced && scoped.allowed) {
          const overall = await enforceRateLimits("guide-assistant", [{ rule: overallLimit, subject: "global" }]);
          if (overall.enforced && overall.allowed) {
            try {
              const ranked = await rankPublishedInstructions(question, candidates.map(({ title, detail }) => ({ title, detail })));
              const { selection, reason } = validateSelection(candidates, ranked.output);
              logOperationalEvent("pratiche.guide_assistant_used", {
                model: ranked.model, inputTokens: ranked.inputTokens, outputTokens: ranked.outputTokens,
                estimatedCostUsd: unitCost(ranked.inputTokens, ranked.outputTokens), selectionAccepted: Boolean(selection), rejectionReason: reason,
              });
              if (selection) {
                instructions = mergeSelection(candidates, required, selection);
                assisted = instructions.some(row => !required.includes(row));
              }
            } catch {
              logOperationalEvent("pratiche.guide_assistant_fallback", {}, "warn");
            }
          }
        }
      }
    }

    const moreDocuments = !focus && candidates.some(row => !instructions.includes(row) &&
      (topic === "documenti" || ("section" in row && row.section === "documenti")));
    return NextResponse.json({
      instructions, assisted, moreDocuments, source: item.guide.source, reviewedOn: item.reviewedOn,
      portal: topic === "presentazione" || (search && instructions.some(row => "section" in row && row.section === "dove")) ? item.guide.link : undefined,
    }, { headers: noStore });
  } catch (error) {
    return apiError(error);
  }
}
