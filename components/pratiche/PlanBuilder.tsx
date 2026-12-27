"use client";

import { useRef, useState } from "react";
import { planRows, savedPlan, sources } from "@/lib/pratiche/life-plans";
import { SaveChecklist, useChecklist } from "./ChecklistAccount";
import GuideTopicIcon from "./GuideTopicIcon";

const link = "inline-flex min-h-11 items-center text-sm font-semibold text-brand underline underline-offset-4";
const button = "min-h-12 rounded-xl bg-brand px-5 font-semibold text-white hover:bg-brand-dark disabled:bg-muted";
const box = "size-5 shrink-0 accent-brand";

export default function PlanBuilder({ guides }: { guides: string[] }) {
  const session = useChecklist();
  const [editing, setEditing] = useState<number[] | null>(null);
  const [step, setStep] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  if (!session) return null;
  const { identity, state, update } = session;
  const plan = savedPlan(identity);
  if (!plan) return null;
  const { questions } = plan;
  const answers = editing ?? state.answers;
  const complete = state.answers.length === questions.length;
  const showQuestions = editing !== null || !complete;
  const [question, ...choices] = questions[step];
  const checked = state.items as string[];
  const rows = complete ? planRows(plan, state.answers) : null;

  function go(index: number) {
    setStep(index);
    requestAnimationFrame(() => heading.current?.focus());
  }

  function tick(id: string) {
    update({ items: checked.includes(id) ? checked.filter(item => item !== id) : [...checked, id] });
  }

  return <>
    <header className="vd-hero rounded-3xl border border-line p-5 sm:p-7 print:border-0 print:bg-none print:p-0">
      <div className="flex items-center gap-3"><GuideTopicIcon topic={plan.topic} /><p className="vd-kicker">Percorso guidato</p></div>
      <h1 className="mt-3 text-3xl font-bold tracking-tight text-ink sm:text-4xl">{plan.title}</h1>
      <p className="mt-2 leading-6 text-muted">{plan.summary}</p>
      <p className="mt-2 text-sm leading-6">{showQuestions
        ? "Rispondi senza inserire dati personali. Puoi creare e stampare il piano senza registrarti."
        : "Le spunte servono a organizzarti. Per presentare una domanda e verificarne l’esito usa il servizio ufficiale."}</p>
    </header>

    <section id="documenti" className="mt-5 scroll-mt-24">
      <h2 tabIndex={-1} ref={heading} className="scroll-mt-24 text-xl font-bold text-ink outline-none">
        {showQuestions ? "Domanda " + (step + 1) + " di " + questions.length : "Il tuo piano"}
      </h2>
      {showQuestions && <form className="mt-3 rounded-2xl border border-line bg-white p-4 sm:p-6" onSubmit={event => {
        event.preventDefault();
        if (answers[step] === undefined) return;
        if (step < questions.length - 1) return go(step + 1);
        const { ids } = planRows(plan, answers);
        update({ answers, items: checked.filter(id => ids.includes(id)) });
        setEditing(null);
        go(0);
      }}>
        <progress aria-label="Domande" className="mb-4 h-2 w-full accent-brand" value={step + 1} max={questions.length} />
        <fieldset key={step}>
          <legend className="mb-3 text-lg font-semibold">{question}</legend>
          {choices.map((choice, index) => <label key={choice} className="mb-2 flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-line p-3 has-checked:border-brand has-checked:bg-brand-soft">
            <input type="radio" name="choice" className={box} checked={answers[step] === index}
              onChange={() => { const next = [...answers]; next[step] = index; setEditing(next); }} />
            {choice}
          </label>)}
        </fieldset>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          {step > 0 && <button className={link} type="button" onClick={() => go(step - 1)}>Indietro</button>}
          <button className={button} disabled={answers[step] === undefined}>
            {step < questions.length - 1 ? "Continua" : complete ? "Aggiorna il piano" : "Crea il mio piano"}
          </button>
        </div>
        {complete && <div className="mt-4 text-sm text-muted">
          Resteranno spuntate solo le voci ancora presenti nel piano aggiornato.
          <button className={link + " block px-2"} type="button" onClick={() => { setEditing(null); go(0); }}>Annulla modifiche</button>
        </div>}
      </form>}

      {rows && <div hidden={showQuestions}>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4">
          <p role="status" className="font-semibold text-brand">{checked.length} di {rows.ids.length} voci completate</p>
          <div className="flex flex-wrap gap-x-4 print:hidden">
            <button type="button" className={link} onClick={() => { setEditing(state.answers); go(0); }}>Modifica risposte</button>
            <button type="button" className={link} onClick={() => window.print()}>Stampa il piano</button>
          </div>
        </div>
        <progress className="h-2 w-full accent-brand" aria-label="Avanzamento" value={checked.length} max={rows.ids.length} />
        <p className="mt-3 text-sm leading-6 text-muted">Verifica subito i termini di tutte le attività, anche se le svolgi in parallelo. Le fonti locali sono esempi. Per modalità e scadenze locali consulta il tuo Comune o la tua ASL.</p>
        <a className={link + " print:hidden"} href="#materiali">Vai ai documenti da preparare ↓</a>
        <ol className="space-y-3">
          {rows.tasks.map((task, i) => <li key={task.id} className="break-inside-avoid rounded-2xl border border-line bg-white px-4 py-3 sm:px-6">
            <label className="flex min-h-12 cursor-pointer items-center gap-3 font-bold text-ink">
              <input type="checkbox" className={box} checked={checked.includes(task.id)} onChange={() => tick(task.id)} />
              {i + 1}. {task.title}
            </label>
            <p className="text-sm leading-6 sm:text-base">{task.detail}</p>
            <div className="mt-2 flex flex-wrap gap-x-5">
              {task.guide && guides.includes(task.guide) && <>
                <a className={link + " print:hidden"} href={"/guide/" + task.guide} target="_blank" rel="noopener noreferrer">Apri la guida ↗</a>
                <a className={link + " print:hidden"} href={"/guide/" + task.guide + "#assistente"} target="_blank" rel="noopener noreferrer">Chiedi alla guida<span className="sr-only"> per {task.title}</span> ↗</a>
              </>}
              <a className={link} href={sources[task.source].url} target="_blank" rel="noopener noreferrer">{sources[task.source].label} ↗</a>
            </div>
          </li>)}
        </ol>
        <section id="materiali" className="mt-5 scroll-mt-24 rounded-2xl border border-line bg-white p-4 sm:p-6">
          <h3 className="text-lg font-bold">Documenti e dati da preparare</h3>
          <p className="mt-1 text-sm text-muted">Lista indicativa. Spunta una sola volta i dati comuni a più attività.</p>
          <ul className="mt-3 divide-y divide-line">
            {rows.documents.map(doc => <li key={doc}>
              <label className="flex min-h-12 cursor-pointer items-center gap-3 py-2">
                <input type="checkbox" className={box} checked={checked.includes(doc)} onChange={() => tick(doc)} />{doc}
              </label>
            </li>)}
          </ul>
        </section>
        <p className="mt-4 text-sm leading-6 text-muted">Fonti consultate il 27 dicembre 2026. Dopo il salvataggio puoi impostare una scadenza e un promemoria per il piano dalla dashboard.</p>
        <SaveChecklist items={checked} />
      </div>}
    </section>
  </>;
}
