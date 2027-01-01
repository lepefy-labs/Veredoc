"use client";

import { savedPlan, parsePlan } from "@/lib/pratiche/life-plans";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { buildLoginRedirectPath } from "@/lib/security/redirect";
import type { GuidePath } from "@/lib/pratiche/guide-paths";
import type { ChecklistSchedule } from "@/lib/pratiche/checklist-schedule";
import { ChecklistDates, listAnchor, useRomeDay } from "./ChecklistDates";
import { outcomeLabels, checklistUrl, emptyChecklist, parseChecklist, type FamilyProfile, type ChecklistAccount, type ChecklistKey, type ChecklistProgress, type ChecklistState } from "@/lib/pratiche/checklist-state";

type Options = {
  identity: ChecklistKey;
  account: ChecklistAccount;
  path: GuidePath | null;
  titles: string[];
  transfer: boolean;
};

type Session = Pick<Options, "identity" | "account"> & {
  state: ChecklistState;
  update: (patch: Partial<ChecklistState>) => void;
};

const Context = createContext<Session | null>(null);
export const useChecklist = () => useContext(Context);
// Keep the assistant and the list in sync, including restored browser-only ticks.
export function useGuestItems(items: ChecklistState["items"]) {
  const session = useChecklist();
  const update = !session?.account || session.account === "unavailable" ? session?.update : undefined;
  const serialized = update ? JSON.stringify(items) : "";
  useEffect(() => {
    if (update) update({items: JSON.parse(serialized)});
  }, [update, serialized]);
}
const button = "inline-flex min-h-11 items-center justify-center rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-60";
const link = "inline-flex min-h-11 items-center font-semibold text-brand underline underline-offset-4";
const transferKey = (key: ChecklistKey) => "veredoc:transfer:" + key.edition + ":" + key.mode + (key.profileId ? ":" + key.profileId : "");

