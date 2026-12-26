"use client";

import { useRef, useState } from "react";
import { calculate, labs, type Lab } from "@/lib/pratiche/guide-labs";
import type { Exercise } from "@/lib/pratiche/guide-exercises";

const secondary = "min-h-11 rounded-lg px-3 text-sm font-semibold text-brand underline underline-offset-4 hover:bg-brand-soft focus-visible:outline-2";
const primary = "min-h-11 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

function Calculator({ lab }: { lab: Lab }) {
  const model = labs[lab];
  const initial = model.inputs.map(input => input.initial);
  const [values, setValues] = useState(initial);
  const output = calculate(lab, values);
  return <fieldset className="mt-4 min-w-0 rounded-xl border border-line bg-white p-4">
    <legend className="px-1 font-bold">{model.title}</legend>
    <p className="text-sm text-muted">Cambia i numeri per vedere cosa succede. Usa dati inventati, senza separatori delle migliaia.</p>
    <div className="mt-3 grid gap-3 sm:grid-cols-2">
      {model.inputs.map((input, i) => <label key={input.label} className="flex min-w-0 flex-col justify-end gap-1 text-sm font-semibold">
        {input.label}
        <input type="text" inputMode={"integer" in input ? "numeric" : "signed" in input ? "text" : "decimal"}
          autoComplete="off" maxLength={11} value={values[i]}
          onChange={event => setValues(values.map((value, index) => index === i ? event.target.value : value))}
          className="min-h-11 w-full rounded-lg border border-muted px-3 text-base font-normal tabular-nums focus:outline-2 focus:outline-brand" />
      </label>)}
    </div>
    <p role="status" aria-atomic="true" className={"mt-3 rounded-lg p-3 font-semibold tabular-nums " +
      ("error" in output ? "bg-amber-50 text-amber-950" : "bg-teal-50 text-teal-950")}>
      {"error" in output ? output.error : output.result}
    </p>
    <p className="mt-2 text-sm leading-6 text-muted">{model.note}</p>
    <button type="button" className={secondary} onClick={() => setValues(initial)}>Ripristina i valori</button>
  </fieldset>;
}

type Case = Exercise & { source: { href: string; label: string } };

function Practice({ exercise, index }: { exercise: Case; index: number }) {
  const { outcome, field, context, alternative, source, lab } = exercise;
  const feedback = useRef<HTMLDivElement>(null);
  const [answer, setAnswer] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [label, expected] = outcome.fields[field];
  const correct = answer === expected;
  const options = (label.length + index) % 2 ? [alternative, expected] : [expected, alternative];
  return <div className="mt-4">
    <p className="text-xs font-bold uppercase tracking-wide text-brand-dark">Caso {index + 1} · {exercise.caseName}</p>
    <p className="mt-1 font-semibold leading-6">{context}</p>
    <dl className="mt-3 divide-y divide-line rounded-xl border border-line bg-white px-4 text-sm">
      {outcome.fields.map(([name, value], i) => <div key={name}
        className="grid gap-1 py-3 sm:grid-cols-2 sm:gap-4">
        <dt className="text-muted">{name}</dt>
        <dd className={"font-semibold tabular-nums " + (i === field ? "text-brand" : "")}>
          {i === field && !revealed ? "Da completare" : value}
        </dd>
      </div>)}
    </dl>
    {!revealed && <fieldset className="mt-4 min-w-0">
      <legend className="text-sm font-bold">Completa «{label}»</legend>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {options.map(option => <button key={option} type="button" aria-pressed={answer === option}
          className="min-h-12 rounded-xl border border-line bg-white px-3 py-2 text-left text-sm font-semibold hover:border-brand aria-pressed:border-brand aria-pressed:bg-brand-soft focus-visible:outline-2 focus-visible:outline-brand"
          onClick={() => { setAnswer(option); setRevealed(option === expected); if (option === expected) feedback.current?.focus(); }}>{option}</button>)}
      </div>
    </fieldset>}
    <div ref={feedback} tabIndex={-1} role="status" aria-atomic="true">
      {revealed ? <div className="mt-3 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm leading-6 text-teal-950">
        <h4 className="font-bold">{correct ? "Risposta corretta" : "Scheda compilata"} · {expected}</h4>
        <p className="mt-1">{outcome.next}</p>
      </div> : answer && <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm leading-6 text-amber-950">
        <strong>Riprova.</strong> Errore da evitare · {outcome.mistake}
      </p>}
    </div>
    {!revealed ? <button type="button" className={secondary} onClick={() => { setRevealed(true); feedback.current?.focus(); }}>Mostra la soluzione</button> :
      <div className="mt-3 text-sm leading-6">
        <p><strong>Da preparare · </strong>{outcome.preparation.detail}</p>
        <a href={source.href} className="inline-flex min-h-11 items-center font-semibold text-brand underline underline-offset-4">{source.label}</a>
        <button type="button" className={secondary} onClick={() => { setAnswer(""); setRevealed(false); }}>Riprova il caso</button>
      </div>}
    {revealed && lab && <Calculator lab={lab} />}
  </div>;
}

export default function GuideSimulation({ cases }: { cases: Case[] }) {
  const [index, setIndex] = useState<number | null>(null);
  if (!cases.length) return null;
  return <section id="simulazione" aria-labelledby="simulation-title"
    className="mt-5 scroll-mt-28 rounded-2xl border border-line bg-page p-4 text-ink wrap-anywhere sm:p-6 print:hidden">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 id="simulation-title" className="text-lg font-bold">Prova una simulazione</h2>
      <span className="rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand-dark">{cases.length} casi pratici</span>
    </div>
    <p className="mt-2 text-sm leading-6 text-muted">Completa un esempio con dati inventati. La prova resta in questa pagina e non cambia la tua checklist.</p>
    <div className="mt-3 grid gap-2 sm:grid-cols-3">
      {cases.map(({ caseName, lab }, i) => <button key={caseName} type="button" aria-pressed={index === i}
        aria-controls="simulation-case" onClick={() => setIndex(i)}
        className="min-h-12 rounded-xl border border-line bg-white px-3 py-2 text-left text-sm font-semibold hover:border-brand aria-pressed:border-brand aria-pressed:bg-brand aria-pressed:text-white focus-visible:outline-2 focus-visible:outline-brand">
        {caseName}
        {lab && <span className="block text-xs font-normal">Calcolo dopo la soluzione</span>}
      </button>)}
    </div>
    <div id="simulation-case">
      {index !== null && <>
        <Practice key={index} exercise={cases[index]} index={index} />
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <button type="button" className={secondary} onClick={() => setIndex(null)}>Chiudi e azzera</button>
          <a className={primary + " inline-flex items-center"} href="#percorso">Vai al tuo percorso ↑</a>
        </div>
      </>}
    </div>
  </section>;
}
