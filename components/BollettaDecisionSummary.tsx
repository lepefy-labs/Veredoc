import PeriodComparison, { type HistoryProps } from "./PeriodComparison";
import type { BollettaAnalysis } from "@/types/bolletta";
import type { billComparison } from "@/lib/parsers/bill-summary";
import { RISPARMIO_MINIMO_BANNER_EURO } from "@/lib/config/constants";

function eur(value: number) {
  return value.toLocaleString("it-IT", { style: "currency", currency: "EUR", useGrouping: "always" });
}

export default function BollettaDecisionSummary({ data, comparison: marketView, ...history }: HistoryProps & {
  data: BollettaAnalysis;
  comparison: ReturnType<typeof billComparison>;
}) {
  const { energy, reliable, available, outdated } = marketView;
  const market = data.confronto_mercato;
  const deadline = data.scadenza_verificata || data.correzioni?.includes("scadenza") ? data.scadenza : null;
  const month = market?.miglior_risparmio_mensile;
  const year = market?.miglior_risparmio_annuo;
  const pct = market?.percentuale_sopra_media;
  const estimate = reliable && month != null && month > 0 && year != null && year >= RISPARMIO_MINIMO_BANNER_EURO;
  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-white">
      <div className="bg-brand-dark p-5 text-white sm:p-6">
        <h2 className="font-semibold">Totale bolletta · {data.periodo || "Periodo da verificare"}</h2>
        <p className="mt-2 text-4xl font-bold tabular-nums">{data.importo_totale != null ? eur(data.importo_totale) : "Da verificare"}</p>
        <p className="mt-3 text-sm">Scadenza {deadline || "da verificare sul documento"}
          {data.consumi && <> · {data.consumi.valore} {data.consumi.unita}</>}
        </p>
      </div>
      <PeriodComparison {...history} payroll={false} />
      <div className="space-y-3 p-5 text-sm leading-6 text-ink sm:p-6">
        {!history.periodHistory?.changes.length && <>
        <h3 className="text-lg font-semibold">Se il totale è aumentato</h3>
        <p>{energy
          ? "Confronta i giorni fatturati e i consumi con la bolletta precedente. Controlla se le letture sono stimate e cerca eventuali ricalcoli."
          : "Confronta il canone con il mese precedente. Cerca rate, servizi extra o sconti in scadenza."}</p>
        <p><strong>Chiedi al fornitore</strong> · {energy ? "«Quali letture avete usato? Ci sono rettifiche di periodi precedenti?»" : "«Quali addebiti sono ricorrenti e quali sono una tantum?»"}</p>
        </>}
        <p>Verifica i valori letti automaticamente sul documento originale.</p>
        {energy && <div className="rounded-xl bg-brand-soft px-4 pt-3">
          <h3 className="font-semibold">Confronto sulla materia energia</h3>
          <p>{marketView.blocked ? "Prima di stimare il risparmio, verifica il prezzo in €/Smc e la quota fissa della sola vendita. Escludi rete e oneri."
            : !available ? "Mancano dati confrontabili. Puoi comunque verificare le singole voci."
            : outdated ? "Le offerte sono scadute o la data dei prezzi va verificata. Aggiorna il confronto prima di decidere."
            : !reliable ? "Stima parziale. Mancano dati su costi, consumi o quote fisse per valutare il risparmio."
            : estimate ? `Risparmio stimato di ${eur(month)} al mese, circa ${eur(year)} in un anno a condizioni e consumi invariati. Verifica le condizioni dell’offerta.`
            : pct ? `Costo mensile stimato del ${Math.abs(pct)}% ${pct > 0 ? "sopra" : "sotto"} la media delle offerte considerate.`
            : "Costo mensile stimato in linea con la media delle offerte considerate."}</p>
          <a className="inline-flex min-h-11 items-center font-semibold text-brand underline" href={marketView.blocked ? "#controllo-dati" : "#confronto-mercato"}>{marketView.blocked ? "Verifica le voci di vendita" : reliable ? "Vedi le offerte considerate" : "Controlla i dati del confronto"}</a>
        </div>}
      </div>
    </section>
  );
}
