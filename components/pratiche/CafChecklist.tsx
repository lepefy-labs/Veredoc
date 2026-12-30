"use client";

import { useState, useSyncExternalStore } from "react";
import { track } from "@vercel/analytics";
import { cafChoices, cafGroups, cafList, readCafState, type CafChoice, type CafItem, type CafState } from "@/lib/pratiche/caf-checklist";
import { PreparationNotice, usePreparation } from "./GuideDecision";
import { GuideOutcomePanel } from "./GuideJourney";
import { SaveChecklist, useChecklist, useGuestItems } from "./ChecklistAccount";

const baseKey = "veredoc:caf:pv_isee_1:v1";
const changed = "veredoc:caf-changed";

function subscribe(update: () => void) {
  window.addEventListener("storage", update);
  window.addEventListener(changed, update);
  return () => {
    window.removeEventListener("storage", update);
    window.removeEventListener(changed, update);
  };
}

function snapshot(storageKey:string) {
  try {
    return window.localStorage.getItem(storageKey) ?? "";
  } catch {
    return null;
  }
}

const headings: Record<CafChoice, string> = {
  missing: "Da recuperare", ask: "Domande da fare al CAF", pending: "Ancora da controllare",
  ready: "Da portare", skip: "Voci escluse da te",
};
const groupOrder: CafChoice[] = ["missing", "ask", "pending", "ready", "skip"];
const subject = "preparazione-dsu-isee";
const button = "inline-flex min-h-11 items-center justify-center rounded-lg px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

