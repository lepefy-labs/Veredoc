import type { Content } from "../pratiche/cms-schema.ts";
import { z } from "zod";

export type Reading = {
  source: string;
  digest: string;
  label: string;
  url: string;
  original: string | null;
  excerpt: string | null;
  format?: string;
  unavailable: boolean;
};
export function compareReading({ original, excerpt, unavailable, ...ref }: Reading) {
  const reason = unavailable
    ? "Controllo non riuscito o più vecchio di 48 ore. Attendi una lettura valida."
    : !original
      ? "Manca il testo di riferimento. Verifica la fonte manualmente."
      : !excerpt
        ? "Testo attuale non leggibile. Verifica il documento originale."
        : "";
  const parts = (text: string) =>
    text.split(/(?<=[.!?;])\s+|\n+/u).flatMap((s) => s.match(/.{1,900}/gu) ?? []);
  const before = parts(original ?? "");
  const after = parts(excerpt ?? "");
  function unique(a: string[], b: string[]) {
    const seen = new Set(b);
    return a.filter((s) => !seen.has(s));
  }
  const removed = unique(before, after),
    added = unique(after, before);
  return {
    ...ref,
    reason:
      reason ||
      (!added.length
        ? "Nessun nuovo passaggio distinguibile. Controlla rimozioni, ordine e impaginazione."
        : ""),
    removed: reason ? [] : removed.slice(0, 8),
    added: reason ? [] : added.slice(0, 8),
    partial:
      ref.format === "pdf" ||
      removed.length > 8 ||
      added.length > 8 ||
      [original, excerpt].some((v) => v && v.length >= 48000),
  };
}
export type Change = ReturnType<typeof compareReading>;

// Only these text slots are editable. Never interpret a model-provided property path.
export function fields(c: Content) {
  const slots = [
    {
      label: "Descrizione",
      text: c.description,
      set: (s: string) => {
        c.description = s;
      },
    },
    {
      label: "Dove presentare la domanda",
      text: c.guide.destination,
      set: (s: string) => {
        c.guide.destination = s;
      },
    },
    {
      label: "Alternativa",
      text: c.guide.alternative,
      set: (s: string) => {
        c.guide.alternative = s;
      },
    },
  ];
  for (const [section, rows] of [
    ["Documento", c.guide.documents],
    ["Passaggio", c.guide.steps],
    ["Verifica", c.checks],
  ] as const) {
    rows.forEach((row, i) =>
      slots.push({
        label: section + " " + (i + 1) + " · " + row.title,
        text: row.detail,
        set: (s: string) => {
          row.detail = s;
        },
      }),
    );
  }
  return slots;
}
export function targets(c: Content) {
  let budget = 30000;
  return fields(c).flatMap(({ label, text }, id) => {
    if (!text.trim() || text.length + label.length > budget) return [];
    budget -= text.length + label.length;
    return [{ id, label, text }];
  });
}
const output = z.strictObject({
  summary: z.string().trim().min(1).max(500),
  proposals: z
    .array(
      z.strictObject({
        id: z.int().nonnegative(),
        replacement: z.string().trim().min(1).max(2500),
        quote: z.string().trim().min(15).max(600),
        reason: z.string().trim().min(1).max(420),
      }),
    )
    .max(4),
});
export function validateReview(raw: string, change: Change, c: Content | ReturnType<typeof targets>) {
  if (change.reason) throw Error("unavailable");
  const data = output.parse(JSON.parse(raw));
  const available = Array.isArray(c) ? c : targets(c);
  const used = new Set<number>();
  const proposals = data.proposals.map((p) => {
    const slot = available.find((t) => t.id === p.id);
    if (
      !slot ||
      used.has(p.id) ||
      p.replacement === slot.text ||
      (!p.id && p.replacement.length > 600) ||
      !change.added.some((line) => line.includes(p.quote)) ||
      /https?:|www\.|[<>]|\p{Cc}/iu.test(p.replacement) ||
      (p.replacement.match(/\d+(?:[.,/]\d+)*/g) ?? []).some(
        (n) => !(slot.text + " " + p.quote).match(/\d+(?:[.,/]\d+)*/g)?.includes(n),
      )
    )
      throw Error("unsupported");
    used.add(p.id);
    return { ...p, label: slot.label, previous: slot.text };
  });
  return { summary: data.summary, proposals };
}
export type Review = ReturnType<typeof validateReview>;
export function applyProposal(c: Content, p: Review["proposals"][number]) {
  const copy = structuredClone(c);
  const field = fields(copy)[p.id];
  if (!field || field.label !== p.label || field.text !== p.previous) return;
  field.set(p.replacement);
  return copy;
}
