import { feeKey, gasNeedsReview, priceKey } from "./bill-evidence.ts";
import { parsePeriod } from "../insights/period.ts";

type Values = Record<string, unknown>;
export type Field = { key: string; label: string; kind: "money" | "party" | "period" | "days" | "quantity" | "price" | "date" };

export function reviewFields(type: string): Field[] {
  if (type === "BUSTA_PAGA") return [
    { key: "stipendio_netto", label: "Netto in busta (€)", kind: "money" },
    { key: "stipendio_lordo", label: "Lordo (€)", kind: "money" },
    { key: "competenza", label: "Mese di competenza", kind: "period" },
    { key: "datore_lavoro", label: "Datore di lavoro", kind: "party" },
    { key: "competenze_totali", label: "Totale competenze (€)", kind: "money" },
    { key: "trattenute_totali", label: "Totale trattenute (€)", kind: "money" },
    { key: "contributi_inps", label: "Contributi INPS (€)", kind: "money" },
    { key: "irpef", label: "IRPEF (€)", kind: "money" },
  ];
  const fields: Field[] = [
    { key: "importo_totale", label: "Totale da pagare (€)", kind: "money" },
    { key: "periodo", label: "Periodo fatturato", kind: "period" },
    { key: "fornitore", label: "Fornitore", kind: "party" },
    { key: "scadenza", label: "Scadenza", kind: "date" },
    { key: "periodo_giorni", label: "Giorni fatturati", kind: "days" },
  ];
  if (type === "BOLLETTA_LUCE" || type === "BOLLETTA_GAS") {
    const unit = type === "BOLLETTA_LUCE" ? "kWh" : "Smc";
    fields.push(
      { key: "consumi.valore", label: "Consumo fatturato (" + unit + ")", kind: "quantity" },
      { key: "materia_energia.quota_variabile_prezzo_kwh", label: "Prezzo materia (€/" + unit + ")", kind: "price" },
      { key: "materia_energia.quota_fissa_eur", label: "Quota fissa materia del periodo (€)", kind: "money" },
    );
    if (type === "BOLLETTA_LUCE") fields.push({ key: "altro.canone_rai_eur", label: "Canone TV (€)", kind: "money" });
  }
  return fields;
}

export function fieldValue(data: Values, key: string) {
  const [parent, child] = key.split(".");
  return child ? (data[parent] as Values | null)?.[child] : data[parent];
}

export function parseInput(field: Field, input: string): string | number | null | undefined {
  const s = input.trim();
  if (!s) return field.kind === "party" || field.kind === "period" ? "" : null;
  if (s.length > 120 || Array.from(s).some((c) => c.charCodeAt(0) < 32)) return undefined;
  if (field.kind === "party") return validParty(s) ? s : undefined;
  if (field.kind === "period") return parsePeriod(s, field.key === "competenza") ? s : undefined;
  if (field.kind === "date") {
    const iso = s.replace(/^(\d\d)\/(\d\d)\/(\d{4})$/, "$3-$2-$1");
    return /^\d{4}-\d\d-\d\d$/.test(iso) && Number.isFinite(Date.parse(iso)) &&
      new Date(iso).toISOString().slice(0, 10) === iso ? iso : undefined;
  }
  if (field.kind === "days") return /^[1-9]\d{0,3}$/.test(s) ? Number(s) : undefined;
  // In Italian notation a standalone dot with three trailing digits is ambiguous.
  const digits = field.kind === "money" ? 2 : 8;
  const normalized = /^-?\d{1,3}(?:\.\d{3})+,\d+$/.test(s) ? s.replaceAll(".", "") : s;
  if (!/^-?\d+(?:[,.]\d+)?$/.test(normalized) || (normalized.split(/[,.]/)[1]?.length ?? 0) > digits ||
      /^-?\d+\.\d{3}$/.test(s)) return undefined;
  const value = Number(normalized.replace(",", "."));
  if (Math.abs(value) >= 1e10 || (field.kind !== "money" && value < 0)) return undefined;
  return value;
}

export function validParty(name: string) {
  return /[a-z0-9à-ü]/i.test(name) &&
    !/^(n[./ ]?a\.?|n[./ ]?d\.?|non (disponibile|indicato|leggibile|rilevato)|sconosciuto|omissis|oscurato|unknown|null)$/i.test(name.trim());
}

export function netCheck(net: number, gross: number, withheld: number) {
  const cents = (value: number) => Math.round(value * 100);
  const difference = (cents(net) - cents(gross) + cents(withheld)) / 100;
  const tolerance = Math.max(2, Math.abs(net) * 0.01);
  return { difference, tolerance, consistent: Math.abs(difference) <= tolerance };
}

export function inconsistentNet(data: Values) {
  if (Array.isArray(data.campi_ambigui) && data.campi_ambigui.some(
    (k) => k === "competenze_totali" || k === "trattenute_totali" || k === "stipendio_netto"
  )) return true;
  const { stipendio_netto: net, competenze_totali: gross, trattenute_totali: held } = data;
  return typeof net === "number" && typeof gross === "number" && typeof held === "number" &&
    !netCheck(net, gross, held).consistent;
}

export function conflictingDays(period: unknown, days: unknown) {
  if (days == null) return false;
  const range = parsePeriod(period);
  return typeof days !== "number" || !Number.isInteger(days) || days < 1 ||
    (!!range && days !== 1 + (range.end - range.start) / 86400000);
}