export function ChecklistSession({ identity, account, path, titles, transfer, children }: Options & { children: ReactNode }) {
  const [state, setState] = useState<ChecklistState>(() =>
    account && account !== "unavailable" && account.saved ? account.saved.state : emptyChecklist(identity));
  const [draft, setDraft] = useState<ChecklistState | null>(null);
  const storage = transferKey(identity);
  useEffect(() => {
    if (!transfer || !account || account === "unavailable") return;
    try {
      const raw = sessionStorage.getItem(storage);
      if (!raw) return;
      sessionStorage.removeItem(storage);
      const data = JSON.parse(raw);
      if (data.expires > Date.now()) {
        const plan = savedPlan(identity);
        const incoming = plan ? parsePlan(data.state, plan) : path && parseChecklist(data.state, identity, path, titles);
        if (incoming) queueMicrotask(() => setDraft(incoming));
      }
    } catch { /* The account copy remains usable if storage is blocked. */ }
  }, [transfer, account, storage, identity, path, titles]);

  const update = useCallback((patch: Partial<ChecklistState>) => setState(old => ({ ...old, ...patch })), []);
  return <Context.Provider value={{ identity, account, state, update }}>
    {account && account !== "unavailable" && account.profiles.length > 1 &&
      <label className="mb-4 flex items-center gap-3 rounded-xl bg-brand-soft p-3 font-semibold text-brand-dark">
        Lista per
        <select aria-label="Lista per" className="min-h-11 min-w-0 flex-1 truncate rounded-lg border border-line bg-white px-2"
          value={identity.profileId ?? account.profiles.find(p => p.isDefault)?.id}
          onChange={event => {
            const target = account.profiles.find(p => p.id === event.target.value);
            if (!target) return;
            if (JSON.stringify(state) !== JSON.stringify(account.saved?.state ?? emptyChecklist(identity))
              && !window.confirm("Cambiare profilo? Le modifiche non salvate andranno perse.")) return;
            window.location.assign(checklistUrl({ ...identity, profileId: target.isDefault ? undefined : target.id }));
          }}>
          {account.profiles.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
      </label>}
    {draft && <section aria-label="Scelte prima dell’accesso" className="mt-4 rounded-xl border border-brand/30 bg-brand-soft p-4 text-sm print:hidden">
      <h2 className="font-bold">Riprendi le scelte fatte prima dell’accesso</h2>
      <p className="mt-1">Puoi riportarle in questa pagina. Sostituiranno le scelte visualizzate. La copia nell’account cambierà solo quando salvi.</p>
      <div className="mt-2 flex flex-wrap gap-x-4">
        <button type="button" className={button} onClick={() => { setState(draft); setDraft(null); }}>Usa le mie scelte</button>
        <button type="button" className={link} onClick={() => setDraft(null)}>Ignora</button>
      </div>
    </section>}
    {children}
  </Context.Provider>;
}

async function change(userId: string, key: ChecklistKey, revision: string | null, state?: ChecklistState) {
  return fetch("/api/pratiche/checklists", {
    method: state ? "PUT" : "DELETE",
    headers: { "Content-Type": "application/json", "X-Checklist-Account": userId },
    body: JSON.stringify({ ...key, revision, state }),
  });
}

export function SaveChecklist({ items }: { items: ChecklistState["items"] }) {
  const session = useChecklist();
  const router = useRouter();
  const account = session?.account;
  const [saved, setSaved] = useState(account && account !== "unavailable" ? account.saved : null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(false);
  if (!session) return null;
  const { identity, state } = session;
  const url = checklistUrl(identity);
  const access = buildLoginRedirectPath(url, (url.includes("?") ? "&" : "?") + "bozza=1");
  const dirty = JSON.stringify(saved?.state ?? emptyChecklist(identity)) !== JSON.stringify(state);

  function login() {
    try {
      sessionStorage.setItem(transferKey(identity), JSON.stringify({
        expires: Date.now() + 15 * 60_000, state: { ...state, items },
      }));
      window.location.assign(access);
    } catch {
      setError("Il browser blocca il trasferimento. Stampa la lista prima di accedere.");
    }
  }

  async function save() {
    if (!account || account === "unavailable" || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await change(account.userId, identity, saved?.revision ?? null, state);
      if (!response.ok) {
        setConflict(response.status === 409);
        setError(response.status === 401 || response.status === 403
          ? "Sessione cambiata. Verifica l’account prima di riprovare."
          : (await response.json()).error || "Salvataggio non riuscito.");
        return;
      }
      const result = await response.json();
      setSaved({ ...result, state });
      router.refresh();
    } catch {
      setError("Salvataggio non confermato. Controlla la connessione e riprova.");
    } finally { setBusy(false); }
  }

  return <div id="salva-lista" className="mt-5 scroll-mt-24 rounded-xl border border-brand/20 bg-brand-soft p-4 text-sm leading-6 print:hidden">
    <h3 className="font-bold text-ink">Riprendi da qualsiasi dispositivo</h3>
    {account && account !== "unavailable" && account.profiles.length > 1 && <p className="font-semibold wrap-anywhere">
      Profilo · {account.profiles.find(p => identity.profileId ? p.id === identity.profileId : p.isDefault)?.label}
    </p>}
    {!account ? <>
      <p>Accedi per salvare risposte e spunte. Per il passaggio le scelte restano temporaneamente in questa scheda.</p>
      <button type="button" className={button + " mt-2"} onClick={login}>Accedi per salvare la lista</button>
      {error && <a className={link + " ml-2"} href={access}>Accedi senza trasferire le scelte</a>}
    </> : account === "unavailable" ? <p>Salvataggio nell’account non disponibile. Puoi stampare la lista.</p> : <>
      <p aria-live="polite">{saved
        ? dirty ? "Modifiche da salvare nell’account." : "Lista salvata nell’account."
        : "Salva le risposte e le spunte per ritrovarle nella dashboard."}</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-4">
        {conflict ? <button className={button} type="button" onClick={() => {
          if (window.confirm("Ricaricare la copia dell’account? Le modifiche non salvate andranno perse.")) window.location.reload();
        }}>Ricarica la copia dell’account</button> :
          <button type="button" disabled={busy || (!!saved && !dirty)} className={button} onClick={save}>
            {busy ? "Salvataggio…" : saved ? "Salva modifiche" : "Salva la lista nell’account"}
          </button>}
        {saved && <a className={link} href="/dashboard#checklist">Le mie checklist</a>}
      </div>
    </>}
    {error && <p className="mt-2 text-danger-dark" role="alert">{error}</p>}
  </div>;
}

type DashboardItem = {
  key: ChecklistKey; revision: string; updatedAt: string; title: string | null;
  progress: ChecklistProgress | null;
  schedule: ChecklistSchedule | null;
};

const resumeLabels = {
  "#esito": "Rivedi esito",
  "#documenti": "Riprendi checklist",
  "#percorso": "Completa il percorso",
  "#promemoria": "Apri il promemoria",
  "#passaggi": "Vedi i passaggi",
  "#dove": "Vedi le istruzioni",
};

function ChecklistSummary({ progress, caf }: { progress: ChecklistProgress; caf: boolean }) {
  const { ready, total, groups, next } = progress;
  const complete = groups.length === 0;
  const reviewing = progress.outcome === "waiting" || progress.outcome === "done";
  const checksLeft = !reviewing && !complete && ready === total;
  const unit = caf ? (total === 1 ? "disponibile" : "disponibili") : (total === 1 ? "voce spuntata" : "voci spuntate");
  return <>
    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-medium">
      {progress.year && <b>DSU {progress.year}</b>}
      {progress.outcome && <span className="rounded-lg bg-brand-soft px-2 py-1 font-semibold text-brand-dark">Il tuo esito · {outcomeLabels[progress.outcome]}</span>}
      <span className="tabular-nums">{ready} su {total} {unit}</span>
      {checksLeft && <span className="rounded-full bg-amber-100 px-2.5 py-1 font-semibold text-amber-950">Verifiche in sospeso</span>}
      {complete && !progress.outcome && <span className="rounded-full bg-teal-50 px-2.5 py-1 font-semibold text-teal-900">Lista completata</span>}
    </div>
    {!checksLeft && <div aria-hidden="true" className="mt-2 h-1.5 overflow-hidden rounded-full bg-chip">
      <div className={complete ? "h-full bg-teal-700" : "h-full bg-brand"} style={{ width: total ? `${100 * ready / total}%` : 0 }} />
    </div>}
    <div className={`mt-4 grid gap-4 text-sm leading-5 ${complete || reviewing ? "" : "sm:grid-cols-2"}`}>
      {!complete && !reviewing && <div className="space-y-3">
        {groups.map(({ label, titles }) => <div key={label}>
          <h4 className="font-semibold">{label} ({titles.length})</h4>
          <ul className="mt-1 list-disc space-y-1 pl-5 marker:text-brand">
            {titles.slice(0, 2).map(title => <li key={title}>{title}</li>)}
          </ul>
          {titles.length > 2 && <details className="group">
            <summary className="cursor-pointer py-3 font-semibold text-brand underline underline-offset-4">
              <span className="group-open:hidden">{titles.length === 3 ? "Mostra un’altra voce" : `Mostra altre ${titles.length - 2} voci`}</span>
              <span className="hidden group-open:inline">Mostra meno</span>
              <span className="sr-only"> · {label}</span>
            </summary>
            <ul className="list-disc space-y-1 pl-5 marker:text-brand">
              {titles.slice(2).map(title => <li key={title}>{title}</li>)}
            </ul>
          </details>}
        </div>)}
      </div>}
      <div className="self-start rounded-xl bg-brand-soft p-4">
        <h4 className="font-bold text-brand-dark">Prossimo passo</h4>
        <p className="mt-1 leading-6">{next}</p>
      </div>
    </div>
  </>;
}

export function DashboardChecklists({ userId, lists, initialDay, profiles }: { profiles: FamilyProfile[]; userId: string; lists: DashboardItem[]; initialDay: string }) {
  const router = useRouter();
  const today = useRomeDay(initialDay);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  async function move(item: DashboardItem, moveTo: string) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/pratiche/checklists", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-checklist-account": userId },
        body: JSON.stringify({ ...item.key, revision: item.revision, moveTo }),
      });
      if (!response.ok) {
        setError(response.status === 409 ? "Lista cambiata o già presente nel profilo scelto. Nessuna lista sovrascritta." : "Spostamento non riuscito.");
      } else setNotice("Lista spostata in " + profiles.find(p => p.id === moveTo)?.label);
      router.refresh();
    } catch { setError("Connessione non disponibile. Riprova."); }
    finally { setBusy(false); }
  }
  async function remove(item: DashboardItem) {
    if (!window.confirm("Eliminare questa checklist dall’account su tutti i dispositivi?")) return;
    setBusy(true);
    setError("");
    try {
      const response = await change(userId, item.key, item.revision);
      if (!response.ok) setError(response.status === 409 ? "La lista è cambiata. Controllala prima di eliminarla." : "Eliminazione non riuscita.");
      router.refresh();
    } catch { setError("Connessione non disponibile. Riprova."); }
    finally { setBusy(false); }
  }
  if (!lists.length) return null;
  return <section id="checklist" aria-labelledby="checklist-title" className="scroll-mt-24">
    <h2 id="checklist-title" className="text-xl font-bold text-ink">Le mie checklist</h2>
    {error && <p role="alert" className="mt-2 text-danger-dark">{error}</p>}
    <p role="status" className="text-sm font-bold text-brand-dark wrap-anywhere">{notice}</p>
    <ul className="mt-3 space-y-4">
      {lists.map((item) => <li key={item.revision} id={listAnchor(item.key)} tabIndex={-1} className="scroll-mt-24 rounded-2xl border border-line bg-white p-4 wrap-anywhere text-ink target:border-brand sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h3 className="text-lg font-bold">{item.title ?? "Guida non più disponibile"}</h3>
          <p className="text-sm text-muted">Salvata il <time dateTime={item.updatedAt}>{new Date(item.updatedAt).toLocaleString("it-IT", {
            dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Rome",
          })}</time></p>
        </div>
        {profiles.length > 1 && <details className="text-sm">
          <summary className="min-h-11 cursor-pointer py-3 font-semibold text-brand">Sposta la lista</summary>
          <p>Le spunte, le risposte e i promemoria seguiranno la lista.</p>
          <form className="mt-2 flex gap-2" onSubmit={event => {
            event.preventDefault();
            void move(item, String(new FormData(event.currentTarget).get("moveTo")));
          }}>
            <select name="moveTo" required defaultValue="" aria-label="Profilo di destinazione"
              className="min-h-11 min-w-0 flex-1 truncate rounded-lg border border-line px-2 text-base">
              <option value="" disabled>Scegli profilo</option>
              {profiles.filter(p => item.key.profileId ? p.id !== item.key.profileId : !p.isDefault)
                .map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
            <button type="submit" className={button} disabled={busy}>Sposta</button>
          </form>
        </details>}
        <ChecklistDates item={item} userId={userId} today={today} editable={!!item.progress} />
        {item.progress ? <ChecklistSummary progress={item.progress} caf={item.key.mode === "caf"} />
          : <p className="mt-2 text-sm text-muted">{item.title ? "Versione non più compatibile. " : ""}Cerca una guida aggiornata per preparare una nuova lista.</p>}
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          {item.progress ? <>
            <a href={checklistUrl(item.key) + item.progress.target} className={button}>{resumeLabels[item.progress.target]}</a>
            {item.progress.target !== "#documenti" && <a className={link} href={checklistUrl(item.key) + "#documenti"}>Rivedi lista</a>}
          </> : <Link className={link} href="/guide" prefetch={false}>Sfoglia le guide</Link>}
          <button type="button" className="ml-auto min-h-11 font-semibold text-danger-dark underline underline-offset-4" onClick={() => remove(item)} disabled={busy}>
            Elimina<span className="sr-only"> {item.title ?? "lista non disponibile"}</span>
          </button>
        </div>
      </li>)}
    </ul>
  </section>;
}
