"use client";

import Link from "next/link";
import type { GuidePath } from "@/lib/pratiche/guide-paths";
import { checklistProgress } from "@/lib/pratiche/checklist-state";
import { localLookup, lookupRevision, type Evidence } from "@/lib/pratiche/assistant-evidence";
import { YearReminder } from "./GuideJourney";
import { useChecklist } from "./ChecklistAccount";
import { useState } from "react";
import { assistantTopics, type AssistantInstruction, type AssistantTopic } from "@/lib/pratiche/guide-assistant";

type Result = {
  instructions: (AssistantInstruction & Partial<Pick<Evidence, "source" | "section">>)[];
  assisted: boolean;
  moreDocuments?: boolean;
  genericDocuments?: boolean;
  reviewedOn?: string;
  source: { label: string; href: string };
  portal?: { label: string; href: string };
};

const topics = Object.entries(assistantTopics) as [AssistantTopic, string][];
const date = new Intl.DateTimeFormat("it-IT", { dateStyle: "long", timeZone: "UTC" });

type Context = { edition: string; focus: string; topic: AssistantTopic };

type Scope = { live?: number; edition: string; title: string; rows: Evidence[]; path?: GuidePath };
const sections = { documenti: "Vai ai documenti", passaggi: "Vedi i passaggi", prima: "Prima di iniziare", dove: "Dove presentare la richiesta" };
const link = "inline-flex min-h-11 items-center font-semibold text-brand underline underline-offset-4";

function revealAnswer(node: HTMLElement | null) {
  if (node && node.getBoundingClientRect().top > window.innerHeight - 160) {
    node.scrollIntoView({ block: "start" });
  }
}

function NextAction({ scope }: { scope: Scope }) {
  const session = useChecklist();
  if (!session || !scope.path) return null;
  const { identity, state } = session;
  const docs = scope.rows.filter(row => row.section === "documenti");
  const progress = checklistProgress(identity, state, scope.path, docs);
  const first = scope.path.options[state.answers[0]];
  const outcome = first && "fields" in first ? first : first?.options[state.answers[1]];
  const source = outcome && outcome.source !== "guide"
    ? scope.rows.filter(row => row.section === "prima")[outcome.source]?.source
    : docs[0]?.source;
  return <div className="mt-3 rounded-xl border border-brand/20 bg-white px-4 py-3 text-sm leading-6">
    <strong>{outcome?.title ?? "La tua checklist"} · {progress.ready} di {progress.total}</strong>
    <p className="mt-1">{progress.next}</p>
    <div className="flex flex-wrap gap-x-4">
      <a className={link} href={progress.target}>Vai al prossimo passo</a>
      {outcome && source && <a className={link} href={source.href} target="_blank" rel="noopener noreferrer">Fonte del percorso ↗</a>}
    </div>
  </div>;
}

