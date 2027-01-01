"use client";

import { euros } from "@/lib/ai/report-review";
import Link from "next/link";
import { useState } from "react";
import { useRomeDay } from "./pratiche/ChecklistDates";
import { prioritize, type Category, type Goal } from "@/lib/dashboard/goals";

const labels = {
  all: "Priorità",
  practices: "Pratiche",
  documents: "Documenti",
  checks: "Verifiche",
  dates: "Scadenze",
  savings: "Risparmio",
};
type Filter = keyof typeof labels;
const emptyMessages: Record<Filter, string> = {
  all: "Nessuna attività urgente. Puoi riprendere i tuoi documenti o iniziare un nuovo percorso.",
  practices: "Qui ritroverai il prossimo passo delle tue guide salvate e delle pratiche aperte.",
  checks: "Non risultano dati da verificare o domande lasciate aperte.",
  documents: "Analizza una bolletta o una busta paga per ritrovare qui i risultati.",
  dates: "Nessuna data attiva o proposta da confermare. Puoi aggiungere un promemoria nello scadenzario.",
  savings:
    "Per confrontare le offerte serve una bolletta di luce o gas con un periodo riconoscibile e senza duplicati.",
};
const more: Record<Category, [string, string]> = {
  practices: ["Tutte le attività", "/pratiche/mie"],
  documents: ["Archivio completo", "/dashboard/documenti"],
  checks: ["Rivedi le analisi", "#controlli"],
  dates: ["Apri lo scadenzario", "#scadenzario"],
  savings: ["Prova il simulatore", "/analisi?tipo=bolletta#risparmio"],
};

function Card({ goal, featured }: { goal: Goal; featured: boolean }) {
  const alert = goal.priority <= 3 || goal.category === "checks";
  const style =
    "mt-auto inline-flex min-h-11 items-center justify-between gap-3 rounded-xl font-semibold " +
    (featured
      ? "w-full bg-brand px-4 py-2 text-white hover:bg-brand-dark sm:w-auto"
      : "text-brand hover:underline");
  const content = (
    <>
      {goal.action}
      <span aria-hidden="true">→</span>
    </>
  );
  const name = goal.action + " · " + goal.title;
  return (
    <div
      className={
        "flex min-w-0 flex-col items-start gap-2 rounded-2xl border p-4 text-sm leading-6 wrap-anywhere sm:p-5 " +
        (featured ? "vd-hero border-brand/20" : "border-line bg-white")
      }
    >
      <span
        className={
          "rounded-lg px-2 py-1 text-xs font-bold leading-5 " +
          (alert
            ? "bg-amber-100 text-amber-950"
            : goal.category === "savings"
              ? "bg-mint text-pine"
              : "bg-brand-soft text-brand-dark")
        }
      >
        {goal.label}
      </span>
      <h3 className={(featured ? "text-xl sm:text-2xl" : "text-lg") + " font-bold leading-tight tracking-tight"}>
        {goal.title}
      </h3>
      {goal.timing && (
        <a
          href={goal.timing.href}
          className="inline-flex min-h-11 items-center font-semibold text-brand underline underline-offset-4"
        >
          {goal.timing.label}
        </a>
      )}
      {goal.missing && <p className="font-semibold">{goal.missing}</p>}
      <p>{goal.detail}</p>
      {goal.progress && (
        <div className="w-full font-semibold">
          {goal.progress[0]} di {goal.progress[1]} voci pronte
          <progress
            aria-label="Avanzamento lista"
            className="mt-1 block h-2 w-full accent-brand"
            value={goal.progress[0]}
            max={goal.progress[1]}
          />
        </div>
      )}
      {goal.href.startsWith("#") ? (
        <a href={goal.href} className={style} aria-label={name}>
          {content}
        </a>
      ) : (
        <Link href={goal.href} prefetch={false} aria-label={name} className={style}>
          {content}
        </Link>
      )}
    </div>
  );
}