export function reviewIssues(type: string, data: Values) {
  const issues: Record<string, string> = {};
  for (const field of reviewFields(type)) {
    const value = fieldValue(data, field.key);
    if (value == null || value === "") {
      if (field.kind !== "date" && field.key !== "altro.canone_rai_eur" &&
          !(field.key === "materia_energia.quota_fissa_eur" && fieldValue(data, "materia_energia.quota_fissa_mensile_eur") != null))
        issues[field.key] = "Dato mancante";
    } else if (parseInput(field, typeof value === "number" ? String(value).replace(".", ",") : String(value)) === undefined) {
      issues[field.key] = "Formato da verificare";
    }
  }
  const doubtful = Array.isArray(data.campi_ambigui) ? data.campi_ambigui : [];
  for (const key of doubtful) {
    if (key === "materia_energia.quota_fissa_eur")
      issues[key] = "Verifica la quota fissa di vendita separatamente dal trasporto. Il confronto delle offerte è sospeso.";
    else if (key === "competenze_totali" || key === "trattenute_totali")
      issues[key] = "Le colonne riportano importi discordanti. Ricopia il totale dalla riga del mese.";
    else if (key === "stipendio_lordo")
      issues[key] = "Le letture del lordo sono diverse. Ricopia la retribuzione lorda del mese, escludendo imponibili e progressivi.";
    else if (key === "contributi_inps" || key === "irpef")
      issues[key] = "La voce e il riepilogo non coincidono. Verifica la trattenuta del mese.";
  }
  if (gasNeedsReview(data)) {
    const edits = Array.isArray(data.correzioni) ? data.correzioni : [];
    if (!edits.includes(priceKey) || fieldValue(data, priceKey) == null)
      issues[priceKey] = "Cerca il prezzo in €/Smc sulla riga di vendita sotto Quota consumi. Il prezzo complessivo include anche la rete.";
    if (!edits.includes(feeKey) || fieldValue(data, feeKey) == null)
      issues[feeKey] = "Sotto Quota fissa copia l’importo della sola vendita per l’intero periodo, escluso il trasporto. Il confronto è sospeso.";
  }
  if (doubtful.includes("scadenza") || (data.scadenza && !data.scadenza_verificata &&
      !(Array.isArray(data.correzioni) && data.correzioni.includes("scadenza"))))
    issues.scadenza = "Controlla la data di pagamento della fattura corrente. Se manca, lascia il campo vuoto.";
  if (type === "BUSTA_PAGA" && !doubtful.includes("competenze_totali") &&
      !doubtful.includes("trattenute_totali") && inconsistentNet(data))
    issues.stipendio_netto = "Il netto differisce dalle competenze meno le trattenute. Controlla anche eventuali conguagli.";
  if (conflictingDays(data.periodo, data.periodo_giorni))
    issues.periodo_giorni = "Controlla la durata e le date di inizio e fine.";
  if (data.consumi && (type === "BOLLETTA_LUCE" || type === "BOLLETTA_GAS") &&
      String(fieldValue(data, "consumi.unita")).toLowerCase() !== (type === "BOLLETTA_LUCE" ? "kwh" : "smc"))
    issues["consumi.valore"] = "Unità diversa da quella attesa. Ricopia il consumo nell’unità indicata.";
  return issues;
}

// Only the selected, typed scalar fields can change. No model or browser
// supplied object can replace derived checks or the original extraction.
export function correct(type: string, data: Values, changes: unknown): Values | null {
  if (!changes || typeof changes !== "object" || Array.isArray(changes) || !Object.keys(changes).length) return null;
  const fields = reviewFields(type);
  const next = structuredClone(data);
  const edited = new Set(Array.isArray(data.correzioni) ? data.correzioni as string[] : []);
  for (const [key, input] of Object.entries(changes)) {
    const field = fields.find((item) => item.key === key);
    if (!field || typeof input !== "string") return null;
    const value = parseInput(field, input);
    if (value === undefined) return null;
    if (key === "consumi.valore") {
      next.consumi = value == null ? null : { valore: value, unita: type === "BOLLETTA_LUCE" ? "kWh" : "Smc" };
    } else if (key.includes(".")) {
      const [parent, child] = key.split(".");
      next[parent] = { ...next[parent] as Values, [child]: value };
    } else next[key] = value;
    edited.add(key);
  }
  const durationChanged = "periodo_giorni" in changes || "periodo" in changes;
  const days = next.periodo_giorni;
  const monthly = (v: unknown) => typeof days === "number" && days > 0 && !conflictingDays(next.periodo, days) &&
    typeof v === "number" ? Math.round(v * 3000 / days) / 100 : null;
  if (next.consumi && (durationChanged || "consumi.valore" in changes)) {
    const usage = next.consumi as Values;
    usage.mensile_stimato = monthly(usage.valore);
  }
  if (next.materia_energia && (durationChanged || "materia_energia.quota_fissa_eur" in changes)) {
    const energy = next.materia_energia as Values;
    energy.quota_fissa_mensile_eur = monthly(energy.quota_fissa_eur);
  }
  if (Array.isArray(data.campi_ambigui)) {
    next.campi_ambigui = data.campi_ambigui.filter((k) =>
      !Object.hasOwn(changes, k) || (k !== "scadenza" && fieldValue(next, k) == null));
  }
  if (type === "BOLLETTA_GAS" && next.materia_energia &&
      (priceKey in changes || feeKey in changes || "consumi.valore" in changes)) {
    const energy = next.materia_energia as Values;
    energy.totale_eur = null;
    if (priceKey in changes || "consumi.valore" in changes) energy.quota_variabile_eur = null;
    energy.quota_fissa_mensile_eur = monthly(energy.quota_fissa_eur);
    if (next.consumi) {
      const usage = next.consumi as Values;
      usage.mensile_stimato = monthly(usage.valore);
    }
  }
  next.correzioni = [...edited];
  return next;
}
