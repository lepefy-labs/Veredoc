"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { track } from "@vercel/analytics";
import type { PracticalGuide } from "@/lib/pratiche/guide-content";
import { housingOptions, readResidence, residenceList, type ResidenceState } from "@/lib/pratiche/residence-checklist";

const changed = "veredoc:checklist-changed";

function subscribe(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener(changed, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(changed, listener);
  };
}

function readStoredItems(value: string): string[] {
  try {
    const items: unknown = JSON.parse(value);
    return Array.isArray(items) ? items.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

export default function PublicPreparationChecklist({ edition, guideSlug, documents }: {
  edition: string;
  guideSlug?: string;
  documents: PracticalGuide["documents"];
}) {
  const storageKey = `veredoc:preparation:${edition}`;
  const [temporary, setTemporary] = useState<string | null>(null);
  const measuredStart = useRef(false);
  const stored = useSyncExternalStore(subscribe, () => {
    try {
      return window.localStorage.getItem(storageKey) ?? "";
    } catch {
      return "";
    }
  }, () => "");
  const value = temporary ?? stored;
  const personalized = edition === "pv_residenza_1" && documents.length === 5;
  const state = readResidence(personalized ? value : "[]");
  const checkedItems = personalized ? state.checked : readStoredItems(value);
  const list = personalized ? residenceList(documents, state) : null;
  const visible = list?.items ?? documents;
  const count = visible.filter(({ title }) => checkedItems.includes(title)).length;

  function save(next: ResidenceState | string[] | null) {
    const serialized = next ? JSON.stringify(next) : "";
    try {
      if (next) window.localStorage.setItem(storageKey, serialized);
      else window.localStorage.removeItem(storageKey);
      setTemporary(null);
      window.dispatchEvent(new Event(changed));
    } catch {
      setTemporary(serialized);
    }
  }

  function update(title: string, checked: boolean) {
    if (guideSlug && checked && count === 0 && !measuredStart.current) {
      measuredStart.current = true;
      track("guide_checklist_start", { subject: guideSlug });
    }
    const items = checked ? [...new Set([...checkedItems, title])] : checkedItems.filter((item) => item !== title);
    save(personalized ? { ...state, checked: items } : items);
  }

  return (
    <>
      {list && <>
        <p className="mt-2 text-sm leading-6 text-muted print:hidden">
          Personalizza il promemoria senza inserire nomi o indirizzi. Le scelte e le spunte restano in questo browser. Se lo condividi, azzera il promemoria quando hai finito.
        </p>
        <fieldset className="mt-5 print:hidden">
          <legend className="font-semibold">A che titolo abiti nella nuova casa?</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {[...housingOptions, null].map((housing) => (
              <label key={housing ?? "unknown"} className="flex min-h-12 cursor-pointer items-center gap-2 rounded-lg border border-line p-3 text-sm has-checked:border-brand has-checked:bg-brand-soft">
                <input type="radio" name="housing" className="size-5 shrink-0 accent-brand" checked={state.housing === housing}
                  onChange={() => save({ housing, extras: "unknown", checked: state.checked.filter((title) => title !== documents[4].title) })} />
                {housing ?? "Devo verificarlo"}
              </label>
            ))}
          </div>
          {!state.housing && <p className="mt-2 text-sm text-muted">Chiedi all’Anagrafe del nuovo Comune quale titolo indicare. Intanto puoi preparare i dati comuni.</p>}
        </fieldset>
        <label className="mt-5 block font-semibold print:hidden" htmlFor="extras">Ti sono stati richiesti allegati o altri dati?</label>
        <p id="extras-hint" className="mt-1 text-sm leading-6 text-muted print:hidden">Verifica su ANPR o con il Comune se servono prove del titolo di occupazione, documenti di soggiorno o dati di patente e veicoli.</p>
        <select id="extras" aria-describedby="extras-hint" className="mt-2 min-h-12 w-full rounded-lg border border-line bg-white px-3 print:hidden"
          value={state.extras} onChange={(e) => save({ ...state, extras: e.target.value as ResidenceState["extras"],
            checked: state.checked.filter((title) => title !== documents[4].title) })}>
          <option value="unknown">Devo ancora verificare</option>
          <option value="needed">Sì, aggiungili alla lista</option>
          <option value="none">Ho verificato, non sono richiesti</option>
        </select>
        <div className="mt-5 rounded-xl bg-brand-soft p-4 text-sm leading-6 text-ink print:p-0" role="status">
          <p className="font-semibold">{list.complete ? "Promemoria completato" : count === 1 ? "1 voce spuntata" : `${count} voci spuntate`} · {count} su {visible.length}</p>
          {list.pending.length > 0 && <><p className="mt-2 font-semibold">Da verificare</p>
            <ul className="list-disc pl-5">{list.pending.map((item) => <li key={item}>{item}</li>)}</ul></>}
          {state.extras === "none" && <p>Hai indicato che non servono altri allegati o dati.</p>}
          {list.missing.length > 0 && <p className="mt-2">Da preparare · {list.missing.map(({ title }) => title).join(" · ")}</p>}
          {list.complete && <p>La dichiarazione è ancora da inviare. <a className="font-semibold underline" href="#dove">Vai alle istruzioni per ANPR</a>.</p>}
        </div>
      </>}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 print:hidden">
        {list ? <button type="button" className="min-h-11 text-sm font-semibold text-brand underline"
          onClick={() => { if (window.confirm("Cancellare scelte e spunte del cambio di residenza da questo browser?")) save(null); }}>
          Azzera promemoria
        </button> : <div>
          <p className="text-sm leading-6 text-muted">
            Spunta solo le voci che servono al tuo caso. Se il browser lo consente, le spunte restano su questo dispositivo.
          </p>
          <p role="status" className="mt-1 text-sm font-semibold text-ink">{count === 1 ? "1 voce spuntata" : `${count} voci spuntate`} su {documents.length}</p>
        </div>}
        <button type="button" onClick={() => window.print()} className="min-h-11 rounded-lg border border-line px-3 text-sm font-semibold text-brand hover:bg-brand-soft">
          Stampa la guida
        </button>
      </div>
      {temporary !== null && <p role="alert" className="mt-2 text-sm text-danger-dark">Memoria del browser non disponibile. Le modifiche valgono solo per questa pagina. Eventuali dati precedenti potrebbero restare nel browser.</p>}
      <ul className="mt-4 space-y-4">
        {visible.map(({ title, detail }, index) => {
          const checked = checkedItems.includes(title);
          const noteId = `preparation-checklist-note-${index}`;

          return (
            <li key={title} className="print:break-inside-avoid">
              <label className="flex min-h-11 cursor-pointer items-start gap-2.5 text-sm font-semibold text-ink print:min-h-0">
                <input type="checkbox" checked={checked} onChange={(event) => update(title, event.currentTarget.checked)}
                  aria-describedby={noteId} className="mt-0.5 size-5 shrink-0 accent-brand print:hidden" />
                <span aria-hidden="true" className="hidden print:inline">{checked ? "[✓]" : "[ ]"}</span>
                <span>{title}</span>
              </label>
              <p id={noteId} className="pl-7 text-sm leading-6 text-muted">{detail}</p>
            </li>
          );
        })}
      </ul>
    </>
  );
}
