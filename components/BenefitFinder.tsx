"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useChange } from "./OpportunityControls";
import {
  assess,
  benefits,
  blank,
  checked,
  isUtility,
  sources,
  suggestedBenefits,
  type Benefit,
  type Filters,
  type Validity,
} from "@/lib/opportunities/benefits";
import { labels, type Answer, type Results } from "@/lib/opportunities/engine";
import { calendarDate } from "@/lib/pratiche/checklist-schedule";
import type { FamilyProfile } from "@/lib/pratiche/checklist-state";

type Account = {
  userId: string;
  profileId: string;
  profiles: FamilyProfile[];
  revision: string | null;
  answers: Answer[];
  results: Results;
};
const select =
  "mt-1 min-h-12 w-full min-w-0 truncate rounded-xl border border-line bg-white px-2 text-base font-normal text-ink";
const link = "inline-flex min-h-11 items-center gap-1 font-semibold text-brand hover:underline";
const utilityBands = { low: "Fino a 9.796 €", middle: "Oltre 9.796 € e fino a 20.000 €", high: "Oltre 20.000 €" };
const captions = {
  review: "Da approfondire",
  possible: "Primo controllo positivo",
  outside: "Requisito da ricontrollare",
  stale: "Da aggiornare",
};
export default function BenefitFinder({
  today,
  validity,
  available,
  focus,
  guides,
  account,
}: {
  today: string;
  validity: Validity;
  available: Benefit[];
  focus: Benefit | null;
  guides: string[];
  account: Account | null;
}) {
  const router = useRouter();
  const [chosen, setChosen] = useState<Benefit[]>(() =>
    focus ? [focus] : suggestedBenefits(account?.answers ?? []).filter((id) => available.includes(id)),
  );
  const [filters, setFilters] = useState<Filters>(blank);
  const [fromProfile, setFromProfile] = useState(!focus && chosen.length > 0);
  const [saving, setSaving] = useState<Benefit | null>(null);
  const { save, busy, feedback } = useChange(account?.userId ?? "", account?.revision ?? null);
  const query = account ? "?profilo=" + encodeURIComponent(account.profileId) : "";
  const visible = chosen.length ? available.filter((key) => chosen.includes(key)) : available;
  function field<K extends keyof Filters>(
    key: K,
    title: string,
    options: Record<Exclude<Filters[K], "">, string>,
  ) {
    return (
      <label className="block min-w-0 text-sm font-semibold">
        {title}
        <select
          className={select}
          value={filters[key]}
          onChange={(event) => setFilters({ ...filters, [key]: event.target.value })}
        >
          <option value="">Non so o preferisco saltare</option>
          {Object.entries(options).map(([v, label]) => (
            <option key={v} value={v}>
              {String(label)}
            </option>
          ))}
        </select>
      </label>
    );
  }
  function question(id: Benefit) {
    if (id === "children")
      return field("age", "Età del figlio a carico", {
        minor: "Meno di 18 anni",
        adult: "Da 18 a 20 anni",
        older: "21 anni o più",
      });
    if (id === "nursery")
      return field("nido", "Età nell’anno delle rette", {
        young: "Compie meno di 3 anni",
        third: "Compie 3 anni",
        older: "Compie più di 3 anni",
      });
    if (id === "newborn")
      return field("minor", "ISEE specifico del minore, al netto dell’Assegno unico", {
        within: "Fino a 40.000 €",
        over: "Oltre 40.000 €",
      });
    const previous = id === "waste";
    const band = previous ? "previous" : "utilities";
    return (
      <>
        {field(
          band,
          previous ? "ISEE 2026 per lo sconto TARI 2027" : "ISEE 2027 per luce, gas e acqua",
          utilityBands,
        )}
        {filters[band] === "middle" &&
          field(
            previous ? "previousLarge" : "large",
            previous ? "Figli a carico nel nucleo ISEE 2026" : "Figli a carico nel nucleo ISEE 2027",
            { yes: "Almeno quattro", no: "Meno di quattro" },
          )}
      </>
    );
  }
  if (!available.length)
    return <p>Le schede sono in aggiornamento. Torna alle guide per consultare i percorsi disponibili.</p>;
  return (
    <>
      <section aria-label="Personalizza i bonus" className="rounded-2xl border border-line bg-white p-4">
        {account && (
          <label className="mb-4 block text-sm font-bold">
            Profilo
            <select
              value={account.profileId}
              className={select}
              disabled={busy}
              onChange={(e) => router.push("/bonus?profilo=" + encodeURIComponent(e.target.value))}
            >
              {account.profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
        )}
        <fieldset className="min-w-0">
          <legend className="mb-2 text-lg font-bold">Cosa vuoi controllare?</legend>
          <div className="flex flex-wrap gap-2">
            {available.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={chosen.includes(id)}
                onClick={() => {
                  setFromProfile(false);
                  setChosen(chosen.includes(id) ? chosen.filter((k) => k !== id) : [...chosen, id]);
                }}
                className="min-h-11 rounded-xl border border-line px-3 text-sm font-semibold text-brand-dark aria-pressed:border-brand aria-pressed:bg-brand aria-pressed:text-white"
              >
                {chosen.includes(id) && <span aria-hidden>✓ </span>}
                {benefits[id].tag}
              </button>
            ))}
          </div>
        </fieldset>
        {fromProfile && (
          <p className="mt-3 text-sm font-medium text-brand-dark">Selezione iniziale dal check-up del profilo.</p>
        )}
        <p className="mt-3 text-sm text-muted">
          Le fasce ISEE e le altre risposte di dettaglio restano solo in questa pagina.
        </p>
      </section>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold" aria-live="polite">
          {visible.length === 1 ? "1 misura" : visible.length + " misure"}
        </h2>
        <button
          type="button"
          className={link + " text-sm"}
          onClick={() => {
            setChosen([]);
            setFilters(blank);
            setFromProfile(false);
          }}
        >
          Azzera e mostra tutte
        </button>
      </div>
      <div className="grid items-start gap-4 sm:grid-cols-2">
        {visible.map((id) => {
          const b = benefits[id];
          const { kind, text } = assess(id, filters, today, validity);
          const followed = account?.answers.includes(id);
          const result = account?.results[id];
          const current = kind !== "stale";
          const sourceLinks = sources(id);
          const tracked =
            id === "children" ? "Ho figli a carico" : id === "nursery" ? "Un figlio frequenta il nido" : b.name;
          return (
            <article
              id={id}
              key={id}
              aria-labelledby={"title-" + id}
              className="min-w-0 scroll-mt-24 rounded-2xl border border-line bg-white p-4 wrap-anywhere"
            >
              <p className="vd-kicker">{isUtility(id) ? "ARERA · Automatico con DSU" : "INPS · Su domanda"}</p>
              <h3 id={"title-" + id} className="mt-1 text-xl font-bold">
                {b.name}
              </h3>
              {fromProfile&&!followed&&<p className="mt-1 text-sm text-muted">{b.reason}</p>}
              {current && <div className="mt-3 space-y-3">{question(id)}</div>}
              <div
                role="status"
                className={
                  "mt-3 rounded-xl p-3 text-sm leading-5 " +
                  (kind === "possible"
                    ? "bg-teal-50 text-teal-950"
                    : kind === "review"
                      ? "bg-brand-soft text-brand-dark"
                      : "bg-amber-50 text-amber-950")
                }
              >
                <strong className="mb-1 block">{captions[kind]}</strong>
                {text}
              </div>
              {current && (
                <details className="mt-1 text-sm leading-6" open={focus === id}>
                  <summary className="min-h-11 cursor-pointer py-3 font-semibold text-brand">
                    Requisiti e prossimi passi
                  </summary>
                  <p>{b.detail}</p>
                  <ol className="mt-2 list-decimal space-y-2 pl-5">
                    {b.steps.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                  {guides.includes(b.guide) && (
                    <Link className={link} href={"/guide/" + b.guide + query}>
                      {id === "waste" ? "Prepara l’ISEE" : "Apri la guida"} →
                    </Link>
                  )}
                </details>
              )}
              <div className="flex flex-wrap gap-x-4 text-sm">
                {sourceLinks.map((s) => (
                  <a key={s.url} href={s.url} className={link} target="_blank" rel="noopener noreferrer">
                    {s.label} ↗
                  </a>
                ))}
              </div>
              <p className="text-xs text-muted">Fonti controllate il {calendarDate(validity[id]?.reviewedOn ?? checked)}</p>
              <div className="mt-3 border-t border-line pt-3 text-sm">
                {account ? (
                  followed ? (
                    <>
                      <p className="font-semibold text-teal-900">
                        {result ? labels[result.value] : "Nel check-up"}
                      </p>
                      <Link className={link} href={"/dashboard/opportunita" + query}>
                        Gestisci nel check-up →
                      </Link>
                    </>
                  ) : (
                    current && (
                      <>
                        <p className="mb-2 text-muted">Salvi solo la voce «{tracked}».</p>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            setSaving(id);
                            void save({ action: "follow", profileId: account.profileId, topic: id });
                          }}
                          className="min-h-11 w-full rounded-xl bg-brand px-3 font-semibold text-white disabled:opacity-50"
                        >
                          Aggiungi al check-up
                        </button>
                      </>
                    )
                  )
                ) : (
                  <Link className={link} href={"/login?callbackUrl=" + encodeURIComponent("/bonus?misura=" + id)}>
                    Accedi per seguire il bonus →
                  </Link>
                )}
                {saving === id && feedback}
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}
