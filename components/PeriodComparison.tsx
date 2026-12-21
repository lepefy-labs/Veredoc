"use client";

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
  overlap: "I periodi si sovrappongono o ci sono più documenti per lo stesso intervallo. Controlla date e profili in Documenti.",
  unavailable: "Lo storico non è disponibile. Puoi comunque leggere questa analisi.",
};

function Rows({ rows }: { rows: Row[] }) {
  return (
    <dl className="divide-y divide-line">
      {rows.map((item, index) => (
        <div key={index} className="grid grid-cols-[1fr_auto] items-center gap-x-3 py-3 tabular-nums">
          <dt className="min-w-0 font-semibold">{item.label}</dt>
          <dd className="col-start-2 row-start-1 max-w-32 text-right font-semibold text-brand-dark">
            <span className="sr-only">Differenza </span>{item.change}
          </dd>
          <dd className="col-span-2 flex flex-wrap items-baseline gap-x-2">
            <span><span className="sr-only">Prima </span>{item.before}</span>
            <span aria-hidden="true">→</span>
            <span><span className="sr-only">Ora </span>{item.current}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

export default function PeriodComparison({ periodHistory: comparison, profileId, payroll, demo = false }: HistoryProps & { payroll: boolean; demo?: boolean }) {
  const [selected, setSelected] = useState(0);
  if (!comparison) return null;
  const { changes, reason, skipped, newer } = comparison;
  const active = changes[selected] ?? changes[0];
  const rule = payroll ? "stesso profilo e stesso datore di lavoro" : "stesso profilo, tipo di servizio e fornitore";
  const linkStyle = "inline-flex min-h-11 items-center font-semibold text-brand underline underline-offset-2";
  return (
    <section aria-label="Confronto tra periodi" className="space-y-3 border-b border-line p-5 text-sm leading-6 wrap-anywhere text-ink sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-bold">{active ? "Cosa è cambiato" : "Confronto automatico"}</h3>
        {changes.length > 1 && <label className="grid w-full gap-1 sm:w-auto">
          <span className="font-medium">Confronta con</span>
          <select className="min-h-11 w-full min-w-0 max-w-full rounded-lg border border-line bg-white px-2 font-semibold text-brand-dark"
            value={selected} onChange={(event) => setSelected(Number(event.target.value))}>
            {changes.map((change, i) => <option key={change.id} value={i}>{change.period}</option>)}
          </select>
        </label>}
      </div>
      {active ? <div key={active.id} className="space-y-3">
        <div className="rounded-xl bg-brand-soft p-4" role="status" aria-atomic="true">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="text-xl font-bold tracking-tight text-brand-dark">{active.headline}</p>
            {active.percent && <span className="rounded-md bg-white px-2 font-semibold tabular-nums">{active.percent}</span>}
          </div>
          {([active.period, active.currentPeriod]).map((label, index) => (
            <div key={index} className="mt-3">
              <div className="flex flex-wrap justify-between gap-x-3">
                <span>{label}</span>
                <span className="font-semibold tabular-nums">{index === 0 ? active.previous : active.current}</span>
              </div>
              {active.bars && <div aria-hidden="true" className="mt-1 h-2 rounded-full bg-white">
                <div className={index === 0 ? "h-full rounded-full bg-slate-500" : "h-full rounded-full bg-brand"}
                  style={{ width: active.bars[index] + "%" }} />
              </div>}
            </div>
          ))}
          <p className="mt-4 border-t border-brand/20 pt-3 font-semibold">{active.explanation}</p>
        </div>
        {active.notes.map((note) => <p key={note}>{note}</p>)}
        {(active.rows.length > 0 || active.details.length > 0) && (
          <details className="rounded-xl border border-line px-4">
            <summary className="cursor-pointer py-3 font-semibold text-brand">Confronta le singole voci</summary>
            <p className="mb-1">Da {active.period} a {active.currentPeriod}. Le variazioni riguardano ogni singola voce. Alcune sono già comprese nei totali.</p>
            {active.rows.length > 0 && <Rows rows={active.rows} />}
            {active.details.length > 0 && <>
              <h4 className="border-t border-line pt-3 font-bold">Voci lette nei documenti</h4>
              <Rows rows={active.details} />
            </>}
          </details>
        )}
        {!demo && <>
          <p><strong>{payroll ? "Chiedi all’ufficio paghe" : "Chiedi al fornitore"}</strong> · {active.question}</p>
          <p className="text-sm">Criteri usati · {rule}. Controlla che i documenti riguardino {payroll ? "la stessa persona" : "la stessa utenza"}.</p>
          {skipped && <p>Ho escluso intervalli sovrapposti o duplicati.</p>}
          <Link className={linkStyle} href={"/analyze?id=" + encodeURIComponent(active.id)}>Apri il documento di {active.period}</Link>
        </>}
      </div> : <>
        <p>{messages[reason ?? "none"]}</p>
        <p>Servono due periodi distinti con {rule}. L’ordine di caricamento non conta.</p>
        <div className="flex flex-wrap gap-x-5">
          {reason === "none" && profileId && <Link className={linkStyle} href={"/analyze?profile=" + encodeURIComponent(profileId)}>
            {payroll ? "Aggiungi il cedolino precedente" : "Aggiungi la bolletta precedente"}
          </Link>}
          {reason === "unavailable" && <button className={linkStyle} onClick={() => window.location.reload()}>Ricarica il confronto</button>}
          <Link className={linkStyle} href="/dashboard/documenti">Controlla Documenti</Link>
        </div>
      </>}
      {!demo && newer && <Link className={linkStyle} href={"/analyze?id=" + encodeURIComponent(newer.id)}>Vai al periodo più recente · {newer.period} →</Link>}
    </section>
  );
}
