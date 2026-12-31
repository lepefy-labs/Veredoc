import type { BollettaAnalysis } from "../../types/bolletta.ts";
import { billComparison } from "../parsers/bill-summary.ts";

type Rate = { name: string; price: number; fee: number };
const valid = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0;
const cost = (rate: Rate, units: number) => Math.round((rate.price * units + rate.fee) * 100);

// Only compare recurring supply charges, using identical quantities for every plan.
export function scenario(current: Rate, options: Rate[], units: number) {
  if (
    !valid(units) ||
    !options.length ||
    ![current, ...options].every((r) => valid(r.price) && valid(r.fee) && Number.isSafeInteger(cost(r, units)))
  )
    return null;
  const best = options.reduce((a, b) => (cost(a, units) <= cost(b, units) ? a : b));
  const monthly = cost(current, units) - cost(best, units);
  return {
    current,
    best,
    units,
    count: options.length,
    before: cost(current, units) / 100,
    after: cost(best, units) / 100,
    monthly: monthly / 100,
    annual: (monthly * 12) / 100,
  };
}

export function savingsView(data: BollettaAnalysis, now: Date, issues: Record<string, string>) {
  const view = billComparison(data, now);
  const m = data.confronto_mercato;
  const unit = data.tipo === "gas" ? "Smc" : "kWh";
  const price = data.materia_energia?.quota_variabile_prezzo_kwh;
  const fee = data.materia_energia?.quota_fissa_mensile_eur;
  const keys = [
    "importo_totale",
    "periodo",
    "periodo_giorni",
    "consumi.valore",
    "materia_energia.quota_variabile_prezzo_kwh",
    "materia_energia.quota_fissa_eur",
    "materia_energia.quota_fissa_mensile_eur",
  ];
  const reason = view.blocked
    ? "Verifica prezzo e quota fissa della sola vendita di gas, esclusi rete e oneri."
    : keys.some((k) => issues[k] || data.campi_ambigui?.includes(k)) ||
        !valid(price) ||
        !valid(fee) ||
        !valid(data.importo_totale) ||
        !valid(data.consumi?.valore) ||
        data.consumi?.unita?.toLowerCase() !== unit.toLowerCase() ||
        !data.periodo_giorni ||
        data.periodo_giorni < 0
      ? "Controlla importo, giorni, consumi, prezzo unitario e quota fissa sul documento."
      : !view.available
        ? "Mancano offerte confrontabili. Prova ad aggiornare i dati di mercato."
        : view.outdated
          ? "Offerte scadute o prezzi da aggiornare."
          : null;
  let result = null;
  let alternatives = null;
  if (
    !reason &&
    view.reliable &&
    m &&
    valid(m.kwh_mese_stimati) &&
    valid(price) &&
    valid(fee) &&
    price === m.prezzo_kwh_attuale &&
    fee === m.quota_fissa_mensile_attuale &&
    m.kwh_mese_stimati === data.consumi?.mensile_stimato &&
    data.periodo_giorni &&
    Math.abs(m.kwh_mese_stimati - (data.consumi.valore * 30) / data.periodo_giorni) <= 0.005001 &&
    view.freshness.snapshotAt &&
    view.freshness.snapshotAt <= now &&
    m.offerte.every((o) => !o.offerta_fine || Number.isFinite(Date.parse(o.offerta_fine))) &&
    m.offerte.every((o) => o.stima_completa && valid(o.quota_fissa_mensile))
  ) {
    const options = m.offerte.map((o) => ({
      name: o.provider + " · " + o.plan_name,
      price: o.prezzo_kwh,
      fee: o.quota_fissa_mensile!,
    }));
    const estimate = scenario({ name: "Oggi", price, fee }, options, m.kwh_mese_stimati);
    if (
      estimate &&
      estimate.before === m.costo_materia_mensile_attuale &&
      m.offerte.every(
        (o, i) =>
          cost(options[i], estimate.units) / 100 === o.costo_mensile_stimato &&
          o.risparmio_mensile != null &&
          Math.abs(estimate.before - o.costo_mensile_stimato - o.risparmio_mensile) < 0.011,
      )
    ) {
      result = estimate;
      if (estimate.units >= 1)
        alternatives = [0.8, 1.2].map((factor) =>
          scenario(estimate.current, options, Math.round(estimate.units * factor * 100) / 100),
        );
    }
  }
  return {
    ...view,
    unit,
    result,
    alternatives,
    reliable: !!result,
    reason:
      reason ?? (result ? null : "Condizioni o costi incompleti. Verifica le quote fisse e aggiorna le offerte."),
  };
}
