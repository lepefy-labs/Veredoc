import { fieldValue, netCheck, reviewFields, reviewIssues, type Field } from "./review.ts";
import type { PayrollVerification } from "../../types/bustapaga.ts";

type Data = Record<string, unknown>;

export function euros(value: number) {
  return value.toLocaleString("it-IT", { style: "currency", currency: "EUR", useGrouping: "always" });
}

function balance(data: Data, ambiguous: Set<string>) {
  const { stipendio_netto: net, competenze_totali: earnings, trattenute_totali: deductions } = data;
  if (typeof net !== "number" || typeof earnings !== "number" || typeof deductions !== "number" ||
      ["stipendio_netto", "competenze_totali", "trattenute_totali"].some((key) => ambiguous.has(key)) ||
      ![net, earnings, deductions].every((n) => Number.isSafeInteger(Math.round(n * 100)) &&
        Math.abs(n * 100 - Math.round(n * 100)) < 0.0001)) return null;
  const { consistent, difference } = netCheck(net, earnings, deductions);
  if (consistent) return null;
  const calculated = (Math.round(earnings * 100) - Math.round(deductions * 100)) / 100;
  return { earnings, deductions, calculated, delta: difference };
}

// Keep the reasons for exclusion separate from ordinary gaps in the extraction.
export function reportReview(type: string, data: Data) {
  const payroll = type === "BUSTA_PAGA";
  const primary = payroll ? "stipendio_netto" : "importo_totale";
  const fields = reviewFields(type);
  const issues = reviewIssues(type, data);
  const ambiguous = new Set<string>(Array.isArray(data.campi_ambigui) ? data.campi_ambigui : []);
  const mismatch = payroll ? balance(data, ambiguous) : null;
  const verification = payroll ? data.verifica as PayrollVerification | undefined : undefined;
  const warnings = verification?.checks?.filter((item) => item.level === "warning") ?? [];
  for (const field of fields) {
    const value = fieldValue(data, field.key);
    if (ambiguous.has(field.key) && (!issues[field.key] || issues[field.key] === "Dato mancante"))
      issues[field.key] = "Lettura incerta. Ricopia il valore dal documento originale.";
    if (payroll && warnings.some((check) => check.id === "valori-negativi") &&
        typeof value === "number" && value < 0 && !issues[field.key])
      issues[field.key] = "L’importo è negativo. Controlla il segno e cerca eventuali storni o conguagli.";
  }
  const otherWarnings = warnings.filter((item) => {
    if (item.id === "importi-discordanti" && fields.some((f) => ambiguous.has(f.key))) return false;
    if (item.id === "quadratura-netto" && mismatch) return false;
    if (item.id === "valori-negativi" && fields.some((f) => {
      const value = fieldValue(data, f.key);
      return typeof value === "number" && value < 0 && issues[f.key];
    })) return false;
    const key = item.id === "contributi" ? "contributi_inps" : item.id === "irpef" ? "irpef" : null;
    if (key && !issues[key]) {
      issues[key] = item.summary;
      return false;
    }
    return true;
  });
  if (ambiguous.has(primary)) issues[primary] = payroll
    ? "Le letture del netto discordano. Cerca il netto del mese sul cedolino."
    : "Le letture discordano. Cerca il totale da pagare sulla fattura.";

  const missing: Field[] = [];
  const groups = new Map<string, Field[]>();
  for (const field of fields) {
    const issue = issues[field.key];
    if (!issue) continue;
    if (issue === "Dato mancante" && field.key !== primary) {
      missing.push(field);
      continue;
    }
    const reason = issue === "Dato mancante" ? (payroll
      ? "Cerca il netto del mese sul cedolino. Senza questo importo non puoi confrontare i periodi."
      : "Cerca il totale da pagare in prima pagina. Senza questo importo non puoi confrontare i periodi.") : issue;
    const group = groups.get(reason) ?? [];
    group.push(field);
    groups.set(reason, group);
  }
  const amount = fieldValue(data, primary);
  const uncertain = !!issues[primary] || (payroll && (
    ambiguous.has("competenze_totali") || ambiguous.has("trattenute_totali") ||
    warnings.some((check) => check.id === "quadratura-netto") ||
    (typeof amount === "number" && amount < 0)
  ));
  const priority = [...groups.values()].flat();
  const ordered = [...priority, ...missing, ...fields.filter((f) => !issues[f.key])];
  return { fields, ordered, issues, primary, uncertain, ambiguous, mismatch, missing, groups, otherWarnings };
}

export type ReportReview = ReturnType<typeof reportReview>;
