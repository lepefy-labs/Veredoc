import { test } from "node:test";
import assert from "node:assert/strict";
import { benefit, history, reading, refundCents, type Bill } from "../lib/insights/realized.ts";
import { parsePeriod } from "../lib/insights/period.ts";
import { splitAgenda } from "../lib/insights/outcome.ts";
import type { BollettaAnalysis } from "../types/bolletta.ts";

const today = "2026-12-01";
function bill(id: string, period: string, cost: number): Bill {
  return {
    id,
    profileId: "casa",
    profile: "Casa",
    service: "luce",
    supplier: "Energia",
    period: parsePeriod(period),
    stamp: id,
    revision: "1",
    reading: { units: 100, fee: 800, price: (cost - 800) / 10000, charged: cost, days: 30 },
    saved: id === "old" ? null : { stamp: id, baseline: "old", reference: "old", confirmed: today, refund: 0 },
  };
}
const old = bill("old", "12/2025", 3800),
  jan = bill("jan", "01/2026", 2800),
  feb = bill("feb", "02/2026", 4200);
test("saldo include aumenti e non confonde quantità e tariffa", () => {
  const ledger = history([feb, old, jan], today);
  assert.equal(ledger.net, 600);
  assert.equal(ledger.count, 2);
  assert.deepEqual(ledger.trend, [
    { month: "2026-01", change: 1000, balance: 1000 },
    { month: "2026-02", change: -400, balance: 600 },
  ]);
  assert.equal(history([old, jan], today, "2025").count, 0);
  assert.equal(history([old, jan], today, "2026").net, 1000);
  assert.equal(
    benefit(old, { ...jan, reading: { ...jan.reading!, price: 0.3, units: 50, charged: 2300 } })?.delta,
    0,
  );
  assert.equal(benefit(old, { ...jan, period: parsePeriod("01/2026-02/2026") })?.fixed, 1600);
});
test("date, utenze e conferme non confrontabili restano fuori", () => {
  for (const bad of [
    { profileId: "altro" },
    { service: "gas" as const },
    { period: old.period },
    { reading: null },
  ])
    assert.equal(benefit(old, { ...jan, ...bad }), null);
  assert.equal(history([old, { ...jan, stamp: "edited" }], today).count, 0);
  assert.equal(history([jan], today).suspended, 1);
  assert.equal(history([old, jan], "2026-01-20").count, 0);
  const collision = bill("copy", "01/2026", 2800);
  const result = history([old, jan, collision, feb], today);
  assert.equal(result.suspended, 2);
  assert.equal(result.net, -400);
});
test("rimborsi dichiarati separati e metadati esclusi dalle date", () => {
  const saved = { stamp: "feb", reference: "", baseline: "", confirmed: today, refund: 1923 };
  const ledger = history([old, jan, { ...feb, saved }], today);
  assert.equal(ledger.net, 1000);
  assert.equal(ledger.refunds, 1923);
  assert.equal(refundCents("19,23"), 1923);
  for (const input of ["-1", "1.234", "0", "2e4", ""]) assert.equal(refundCents(input), null);
  assert.deepEqual(splitAgenda({ tracking: saved, outcome: "clear", due: "2026-06-01" }), {
    tracking: saved,
    outcome: "clear",
    dates: { due: "2026-06-01" },
  });
});
test("le quote stampate devono quadrare, gas confermato e periodo coerente", () => {
  const gas = {
    tipo: "gas",
    periodo: "04/2026",
    periodo_giorni: 30,
    consumi: { valore: 100, unita: "Smc" },
    importo_totale: 61,
    vendita_gas_verificata: true,
    materia_energia: {
      quota_fissa_eur: 8,
      quota_variabile_eur: 40,
      quota_variabile_prezzo_kwh: 0.4,
      totale_eur: 48,
    },
  };
  const read = (extra: object) => reading({ ...gas, ...extra } as unknown as BollettaAnalysis, "gas");
  assert.equal(read({})?.charged, 4800);
  for (const error of [
    { vendita_gas_verificata: false },
    { periodo_giorni: 29 },
    { campi_ambigui: ["importo_totale"] },
    { materia_energia: { ...gas.materia_energia, totale_eur: 42 } },
    { materia_energia: { ...gas.materia_energia, quota_variabile_eur: null } },
  ])
    assert.equal(read(error), null);
});
