"use client";

import { createContext, useContext, useId, useRef, type ReactNode } from "react";
import { useChecklist } from "./ChecklistAccount";
import type { GuidePath, Preparation } from "@/lib/pratiche/guide-paths";
import type { CafChoice } from "@/lib/pratiche/caf-checklist";

type Source = { label: string; href: string };
type Props = {
  children: ReactNode;
  first?: ReactNode;
  path: GuidePath;
  sources: { 0: Source; 1: Source; guide: Source };
};

// The path-specific item is separate from the browser's base checklist.
const PreparationContext = createContext<{
  preparation: Preparation;
  choice: CafChoice;
  setChoice: (choice: CafChoice) => void;
  showAll: boolean;
  setShowAll: (show: boolean) => void;
} | null>(null);

export function usePreparation() {
  return useContext(PreparationContext);
}

export function PreparationNotice({ other = [] }: { other?: { title: string }[] }) {
  const path = usePreparation();
  if (!path) return null;
  return (
    <div className="mt-4 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm leading-6 text-teal-950 print:break-inside-avoid">
      <p className="font-bold">Lista personalizzata</p>
      <p>Inizia da «{path.preparation.title}». <span className="print:hidden">Se cambi percorso, la voce in evidenza riparte da zero.</span></p>
      {other.length > 0 && !path.showAll && (
        <p className="mt-2">Fuori dal conteggio per questo caso · {other.map(({ title }) => title).join(" · ")}</p>
      )}
      <div className="flex flex-wrap gap-x-4 font-semibold print:hidden">
        <a href="#percorso" className="inline-flex min-h-11 items-center underline underline-offset-4">Modifica le risposte</a>
        {other.length > 0 && <button type="button" className="min-h-11 underline underline-offset-4"
          aria-expanded={path.showAll} onClick={() => path.setShowAll(!path.showAll)}>
          {path.showAll ? "Torna alla selezione" : "Includi tutte le voci"}
        </button>}
      </div>
    </div>
  );
}

function Question({ question, options, value, onChange }: {
  question: string;
  options: { choice: string }[];
  value?: number;
  onChange: (index: number) => void;
}) {
  const name = useId();
  return (
    <fieldset className="mt-4 min-w-0 print:hidden">
      <legend className="font-semibold">{question}</legend>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {options.map(({ choice }, index) => (
          <label key={choice} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-line bg-white px-3 py-3 text-sm font-medium hover:border-brand has-checked:border-brand has-checked:bg-brand-soft has-checked:text-brand-dark has-focus-visible:ring-2 has-focus-visible:ring-brand">
            <input type="radio" name={name} autoComplete="off" className="size-5 shrink-0 accent-brand"
              checked={value === index} onChange={() => onChange(index)} />
            {choice}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export default function GuideDecision({ path, sources, first, children }: Props) {
  const { state: { answers, choice, showAll, year }, update, account } = useChecklist()!;
  const setChoice = (value: CafChoice) => update({ choice: value });
  const setShowAll = (value: boolean) => update({ showAll: value });
  function setAnswers(next: number[]) {
    update({ answers: next, choice: "pending", showAll: false });
  }
  const heading = useRef<HTMLHeadingElement>(null);
  const primary = path.options[answers[0]];
  const followUp = primary && "question" in primary ? primary : undefined;
  const outcome = primary && "fields" in primary ? primary : followUp?.options[answers[1]];
  const source = outcome && sources[outcome.source];

  return <PreparationContext.Provider key={account && account !== "unavailable" ? "account" : year ?? "undated"} value={outcome ? { preparation: outcome.preparation, choice, setChoice, showAll, setShowAll } : null}>
    {first}
    <section id="percorso" aria-labelledby="guide-decision"
      className={`mt-6 scroll-mt-28 rounded-2xl border border-brand/25 bg-white p-5 text-ink sm:p-6 ${outcome ? "print:break-inside-avoid" : "print:hidden"}`}>
      <h2 id="guide-decision" ref={heading} tabIndex={-1} className="flex scroll-mt-28 items-center gap-3 text-lg font-bold">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand print:hidden" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-5">
            <path d="M12 21v-6a6 6 0 0 0-6-6H3m0 0 4-4M3 9l4 4m5 2a6 6 0 0 1 6-6h3m0 0-4-4m4 4-4 4" />
          </svg>
        </span>
        Il tuo percorso
      </h2>
      <p className="mt-2 text-sm leading-6 text-muted print:hidden">
        {first ? "Approfondisci un argomento per volta. Conti e affitto restano entrambi nella lista di base." : "Scegli il tuo caso per personalizzare la lista e vedere un esempio compilato."} {account && account !== "unavailable"
          ? "Salva dalla lista dei documenti per ritrovare le risposte."
          : "Le risposte non salvate si azzerano quando ricarichi la pagina."}
      </p>
      <Question question={path.question} options={path.options} value={answers[0]} onChange={(i) => setAnswers([i])} />
      {followUp && <Question question={followUp.question} options={followUp.options} value={answers[1]}
        onChange={(i) => setAnswers([answers[0], i])} />}
      <p className="sr-only print:hidden" role="status">
        {outcome ? "Lista aggiornata. " + outcome.title : followUp?.question}
      </p>
      {outcome && source && (
        <div className="mt-5 border-t border-line pt-4">
          <h3 className="text-lg font-bold text-brand-dark">{outcome.title}</h3>
          <p className="mt-1 text-sm leading-6">{outcome.next}</p>
          <div className="mt-4 grid items-start gap-4 sm:grid-cols-[1.3fr_1fr] print:block">
            <div className="min-w-0 rounded-xl border border-line px-4 py-3">
              <h4 className="font-semibold">Esempio compilato</h4>
              <p className="mt-1 text-xs text-muted">Dati inventati a scopo illustrativo</p>
              <dl className="mt-2 divide-y divide-line text-sm">
                {outcome.fields.map(([label, value]) => (
                  <div key={label} className="flex flex-wrap justify-between gap-x-3 gap-y-1 py-2">
                    <dt className="text-muted">{label}</dt>
                    <dd className="font-semibold tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="rounded-xl bg-amber-50 p-4 text-sm leading-6 text-amber-950 print:mt-3 print:border">
              <h4 className="font-bold">Errore da evitare</h4>
              <p className="mt-1">{outcome.mistake}</p>
            </div>
          </div>
          <a href={source.href} data-guide-print-url={source.href} className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-brand underline underline-offset-4">
            {source.label}
          </a>
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 text-sm font-semibold print:hidden">
        {outcome
          ? <a className="inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-white hover:bg-brand-dark" href="#documenti">Vai alla lista personalizzata ↓</a>
          : <a className="inline-flex min-h-11 items-center text-brand underline underline-offset-4" href="#prima">Il mio caso è diverso, continua con la guida</a>}
        {primary && (
          <button type="button" className="min-h-11 text-brand underline underline-offset-4"
            onClick={() => { setAnswers([]); heading.current?.focus(); }}>Ricomincia il percorso</button>
        )}
      </div>
    </section>
    {children}
  </PreparationContext.Provider>;
}