export default function CafChecklist() {
  const session = useChecklist();
  const storageKey = baseKey + (session?.state.year ? ":"+session.state.year : "");
  const stored = useSyncExternalStore(subscribe, () => snapshot(storageKey), () => "");
  const [priorities, setPriorities] = useState<string[]>([]);
  const [temporary, setTemporary] = useState<CafState | null>(null);
  const account = session?.account && session.account !== "unavailable" ? session : null;
  const state = account ? account.state.items as CafState : temporary ?? readCafState(stored);
  useGuestItems(state);
  const path = usePreparation();
  const categories = [
    {label:"Conti e carte",ids:["balance","average"]},
    {label:"Affitto",ids:["lease"]},
    {label:"Immobili e mutui",ids:["assets"]},
  ];
  const highlight = categories.filter(c => priorities.includes(c.label)).flatMap(c=>c.ids);
  const items = [...cafList(path?.preparation)].sort((a,b)=>Number(highlight.includes(b.id))-Number(highlight.includes(a.id)));
  const groups = cafGroups(state, items, path?.choice);
  const next = groups.pending[0] ?? groups.missing[0] ?? groups.ask[0];
  const total = items.length - groups.skip.length;
  const ready = groups.ready.length;
  const excluded = path?.preparation.caf?.first.some((id) => state[id] === "skip");

  function persist(next: CafState) {
    if (account) {
      account.update({ items: next });
      return;
    }
    try {
      if (Object.keys(next).length) window.localStorage.setItem(storageKey, JSON.stringify(next));
      else window.localStorage.removeItem(storageKey);
      setTemporary(null);
      window.dispatchEvent(new Event(changed));
    } catch {
      setTemporary(next);
    }
  }

  function update(id: CafItem["id"], choice: CafChoice) {
    const next = { ...state };
    if (choice === "pending") delete next[id];
    else next[id] = choice;
    persist(next);
    if (!Object.keys(state).length && choice !== "pending") track("guide_checklist_start", { subject });
  }

  return (
    <>
      <section id="documenti" aria-labelledby="caf-list" className="mt-6 scroll-mt-28 rounded-2xl border border-line bg-white print:hidden">
        <div className="rounded-t-2xl bg-brand-soft p-4 sm:p-6">
          <h2 id="caf-list" className="text-xl font-bold">Documenti e dati da preparare</h2>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <p role="status" className="font-semibold tabular-nums">{ready} su {total} disponibili</p>
            <a href="#promemoria" onClick={() => track("caf_summary_open", { subject })} className="inline-flex min-h-11 items-center text-sm font-semibold text-brand underline underline-offset-4">Vedi il promemoria ↓</a>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-white"><div className="h-full bg-brand" style={{ width: (100 * ready / total) + "%" }} /></div>
          <p className="mt-3 text-sm tabular-nums">{groups.pending.length} da controllare · {groups.missing.length} da recuperare · {groups.ask.length} da chiedere</p>
          {!account && <p className="mt-2 text-sm" role="status">{temporary !== null || stored === null
            ? "Salvataggio non disponibile. Stampa il promemoria prima di lasciare la pagina."
            : "Le scelte della lista di base restano in questo browser. Se condividi il dispositivo, azzera la lista alla fine."}</p>}
          <div className="vd-next print:hidden">
            {next ? <a href={"#caf-"+next.id}>Vai alla voce · {next.title} ↓</a> : <a href="#promemoria">Rivedi cosa portare al CAF ↓</a>}
            <p className="text-sm font-bold">Quali voci vuoi vedere per prime?</p>
            <p className="text-sm">Puoi sceglierne più di una. Cambia solo l’ordine in questa pagina.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {categories.map(({label})=><button type="button" key={label} aria-pressed={priorities.includes(label)}
                onClick={()=>setPriorities(old=>old.includes(label)?old.filter(x=>x!==label):[...old,label])}
                className="min-h-11 rounded-xl border border-teal-700 bg-white px-3 text-sm font-semibold aria-pressed:bg-pine aria-pressed:text-white">{label}</button>)}
            </div>
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 text-sm font-semibold text-brand underline">
            <a className="inline-flex min-h-11 items-center" href="#percorso">Approfondisci un caso</a>
            <a className="inline-flex min-h-11 items-center" href="#prima">Cosa verificare</a>
            <a className="inline-flex min-h-11 items-center" href="#simulazione">Prova un esempio</a>
          </div>
          <PreparationNotice />
          {excluded && <p className="mt-2 text-sm font-medium text-amber-900">Hai escluso una voce utile per questo percorso. Controlla se la scelta è ancora valida.</p>}
        </div>
        <div className="divide-y divide-line px-4 sm:px-6">
          {items.map(({ id, title, detail }) => {
            const choice = id === "path" ? path?.choice : state[id] ?? "pending";
            return (
              <div key={id} className="grid items-center gap-3 py-5 sm:grid-cols-[1fr_12rem] sm:gap-6">
                <div>
                  {id === "path" && <p className="text-xs font-bold text-teal-800">Dal tuo percorso</p>}
                  <label htmlFor={"caf-" + id} className="font-semibold">{title}</label>
                  <p id={"detail-" + id} className="mt-1 text-sm leading-6">{detail}</p>
                </div>
                <select id={"caf-" + id} aria-describedby={"detail-" + id} value={choice} autoComplete="off"
                  onChange={(event) => {
                    const value = event.currentTarget.value as CafChoice;
                    if (id === "path") path?.setChoice(value);
                    else update(id, value);
                  }}
                  className={"min-h-12 w-full scroll-mt-64 rounded-lg border px-3 text-base focus-visible:outline-2 focus-visible:outline-brand " +
                    (choice === "pending" ? "border-muted bg-white" : "border-brand bg-brand-soft font-medium text-brand-dark")}>
                  {Object.entries(cafChoices).map(([key, label]) => id === "family" && key === "skip" ? null :
                    <option key={key} value={key}>{label}</option>)}
                </select>
              </div>
            );
          })}
        </div>
      </section>
      <section id="promemoria" aria-labelledby="caf-summary-title" className="mt-6 scroll-mt-28 rounded-2xl border border-line bg-white p-5 sm:p-6 print:m-0 print:border-0 print:p-0">
        <h2 id="caf-summary-title" className="text-xl font-bold">Il tuo promemoria</h2>
        <p className="mt-2 text-sm leading-6">{ready === total
          ? "Hai segnato tutte le voci selezionate. La sede verificherà se basta ciò che porti."
          : "Controlla le voci rimaste e chiedi alla sede di chiarire i dubbi prima dell’appuntamento."}</p>
        {session?.state.year && <p className="mt-2 font-semibold">DSU {session.state.year} · Anno di riferimento {session.state.year - 2}</p>}
        {groupOrder.map((group) => groups[group].length > 0 && (
          <div key={group} className="mt-5 print:break-inside-avoid">
            <h3 className="font-semibold">{headings[group]} ({groups[group].length})</h3>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-sm leading-6 marker:text-brand">
              {groups[group].map((item) => <li key={item.id}>{group === "ask" ? item.question : item.title}</li>)}
            </ul>
          </div>
        ))}
        <p className="mt-5 text-sm leading-6">La lista è indicativa. Porta i documenti con te o usa i canali indicati dal CAF. Veredoc non invia la domanda né i documenti.</p>
        <div className="mt-4 flex flex-wrap items-center gap-2 print:hidden">
          <button type="button" className={button + " bg-brand text-white hover:bg-brand-dark"} onClick={() => window.print()}>Stampa o salva in PDF</button>
          <a href="#documenti" className={button + " text-brand underline"}>Rivedi le voci</a>
          <button type="button" className={button + " text-ink underline"} disabled={!Object.keys(state).length && (!path || path.choice === "pending")}
            onClick={() => { if (window.confirm("Azzerare tutte le scelte del promemoria CAF?")) {
              setPriorities([]);
              session?.update({outcome:undefined, answers:[], showAll:false});
              persist({});
              path?.setChoice("pending");
            } }}>Azzera la lista</button>
        </div>
        <GuideOutcomePanel />
        <SaveChecklist items={state} />
      </section>
    </>
  );
}
