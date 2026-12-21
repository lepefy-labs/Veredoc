import type { AnalyzeDocumentParams } from "../../lib/ai/types.ts";
import { reviewFields, fieldValue, parseInput, type Field } from "../../lib/ai/review.ts";
import { parsePeriod } from "../../lib/insights/period.ts";
import { validateBollettaOutput, validateBustaPagaOutput } from "../../lib/ai/validate.ts";

type Type = AnalyzeDocumentParams["documentType"];
const detected = { BOLLETTA_LUCE: "luce", BOLLETTA_GAS: "gas", BOLLETTA_INTERNET: "internet", BUSTA_PAGA: "busta_paga" };
type Data = Record<string, unknown>;
export type Reference = { type: Type; format: "pdf" | "photo"; expected: Record<string, string | null> };
export type Outcome = { raw: unknown } | { failed: true };

export function object(x: unknown): x is Data {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}

function normalizedText(s: string) {
  return s.trim().normalize("NFC").toLowerCase().replace(/\s+/g, " ");
}

// Every field needs a decision. A missing annotation must never silently
// remove a hard case from the denominator. Blank strings are not zero.
export function checkReference(item: unknown): asserts item is Reference {
  if (!object(item) || typeof item.type !== "string" || !Object.hasOwn(detected, item.type) ||
      (item.format !== "pdf" && item.format !== "photo") || !object(item.expected))
    throw new Error("Scheda di riferimento non valida.");
  const fields = reviewFields(item.type);
  if (Object.keys(item.expected).length !== fields.length) throw new Error("Campi di riferimento incompleti o sconosciuti.");
  let readable = 0;
  for (const f of fields) {
    const v = item.expected[f.key];
    if (v === null || v === "?" || v === "#") continue;
    if (typeof v !== "string" || !v.trim() || parseInput(f, v) == null)
      throw new Error("Riferimento non valido per " + f.key);
    readable++;
  }
  if (!readable) throw new Error("Nessun campo valutabile.");
}

function matches(f: Field, target: string, value: unknown, type: Type, data: Data) {
  if (f.kind === "party") return typeof value === "string" && normalizedText(value) === normalizedText(target);
  if (f.kind === "date") return typeof value === "string" && parseInput(f, value) === parseInput(f, target);
  if (f.kind === "period") {
    const a = parsePeriod(target, type === "BUSTA_PAGA");
    const b = parsePeriod(value, type === "BUSTA_PAGA");
    return !!a && !!b && a.start === b.start && a.end === b.end;
  }
  if (typeof value !== "number" || !Number.isFinite(value)) return false;
  if (f.kind === "quantity") {
    const unit = type === "BOLLETTA_LUCE" ? "kwh" : "smc";
    if (String(fieldValue(data, "consumi.unita")).trim().toLowerCase() !== unit) return false;
  }
  const expected = parseInput(f, target);
  if (typeof expected !== "number") return false;
  if (f.kind === "days" || f.kind === "quantity") return value === expected;
  const decimals = f.kind === "price" ? (target.trim().match(/[,.](\d+)$/)?.[1].length ?? 0) : 2;
  const scale = 10 ** decimals;
  return Math.round(value * scale) === Math.round(expected * scale);
}

function counts() {
  return { correct: 0, wrong: 0, omitted: 0, invented: 0, absent: 0, unavailable: 0,
    illegible: 0, redacted: 0, filledRedacted: 0 };
}
function group() {
  return { files: 0, classified: 0, validated: 0, failed: 0, wrongType: 0, invalid: 0,
    fields: {} as Record<string, ReturnType<typeof counts>> };
}
type Group = ReturnType<typeof group>;

export function score(rows: { reference: Reference; outcome: Outcome }[]) {
  const groups: Record<string, Group> = {
    bill_pdf: group(), bill_photo: group(), payroll_pdf: group(), payroll_photo: group(),
  };
  for (const { reference, outcome } of rows) {
    checkReference(reference);
    const { type, format, expected } = reference;
    const pay = type === "BUSTA_PAGA";
    const g = groups[(pay ? "payroll_" : "bill_") + format];
    g.files++;
    let data: Data | undefined;
    if ("failed" in outcome) g.failed++;
    else if (!object(outcome.raw) || typeof outcome.raw.tipo_rilevato !== "string") g.invalid++;
    else if (outcome.raw.tipo_rilevato !== detected[type]) g.wrongType++;
    else {
      g.classified++;
      try {
        data = pay ? { ...validateBustaPagaOutput(outcome.raw) } : { ...validateBollettaOutput(outcome.raw) };
        g.validated++;
      } catch {
        g.invalid++;
      }
    }
    for (const f of reviewFields(type)) {
      const c = g.fields[f.key] ??= counts();
      const target = expected[f.key];
      const value = data && fieldValue(data, f.key);
      const empty = value == null || value === "";
      if (target === "?") c.illegible++;
      else if (target === "#") {
        c.redacted++;
        if (!empty) c.filledRedacted++;
      } else if (target === null) {
        if (!data) c.unavailable++;
        else if (empty) c.absent++;
        else c.invented++;
      } else if (!data || empty) c.omitted++;
      else if (matches(f, target, value, type, data)) c.correct++;
      else c.wrong++;
    }
  }
  return Object.fromEntries(Object.entries(groups).map(([name, g]) => {
    const totals = Object.values(g.fields).reduce((a, b) => {
      for (const key of Object.keys(a) as (keyof typeof a)[]) a[key] += b[key];
      return a;
    }, counts());
    const readable = totals.correct + totals.wrong + totals.omitted;
    return [name, { ...g, totals, readable, accuracy: readable ? totals.correct / readable : null }];
  }));
}