export default function GoalBoard({
  goals,
  initialDay,
  tracking,
  guides,
  query = "",
}: {
  query?: string;
  tracking: { count: number; net: number; refunds: number; suspended: number };
  goals: Goal[];
  initialDay: string;
  guides: boolean;
}) {
  const today = useRomeDay(initialDay);
  const [filter, setFilter] = useState<Filter>("all");
  const [limit, setLimit] = useState(3);
  const rows = prioritize(goals, today, filter === "all" ? undefined : filter);
  const selected = filter === "all" ? rows.filter((g) => g.priority < 70) : rows;
  const checks = goals.filter((g) => g.category === "checks").length;
  const destination = filter !== "all" && filter !== "checks" ? more[filter] : null;
  return (
    <section aria-label="I miei obiettivi" className="space-y-3 text-ink">
      <div
        role="group"
        aria-label="Filtra gli obiettivi"
        className="grid grid-cols-3 gap-1 rounded-2xl border border-line bg-white p-1 text-[13px] font-semibold sm:flex sm:text-sm"
      >
        {(Object.keys(labels) as Filter[])
          .filter((k) => guides || k !== "practices")
          .map((k) => (
            <button
              type="button"
              key={k}
              aria-pressed={filter === k}
              aria-controls="obiettivi"
              onClick={() => {
                setFilter(k);
                setLimit(3);
              }}
              className="min-h-11 min-w-0 grow rounded-xl px-1 hover:bg-brand-soft aria-pressed:bg-ink aria-pressed:text-white"
            >
              {labels[k]}
              {k === "checks" && checks > 0 && (
                <span className="ml-1 inline-block rounded-md bg-amber-100 px-1 text-xs text-amber-950">
                  {checks}
                </span>
              )}
            </button>
          ))}
      </div>
      <div id="obiettivi" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <h2 className="text-lg font-bold" aria-live="polite">
            {filter === "all" ? "Da dove partire" : labels[filter]}
            {selected.length > 0 && (
              <span className="ml-2 text-sm font-medium text-muted">({selected.length})</span>
            )}
          </h2>
          {destination && (
            <Link
              prefetch={false}
              className="inline-flex min-h-11 items-center text-sm font-semibold text-brand underline"
              href={destination[1] + (filter === "practices" || filter === "documents" ? query : "")}
            >
              {destination[0]}
            </Link>
          )}
        </div>
        {(filter === "savings" || (filter === "all" && tracking.suspended > 0)) && (
          <Link
            prefetch={false}
            href={"/dashboard/risparmi" + query}
            className="block rounded-2xl border border-teal-200 bg-mint p-4 text-sm leading-6 text-pine"
          >
            <span className="block text-lg font-bold">I miei risparmi →</span>
            {tracking.count > 0 ? (
              <span className="block">
                Vendita ·{" "}
                {tracking.net === 0
                  ? "Costo invariato"
                  : euros(Math.abs(tracking.net) / 100) + (tracking.net > 0 ? " in meno" : " in più")}{" "}
                su {tracking.count} {tracking.count === 1 ? "periodo" : "periodi"}
              </span>
            ) : (
              <span className="block">Confronta le bollette con il vecchio piano.</span>
            )}
            {tracking.refunds > 0 && (
              <span className="block">Rimborsi dichiarati · {euros(tracking.refunds / 100)}</span>
            )}
            {tracking.suspended > 0 && (
              <span className="block font-semibold">Da ricontrollare · {tracking.suspended}</span>
            )}
          </Link>
        )}
        {filter === "savings" && selected.length > 0 && (
          <p className="text-sm leading-6">
            Ultimo periodo riconosciuto per profilo, separando luce e gas. Le stime dipendono dalle offerte
            disponibili e non sono risparmi già ottenuti.
          </p>
        )}
        {selected.length ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {selected.slice(0, limit).map((g, i) => (
              <div className={i === 0 ? "min-w-0 sm:col-span-2" : "min-w-0 [&>div]:h-full"} key={g.key}>
                <Card goal={g} featured={i === 0} />
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-line bg-white p-4 leading-6">{emptyMessages[filter]}</p>
        )}
        {selected.length > limit && (
          <button
            type="button"
            onClick={() => setLimit(limit + 6)}
            className="min-h-11 w-full rounded-xl border border-line bg-white text-sm font-semibold text-brand"
          >
            Mostra altri risultati ({selected.length - limit})
          </button>
        )}
      </div>
    </section>
  );
}
