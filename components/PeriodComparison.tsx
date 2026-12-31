"use client";

import { Question } from "./ReportActions";
import Link from "next/link";
import { useState } from "react";
import type { Comparison, Row } from "@/lib/insights/compare";

export type HistoryProps = { periodHistory?: Comparison; profileId?: string };

const messages = {
  none: "Non ho trovato un periodo precedente confrontabile.",
  date: "Il periodo non è chiaro o si tratta di una mensilità speciale. Verifica le date sull’originale.",
  party: "Non riesco a identificare il fornitore o il datore di lavoro. Verifica il nome sul documento.",
  conflict: "Confronto sospeso. Verifica il netto, le competenze e le trattenute sul cedolino.",
  amount: "Manca un importo leggibile. Controlla il documento originale.",
  overlap:
    "I periodi si sovrappongono o ci sono più documenti per lo stesso intervallo. Controlla date e profili in Documenti.",
  unavailable: "Lo storico non è disponibile. Puoi comunque leggere questa analisi.",
};

function Rows({ rows }: { rows: Row[] }) {
  return (
    <dl className="divide-y divide-line">
      {rows.map((item, index) => (
        <div key={index} className="grid grid-cols-[1fr_auto] items-center gap-x-3 py-3 tabular-nums">
          <dt className="min-w-0 font-semibold">{item.label}</dt>
          <dd className="col-start-2 row-start-1 max-w-32 text-right font-semibold text-brand-dark">
            <span className="sr-only">Differenza </span>
            {item.change}
          </dd>
          <dd className="col-span-2 flex flex-wrap items-baseline gap-x-2">
            <span>
              <span className="sr-only">Prima </span>
              {item.before}
            </span>
            <span aria-hidden="true">→</span>
            <span>
              <span className="sr-only">Ora </span>
              {item.current}
            </span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

export default function PeriodComparison({
  periodHistory: comparison,
  profileId,
  payroll,
  demo = false,
  energy = true,
  warning,
  uncertain,
}: HistoryProps & { payroll: boolean; demo?: boolean; energy?: boolean; warning?: string; uncertain?: boolean }) {
  const [selected, setSelected] = useState(0);
  if (uncertain)
    return (
      <p className="m-4 rounded-xl bg-amber-50 p-4 text-amber-950">
        Prima di confrontare i periodi,{" "}
        <a className="font-bold underline" href="#controllo-dati">
          controlla gli importi incerti
        </a>
        .
      </p>
    );
  if (!comparison) return null;
  const { changes, reason, skipped, newer } = comparison;
  const active = changes[selected] ?? changes[0];
  const correction = !payroll && /ricalcol|rettific|conguagli/i.test(active?.impact?.label ?? "");
  const ask = payroll
    ? "Quali voci hanno inciso sul netto questo mese? Quali si ripeteranno sul prossimo cedolino?"
    : energy
      ? "Quali letture avete usato? Ci sono rettifiche di periodi precedenti?"
      : "Quali addebiti sono ricorrenti e quali sono una tantum?";
  const rule = payroll
    ? "stesso profilo e stesso datore di lavoro"
    : "stesso profilo, tipo di servizio e fornitore";
  const linkStyle = "inline-flex min-h-11 items-center font-semibold text-brand underline underline-offset-2";
  return (
    <section
      aria-label="Confronto tra periodi"
      className="space-y-3 border-b border-line p-4 text-sm leading-6 wrap-anywhere text-ink sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-bold">{active ? "Cosa è cambiato" : "Confronto automatico"}</h3>
        {changes.length > 1 && (
          <label className="grid w-full gap-1 sm:w-auto">
            <span className="font-medium">Confronta con</span>
            <select
              className="min-h-11 w-full min-w-0 max-w-full rounded-lg border border-line bg-white px-2 font-semibold text-brand-dark"
              value={selected}
              onChange={(event) => setSelected(Number(event.target.value))}
            >
              {changes.map((change, i) => (
                <option key={change.id} value={i}>
                  {change.period}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {active ? (
        <div key={active.id} className="space-y-3">
          <div
            className="rounded-2xl bg-linear-to-br from-brand-soft to-white p-4 ring-1 ring-line"
            role="status"
            aria-atomic="true"
          >
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <p className="text-2xl font-bold tracking-tight text-brand-dark">{active.headline}</p>
              {active.percent && (
                <span className="rounded-md bg-white px-2 font-semibold tabular-nums">{active.percent}</span>
              )}
            </div>
            <div className="my-3 border-l-4 border-brand pl-3">
              {active.impact && (
                <p className="font-bold">
                  {active.impact.label} · {active.impact.amount} sul {payroll ? "netto" : "totale"}
                </p>
              )}
              {!active.reconciled && (
                <p className="font-bold text-amber-900">
                  Causa da verificare · le voci non ricostruiscono entrambi i totali.
                </p>
              )}
              {active.impact?.only && demo ? (
                <p>
                  {payroll
                    ? "La trattenuta aggiuntiva spiega la riduzione del netto."
                    : "La rettifica spiega l’intero aumento."}
                </p>
              ) : (
                <p>
                  {active.impact?.only && !payroll
                    ? "Questa voce spiega la differenza nel totale."
                    : active.explanation}
                </p>
              )}
            </div>
            {[active.period, active.currentPeriod].map((label, index) => (
              <div key={index} className="mt-3">
                <div className="flex flex-wrap justify-between gap-x-3">
                  <span>{label}</span>
                  <span className="font-semibold tabular-nums">
                    {index === 0 ? active.previous : active.current}
                  </span>
                </div>
                {active.bars && (
                  <div aria-hidden="true" className="mt-1 h-2 rounded-full bg-white">
                    <div
                      className={index === 0 ? "h-full rounded-full bg-slate-500" : "h-full rounded-full bg-brand"}
                      style={{ width: active.bars[index] + "%" }}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
          <p className="font-semibold text-pine">
            {correction
              ? "Controlla il periodo e le letture della rettifica prima di cambiare offerta."
              : payroll
                ? "Cerca la voce nel cedolino e verifica se si ripeterà il mese prossimo."
                : active.dailyUp
                  ? "Il consumo giornaliero è salito. Controlla se le letture sono stimate e confronta l’uso nei due periodi."
                  : active.priceUp
                    ? "Il prezzo unitario è salito. Verifica la scadenza degli sconti e confronta anche la quota fissa."
                    : !energy
                      ? "Controlla canone, servizi extra e sconti in scadenza."
                      : "Confronta anche i giorni fatturati e le letture prima di decidere."}
          </p>
          {energy && !payroll && (
            <a className={linkStyle} href="#risparmio">
              Conviene cambiare offerta? ↓
            </a>
          )}
          <Question
            payroll={payroll}
            message={
              demo && selected === 0
                ? payroll
                  ? "A quale periodo si riferisce il conguaglio di 60 €? Sono previste altre trattenute?"
                  : "A quali letture si riferiscono i 12 € di ricalcolo? Potete mostrarmi il dettaglio?"
                : active.question
            }
          />
          {active.notes.map((note) => (
            <p key={note}>{note}</p>
          ))}
          {(active.rows.length > 0 || active.details.length > 0) && (
            <details className="rounded-xl border border-line px-4">
              <summary className="cursor-pointer py-3 font-semibold text-brand">Confronta le singole voci</summary>
              <p className="mb-1">
                Da {active.period} a {active.currentPeriod}. Le variazioni riguardano ogni singola voce. Alcune
                sono già comprese nei totali.
              </p>
              {active.rows.length > 0 && <Rows rows={active.rows} />}
              {active.details.length > 0 && (
                <>
                  <h4 className="border-t border-line pt-3 font-bold">Voci lette nei documenti</h4>
                  <Rows rows={active.details} />
                </>
              )}
            </details>
          )}
          {!demo && (
            <>
              <p className="text-sm">
                Criteri usati · {rule}. Controlla che i documenti riguardino{" "}
                {payroll ? "la stessa persona" : "la stessa utenza"}.
              </p>
              {skipped && <p>Ho escluso intervalli sovrapposti o duplicati.</p>}
              <Link className={linkStyle} href={"/analyze?id=" + encodeURIComponent(active.id)}>
                Apri il documento di {active.period}
              </Link>
            </>
          )}
        </div>
      ) : (
        <>
          <p>{messages[reason ?? "none"]}</p>
          <p>
            {payroll
              ? "Controlla lordo, trattenute, premi e assenze."
              : energy
                ? "Verifica giorni fatturati, consumi e letture stimate."
                : "Controlla canone e servizi extra."}
          </p>
          {energy && !payroll && (
            <a className={linkStyle} href="#risparmio">
              Conviene cambiare offerta? ↓
            </a>
          )}
          <Question
            payroll={payroll}
            message={warning ? "Potete aiutarmi a verificare questa voce? " + warning : ask}
          />
          <p>Servono due periodi distinti con {rule}. L’ordine di caricamento non conta.</p>
          <div className="flex flex-wrap gap-x-5">
            {reason === "none" && profileId && (
              <Link className={linkStyle} href={"/analyze?profile=" + encodeURIComponent(profileId)}>
                {payroll ? "Aggiungi il cedolino precedente" : "Aggiungi la bolletta precedente"}
              </Link>
            )}
            {reason === "unavailable" && (
              <button className={linkStyle} onClick={() => window.location.reload()}>
                Ricarica il confronto
              </button>
            )}
            <Link className={linkStyle} href="/dashboard/documenti">
              Controlla Documenti
            </Link>
          </div>
        </>
      )}
      {!demo && newer && (
        <Link className={linkStyle} href={"/analyze?id=" + encodeURIComponent(newer.id)}>
          Vai al periodo più recente · {newer.period} →
        </Link>
      )}
    </section>
  );
}
