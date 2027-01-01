import { parsePeriod } from "./period.ts";
import { conflictingDays } from "../ai/review.ts";
import { gasNeedsReview } from "../ai/bill-evidence.ts";
import type { BollettaAnalysis } from "../../types/bolletta.ts";

export type Reading = { units: number; price: number; fee: number; charged: number; days: number };
export type RecordValue = {
  stamp: string;
  baseline: string;
  reference: string;
  confirmed: string;
  refund: number;
};
export type Bill = {
  id: string;
  profileId: string;
  profile: string;
  service: "luce" | "gas";
  supplier: string;
  period: ReturnType<typeof parsePeriod>;
  reading: Reading | null;
  stamp: string;
  revision: string;
  saved: RecordValue | null;
};
export function validCents(n: unknown): n is number {
  return typeof n === "number" && Number.isSafeInteger(n) && n >= 0 && n <= 100000000;
}
export function refundCents(input: string) {
  if (!/^\d{1,7}([.,]\d{1,2})?$/.test(input.trim())) return null;
  const n = Math.round(Number(input.trim().replace(",", ".")) * 100);
  return n > 0 && validCents(n) ? n : null;
}
function productCents(price: number, units: number) {
  const value = price * units * 100;
  return Math.round(value + Math.abs(value) * Number.EPSILON * 2);
}
function money(n: unknown): n is number {
  return (
    typeof n === "number" && validCents(Math.round(n * 100)) && Math.abs(n * 100 - Math.round(n * 100)) < 0.00001
  );
}
export function reading(data: BollettaAnalysis, service: Bill["service"]): Reading | null {
  const m = data.materia_energia,
    days = data.periodo_giorni,
    units = data.consumi?.valore;
  const price = m?.quota_variabile_prezzo_kwh,
    fee = m?.quota_fissa_eur,
    variable = m?.quota_variabile_eur;
  if (
    data.tipo !== service ||
    !parsePeriod(data.periodo) ||
    !days ||
    conflictingDays(data.periodo, days) ||
    !money(data.importo_totale) ||
    gasNeedsReview(data) ||
    data.righe_incomplete ||
    (data.campi_ambigui != null &&
      (!Array.isArray(data.campi_ambigui) || data.campi_ambigui.some((k) => k !== "scadenza"))) ||
    typeof data.consumi?.unita !== "string" ||
    data.consumi?.unita?.toLowerCase() !== (service === "gas" ? "smc" : "kwh") ||
    units == null ||
    !Number.isFinite(units) ||
    units < 0 ||
    price == null ||
    !Number.isFinite(price) ||
    price < 0 ||
    !money(fee) ||
    !money(variable) ||
    productCents(price, units) !== Math.round(variable * 100)
  )
    return null;
  const charged = Math.round(variable * 100) + Math.round(fee * 100);
  if (
    !validCents(charged) ||
    (m.totale_eur != null && (!money(m.totale_eur) || charged !== Math.round(m.totale_eur * 100)))
  )
    return null;
  return { units, price, fee: Math.round(fee * 100), charged, days };
}

function months(period: NonNullable<Bill["period"]>) {
  const start = new Date(period.start),
    after = new Date(period.end + 86400000);
  return start.getUTCDate() === 1 && after.getUTCDate() === 1
    ? (after.getUTCFullYear() - start.getUTCFullYear()) * 12 + after.getUTCMonth() - start.getUTCMonth()
    : 0;
}

// A calendar-month charge can be compared across unequal month lengths.
// Otherwise require equal duration. Never annualize or use the offer database.
export function benefit(base: Bill, current: Bill) {
  if (
    !base.period ||
    !current.period ||
    base.period.end >= current.period.start ||
    base.profileId !== current.profileId ||
    base.service !== current.service ||
    base.id === current.id ||
    !base.reading ||
    !current.reading
  )
    return null;
  const a = base.reading,
    b = current.reading;
  const from = months(base.period),
    to = months(current.period);
  if (a.fee && !(from && to) && a.days !== b.days) return null;
  const fixed = from && to ? Math.round((a.fee * to) / from) : a.fee;
  const previous = productCents(a.price, b.units) + fixed;
  if (!validCents(previous)) return null;
  return { previous, actual: b.charged, delta: previous - b.charged, fixed };
}

export function overlaps(a: Bill, b: Bill) {
  return (
    a.service === b.service &&
    a.profileId === b.profileId &&
    a.period &&
    b.period &&
    a.period.start <= b.period.end &&
    b.period.start <= a.period.end
  );
}

export function history(bills: Bill[], today: string, year = "") {
  const byId = new Map(bills.map((b) => [b.id, b]));
  const entries = bills
    .flatMap((bill) => {
      const saved = bill.saved;
      if (!saved) return [];
      const base = byId.get(saved.baseline);
      const match = base && base.stamp === saved.reference ? benefit(base, bill) : null;
      const refund = validCents(saved.refund) && saved.refund > 0 && !saved.baseline ? saved.refund : 0;
      const valid =
        !!bill.period &&
        bill.period.end <= Date.parse(today) &&
        saved.stamp === bill.stamp &&
        (refund > 0 || (!!match && saved.refund === 0));
      return [{ bill, base, match, refund, valid, conflict: false }];
    })
    .sort((a, b) => (a.bill.period?.start ?? 0) - (b.bill.period?.start ?? 0));
  // Exclude both sides of any overlap, including concurrent confirmations.
  const last = new Map<string, (typeof entries)[number]>();
  for (const entry of entries) {
    if (!entry.valid) continue;
    const key = entry.bill.profileId + "|" + entry.bill.service;
    const prev = last.get(key);
    if (prev && overlaps(prev.bill, entry.bill)) prev.conflict = entry.conflict = true;
    if (!prev || prev.bill.period!.end < entry.bill.period!.end) last.set(key, entry);
  }
  const visible = entries.filter(
    (e) => !year || (e.bill.period && String(new Date(e.bill.period.end).getUTCFullYear()) === year),
  );
  const counted = visible.filter((e) => e.valid && !e.conflict);
  const comparisons = counted.filter((e) => e.match);
  const months = new Map<string, number>();
  for (const entry of comparisons) {
    const month = new Date(entry.bill.period!.end).toISOString().slice(0, 7);
    months.set(month, (months.get(month) ?? 0) + entry.match!.delta);
  }
  let balance = 0;
  const trend = Array.from(months.keys())
    .sort()
    .map((month) => {
      const change = months.get(month)!;
      balance += change;
      return { month, change, balance };
    });
  return {
    entries: visible,
    count: comparisons.length,
    trend,
    net: balance,
    refunds: counted.reduce((s, e) => s + e.refund, 0),
    suspended: visible.length - counted.length,
  };
}
