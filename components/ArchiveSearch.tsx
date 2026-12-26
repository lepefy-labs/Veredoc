"use client";

import { useRef, useState, type ReactNode } from "react";
import DocumentList, { type ProfileOption } from "./DocumentList";
import { DOCUMENTO_LABEL } from "@/lib/config/constants";
import { agendaOptions, emptySearch, fetchArchive, states, type ArchiveQuery, type SearchResult } from "@/lib/dashboard/search";

const field = "mt-1 block min-h-11 w-full min-w-0 rounded-lg border border-line bg-white px-3 text-base font-normal text-ink focus:outline-2 focus:outline-brand";
const button = "min-h-11 rounded-lg px-4 text-sm font-semibold text-brand hover:bg-brand-soft disabled:opacity-60";

export default function ArchiveSearch({ children, profiles, profile, review }: {
  children: ReactNode; profiles: ProfileOption[]; profile?: string; review: string | null;
}) {
  const initial = { ...emptySearch, profile: profile ?? "", review: review ?? "" };
  const [draft, setDraft] = useState(initial);
  const [result, setResult] = useState<{ page: SearchResult; query: ArchiveQuery; version: number } | null>(null);
  const latest = useRef(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const invalid = !!draft.to && draft.from > draft.to;
  const changed = result && JSON.stringify(result.query) !== JSON.stringify(draft);

  async function search(query: ArchiveQuery) {
    const version = ++latest.current;
    setBusy(true);
    setError("");
    try {
      const page = await fetchArchive(query);
      if (latest.current === version) setResult({ query, page, version });
    } catch {
      if (latest.current !== version) return;
      setError("Ricerca non riuscita. Controlla la connessione e riprova.");
      setResult(null);
    } finally { if (latest.current === version) setBusy(false); }
  }

  function applied(query: ArchiveQuery) {
    return [
      query.text && "“" + query.text + "”",
      profiles.find(p => p.id === query.profile)?.label,
      DOCUMENTO_LABEL[query.type],
      states[query.status as keyof typeof states],
      query.review === "verifica" ? "Da verificare" : query.review === "incompleti" ? "Dati incompleti" : "",
      agendaOptions[query.agenda as keyof typeof agendaOptions],
      query.from && "Dal " + query.from.split("-").reverse().join("/"),
      query.to && "Fino al " + query.to.split("-").reverse().join("/"),
      query.sort === "old" && "Meno recenti",
    ].filter(Boolean);
  }

  function control(key: keyof ArchiveQuery) {
    return { value: draft[key], onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      setDraft({ ...draft, [key]: event.target.value });
      setError("");
    }};
  }

  function select(key: keyof ArchiveQuery, label: string, values: Record<string, string>, placeholder?: string) {
    return <label className="min-w-0">{label}
      <select className={field} {...control(key)}>
        {placeholder && <option value="">{placeholder}</option>}
        {Object.entries(values).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>
    </label>;
  }
  const filters = Object.entries(draft).filter(([key, value]) => key !== "text" && value !== emptySearch[key as keyof ArchiveQuery]).length;
  return <>
    <form role="search" aria-label="Cerca nell’archivio" autoComplete="off" className="rounded-2xl border border-line bg-white p-4 text-sm font-semibold text-ink sm:p-5"
      onSubmit={event => { event.preventDefault(); if (!invalid && !busy) void search(draft); }}>
      <fieldset disabled={busy} className="min-w-0">
        <label htmlFor="archive-search" className="text-base font-bold">Cerca nell’archivio</label>
        <p id="archive-hint" className="mt-1 font-normal text-muted">Nome del file, fornitore, datore di lavoro o periodo</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input type="search" id="archive-search" aria-describedby="archive-hint" placeholder="Es. gas marzo 2026" maxLength={120}
            className={field + " mt-0 flex-1 basis-48"} {...control("text")} />
          <button className="min-h-11 rounded-lg bg-brand px-5 font-semibold text-white hover:bg-brand-dark disabled:opacity-60" disabled={invalid}>
            {busy ? "Ricerca…" : "Cerca"}
          </button>
          {(result || filters || draft.text || error || draft.review !== initial.review || draft.profile !== initial.profile) && <button type="button" className={button} onClick={() => {
            setResult(null); setDraft(initial); setError("");
          }}>Annulla ricerca</button>}
        </div>
        <details className="mt-2">
          <summary className="cursor-pointer py-3 text-brand">Filtri e ordinamento{filters > 0 && " (" + filters + ")"}</summary>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {select("type", "Tipo di documento", DOCUMENTO_LABEL, "Tutti i tipi")}
            {select("profile", "Profilo da cercare", Object.fromEntries(profiles.map(p => [p.id, p.label])), "Tutti i profili")}
            {select("status", "Stato analisi", states, "Tutti gli stati")}
            {select("review", "Controlli", { verifica: "Da verificare", incompleti: "Dati incompleti" }, "Tutti i controlli")}
            {select("agenda", "Scadenzario", agendaOptions, "Qualsiasi data")}
            {select("sort", "Ordina per", { recent: "Più recenti", old: "Meno recenti" })}
            <label className="min-w-0">Caricato dal
              <input className={field} type="date" min="1000-01-01" max="9999-12-31" {...control("from")} />
            </label>
            <label className="min-w-0">Caricato fino al
              <input className={field} type="date" min="1000-01-01" max="9999-12-31" {...control("to")} />
            </label>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button disabled={invalid} className={button + " bg-brand-soft"}>Applica filtri</button>
            <button type="button" className={button} onClick={() => setDraft({ ...emptySearch, text: draft.text })}>Azzera filtri</button>
          </div>
        </details>
      </fieldset>
      {invalid && <p role="alert" className="text-danger-dark">La data finale deve coincidere con quella iniziale o seguirla.</p>}
      {error && <p role="alert" className="text-danger-dark">{error}</p>}
      {changed && <p role="status" className="text-muted">Premi Cerca per aggiornare i risultati.</p>}
    </form>
    {result ? <section aria-label="Risultati della ricerca" aria-busy={busy} className="space-y-4 rounded-2xl border border-line bg-white p-4 sm:p-6">
      <h2 aria-live="polite" className="text-lg font-bold text-ink">{result.page.total === 0 ? "Nessun documento trovato" :
        result.page.total === 1 ? "1 risultato" : result.page.total + " risultati"}</h2>
      <div className="flex flex-wrap gap-2">
        {applied(result.query).map((label, index) => <span key={index}
          className="max-w-full rounded-lg bg-brand-soft px-2.5 py-1 text-sm font-medium wrap-anywhere text-brand-dark">{label}</span>)}
      </div>
      {result.page.total === 0 ? <p className="text-sm text-muted">Prova con meno parole o amplia i filtri di ricerca.</p> :
        <fieldset className="min-w-0" disabled={busy}><legend className="sr-only">Documenti trovati</legend><DocumentList key={result.version} profiles={profiles} search={result.query} filter={null}
          initialPage={result.page} documentCount={result.page.total} onChanged={() => void search(result.query)} /></fieldset>}
    </section> : children}
  </>;
}
