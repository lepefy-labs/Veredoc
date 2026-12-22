import { gasNeedsReview } from "../ai/bill-evidence.ts";
import type { BollettaAnalysis } from "../../types/bolletta.ts";
import { getMarketFreshness } from "./market-offers.ts";

export function billComparison(data: BollettaAnalysis, now: Date) {
  const market = data.confronto_mercato;
  const offers = market?.offerte ?? [];
  const energy = data.tipo === "luce" || data.tipo === "gas";
  const freshness = getMarketFreshness(market?.offerte_aggiornate_al ?? data.ultimo_aggiornamento_mercato, offers, now);
  const outdated = freshness.stale || freshness.expiredCount > 0;
  const blocked = gasNeedsReview(data);
  const available = !blocked && !!market && energy && market.prezzo_kwh_attuale != null && offers.length > 0;
  const reliable = available && !outdated && market.stima_affidabile === true &&
    data.materia_energia?.quota_fissa_mensile_eur != null &&
    market.costo_materia_mensile_attuale != null && market.percentuale_sopra_media != null &&
    offers.slice(0, 10).every((offer) => offer.stima_completa);
  return { blocked, energy, freshness, outdated, available, reliable };
}
