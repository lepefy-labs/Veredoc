import type { PracticalGuide } from "./guide-content.ts";

export const assistantTopics = {
  documenti: "Cosa devo preparare?",
  passaggi: "Quali passaggi seguire?",
  presentazione: "Come accedo al servizio?",
} as const;

export type AssistantTopic = keyof typeof assistantTopics;
export type AssistantInstruction = { title: string; detail: string };

export function isAssistantTopic(value: unknown): value is AssistantTopic {
  return typeof value === "string" && Object.hasOwn(assistantTopics, value);
}

export function relevantInstructions(guide: PracticalGuide, topic: AssistantTopic): AssistantInstruction[] {
  if (topic === "documenti") return guide.documents;
  if (topic === "passaggi") return guide.steps;
  return [{ title: guide.link.label, detail: guide.destination }];
}

// Pin verified deadlines and direct title matches before the optional ranking.
export function mergeSelection<T>(candidates: readonly T[], required: readonly T[], selection: readonly T[] | null) {
  const allowed = new Set(candidates);
  return [...new Set([...required, ...(selection ?? candidates)])].filter(row => allowed.has(row)).slice(0, 3);
}

export function validateSelection<T>(instructions: readonly T[], raw: string) {
  function reject(reason: "format" | "count" | "index" | "duplicate") {
    return { selection: null, reason };
  }
  try {
    const text = raw.trim();
    const fenced = /^\x60{3}(?:json)?\s*(\[[^\]]+\])\s*\x60{3}$/i.exec(text);
    const selection: unknown = JSON.parse(fenced?.[1] ?? text);
    if (!Array.isArray(selection)) return reject("format");
    if (selection.length === 0 || selection.length > 3) return reject("count");
    const indices = new Set<number>();
    for (const index of selection) {
      if (!Number.isSafeInteger(index) || index < 0 || index >= instructions.length) return reject("index");
      if (indices.has(index)) return reject("duplicate");
      indices.add(index);
    }
    return { selection: [...indices].map(index => instructions[index]), reason: undefined };
  } catch {
    return reject("format");
  }
}

export function applyInstructionSelection<T>(instructions: readonly T[], raw: string) {
  return validateSelection(instructions, raw).selection;
}