export default function GuideAssistant({ slug, context, scope }: { slug: string; context?: Context; scope?: Scope }) {
  const [query, setQuery] = useState("");
  const [unmatched, setUnmatched] = useState(false);
  const session = useChecklist();
  const [topic, setTopic] = useState<AssistantTopic>(context?.topic ?? "documenti");
  const [responseData, setResult] = useState<Result | null>(null);
  const answers = session?.state.answers ?? [];
  const first = scope?.path?.options[answers[0]];
  const choice = first && "fields" in first ? first : first?.options[answers[1]];
  // Match a generic summary to the current checklist without sending the branch.
  const excluded = responseData?.genericDocuments && session?.identity.mode === "guide"
    ? choice?.preparation.other : undefined;
  let result = responseData;
  if (responseData && scope && excluded?.length) {
    const eligible = scope.rows.filter(row => row.section === "documenti" && !excluded.includes(row.title));
    const selected = responseData.instructions.filter(row => eligible.some(doc => doc.title === row.title));
    const remaining = eligible.filter(row => !selected.some(item => item.title === row.title));
    result = { ...responseData, assisted: responseData.assisted && selected.length > 0,
      instructions: [...selected, ...remaining].slice(0, 3), moreDocuments: eligible.length > 3 };
  }
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function showInstructions(text?: string) {
    setUnmatched(false);
    const lookup = text && scope ? localLookup(text, scope.rows, scope.title) : null;
    if (text && !lookup) {
      setError("");
      setResult(null);
      setUnmatched(true);
      return;
    }
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const response = await fetch("/api/guide/assistente", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(lookup ? { slug, topic: "ricerca", edition: scope?.edition, revision: scope?.live ? lookupRevision + '.' + scope.live : lookupRevision, lookup }
          : { slug, topic, edition: context?.edition, focus: context?.focus }),
        signal: AbortSignal.timeout(12000),
      });
      if (response.status === 409 || response.status === 404) {
        setError("La guida è cambiata o non è più disponibile. Ricarica la pagina per verificarla.");
        return;
      }
      if (!response.ok) throw new Error();
      const data: Result = await response.json();
      setResult({ ...data, genericDocuments: !context && (lookup
        ? lookup.intent === "documenti" && lookup.terms.length === 0 : topic === "documenti") });
    } catch {
      setError("Il riepilogo non è disponibile. Consulta le fonti ufficiali.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="assistente" aria-labelledby="guide-assistant" className={context ? "mt-4 border-t border-line pt-3" : "vd-hero mt-6 scroll-mt-24 rounded-2xl border border-line p-4 text-ink wrap-anywhere sm:p-6 print:hidden"}>
      {context ? <>
        <h3 id="guide-assistant" className="font-bold">Approfondisci il passaggio aperto</h3>
        <p className="mt-1 text-sm text-muted">L’IA, se attiva, ordina le istruzioni pubblicate. Non riceve le tue risposte o i tuoi file.</p>
        <button type="button" disabled={busy} onClick={() => void showInstructions()}
          className="min-h-11 text-sm font-semibold text-brand underline underline-offset-4 disabled:opacity-60">Consulta la guida per questo passaggio</button>
      </> : <>
      {scope && <p className="vd-kicker">Assistente della guida</p>}
      <h2 id="guide-assistant" className="text-lg font-semibold text-ink">Trova il prossimo passo</h2>
      {scope && <>
        <YearReminder />
        <NextAction scope={scope} />
        <form className="mt-4" onSubmit={event => {
          event.preventDefault();
          if (!busy && query.trim()) void showInstructions(query.trim());
        }}>
          <label htmlFor="guide-question" className="block text-sm font-bold">Fai una domanda su questa guida</label>
          <div className="mt-2 flex flex-wrap gap-2">
            <input id="guide-question" value={query} disabled={busy} maxLength={180} autoComplete="off"
              aria-describedby="assistant-privacy" placeholder="Es. Dove trovo il servizio?"
              className="min-h-12 min-w-0 flex-[1_1_15rem] rounded-xl border border-muted bg-white px-3 text-base focus-visible:outline-2 focus-visible:outline-brand"
              onChange={event => { setQuery(event.target.value); setResult(null); setUnmatched(false); setError(""); }} />
            <button disabled={busy || !query.trim()} className="min-h-12 grow rounded-xl bg-brand px-5 font-semibold text-white hover:bg-brand-dark disabled:bg-muted">Chiedi</button>
          </div>
          <p id="assistant-privacy" className="mt-2 text-sm leading-5 text-muted">Evita dati personali. Il testo resta nel browser. Inviamo solo i riferimenti agli argomenti riconosciuti. Se accedi, l’IA può selezionare i passaggi della guida.</p>
        </form>
        <div className="mt-2 flex flex-wrap gap-x-3 text-sm">
          {["Quali sono le scadenze?", "Quali requisiti devo verificare?", "Dove accedo?"].map(text =>
            <button key={text} type="button" className={link + " text-left"} disabled={busy}
              onClick={() => { setQuery(text); void showInstructions(text); }}>{text}</button>)}
        </div>
      </>}
      <label htmlFor="assistant-topic" className="mt-3 block text-sm font-semibold">Oppure consulta le istruzioni per argomento</label>
      <div className="mt-2 flex flex-wrap gap-2">
        <select id="assistant-topic" value={topic} disabled={busy} onChange={(event) => {
          setQuery("");
          setUnmatched(false);
          setTopic(event.target.value as AssistantTopic);
          setResult(null);
          setError("");
        }} className="min-h-11 min-w-0 max-w-full rounded-lg border border-muted bg-white px-2 text-base sm:text-sm">
          {topics.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <button type="button" disabled={busy} onClick={() => { setQuery(""); void showInstructions(); }} className="min-h-11 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50">Mostra istruzioni</button>
      </div>
      </>}
      {unmatched && <p ref={revealAnswer} role="status" className="scroll-mt-24 mt-3 rounded-lg bg-white p-3 text-sm">Non ho trovato un riscontro in questa guida. Prova con il nome del documento o <Link href="/guide" className={link}>cerca un’altra guida</Link>.</p>}
      {busy && <p role="status" className="mt-3 text-sm text-muted">Cerco le istruzioni nella guida…</p>}
      {error && <p role="alert" className="mt-3 text-sm text-danger-dark">{error}</p>}
      {result && <div ref={revealAnswer} className="scroll-mt-24 mt-4 space-y-3 text-sm" aria-live="polite">
        {result.instructions.length > 0 ? <>
          {context && <p className="font-semibold">Indicazioni generali della guida. Verifica quali si applicano al tuo caso.</p>}
          <p className="text-muted">{result.assisted ? "Estratti selezionati con l’IA dalla guida pubblicata." : "Istruzioni dalla guida pubblicata."}</p>
          {result.moreDocuments && scope && session?.identity.mode !== "caf" && (
            <p className="rounded-lg bg-white px-3 text-ink">Questi sono solo alcuni documenti. <a href="#documenti" className={link}>Controlla la checklist completa</a></p>
          )}
          <ol className="space-y-3">{result.instructions.map(({ title, detail, source, section }, index) =>
            <li className="rounded-xl border border-line bg-white p-3 leading-6" key={index}>
              <strong>{title}</strong><p className="mt-1">{detail}</p>
              {source && <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3">
                <a className={link} href={source.href} target="_blank" rel="noopener noreferrer">{source.label} ↗</a>
                {section && session?.identity.mode !== "caf" && <a className={link} href={"#" + section}>{sections[section]}</a>}
              </div>}
            </li>)}</ol>
        </> : <p>La guida non contiene indicazioni specifiche per questa domanda. Consulta la fonte ufficiale.</p>}
        {result.portal && <a href={result.portal.href} className="block min-h-11 w-fit pt-2 font-semibold text-brand underline">{result.portal.label}</a>}
        {(!result.instructions.length || result.instructions.some(row => !row.source)) && <a href={result.source.href} className={link}>{result.source.label}</a>}
        {result.reviewedOn && <p className="text-muted">Fonti verificate il <time dateTime={result.reviewedOn}>{date.format(new Date(result.reviewedOn))}</time></p>}
      </div>}
    </section>
  );
}
