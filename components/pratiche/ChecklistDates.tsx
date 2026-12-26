"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { DocumentDates } from "@/lib/dashboard/agenda";
import { beforeDeadline, calendarDate, reminderKinds, scheduleEvents, todayInRome, type ChecklistSchedule } from "@/lib/pratiche/checklist-schedule";
import type { ChecklistKey } from "@/lib/pratiche/checklist-state";

export type DatedList = {
  key: ChecklistKey;
  title: string | null;
  schedule: ChecklistSchedule | null;
  revision: string;
};

const link = "inline-flex min-h-11 items-center gap-2 font-semibold text-brand underline underline-offset-4";
const field = "mt-1 block min-h-11 w-full min-w-0 rounded-lg border border-muted bg-white px-2 text-base font-normal text-ink";

export function useRomeDay(initial: string) {
  const [day, setDay] = useState(initial);
  useEffect(() => {
    const refresh = () => setDay(todayInRome());
    const timer = window.setInterval(refresh, 60_000);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  return day;
}

type DateEvent = ReturnType<typeof scheduleEvents>[number];

export function DateLabel({ event }: { event: DateEvent }) {
  const { days, day, reminder } = event;
  const timing = days < 0 ? (reminder ? "Da ricordare" : "Scaduta")
    : days === 0 ? "Oggi" : days === 1 ? "Domani" : days <= 7 ? `Tra ${days} giorni` : "";
  const color = days < 0 && !reminder ? "bg-red-50 text-danger-dark"
    : days <= 1 ? "bg-amber-100 text-amber-950" : "bg-brand-soft text-brand-dark";
  return <time dateTime={day} className={`inline-block rounded-lg px-2 py-1 text-sm font-semibold ${color}`}>
    {timing && timing + " · "}{calendarDate(day)}
  </time>;
}

export function listAnchor(key: ChecklistKey) {
  return `lista-${key.edition}-${key.mode}`;
}

export function ChecklistDates({ item, userId, today, editable }: {
  item: DatedList | DocumentDates; userId: string; today: string; editable: boolean;
}) {
  const { schedule } = item;
  const doc = "id" in item ? item : null;
  const initialDue = schedule?.due ?? (!schedule ? doc?.suggested ?? "" : "");
  const [confirmed, setConfirmed] = useState(false);
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [due, setDue] = useState(initialDue);
  const [remind, setRemind] = useState(schedule?.remind ?? "");
  const defaultKind = doc ? "document" : "prepare";
  const [kind, setKind] = useState<keyof typeof reminderKinds>(schedule?.kind ?? defaultKind);
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(false);
  const [busy, start] = useTransition();
  const invalid = !!due && remind > due;
  const shortcuts = [1, 3, 7, 15].map(days => ({ days, day: beforeDeadline(due, days) })).filter(option => option.day >= today);
  const verify = doc?.uncertain && due !== schedule?.due && due && !confirmed;
  const tomorrow = beforeDeadline(today, -1);
  const dirty = due !== (schedule?.due ?? "") || remind !== (schedule?.remind ?? "") || (!!remind && kind !== schedule?.kind);

  function cancel() {
    setDue(initialDue);
    setConfirmed(false);
    setRemind(schedule?.remind ?? "");
    setKind(schedule?.kind ?? defaultKind);
    setError("");
    setEditing(false);
  }

  function save(next: ChecklistSchedule | null) {
    if (busy || conflict) return;
    setError("");
    start(async () => {
      try {
        const response = await fetch(doc ? "/api/agenda" : "/api/pratiche/checklists", {
          method: "PATCH",
          headers: { "Content-Type": "application/json", "X-Checklist-Account": userId },
          body: JSON.stringify({ ...("key" in item ? item.key : { id: item.id, confirmed }), revision: item.revision, schedule: next }),
        });
        if (response.status === 409) {
          setConflict(true);
          setError("La voce è cambiata su un altro dispositivo. Ricarica prima di modificare le date.");
        } else if (!response.ok) {
          setError(response.status === 401 || response.status === 403
            ? "Verifica l’account e ricarica la pagina." : "Date non salvate. Controlla le date e riprova.");
        } else {
          if (doc) {
            window.location.hash = next ? "date-agenda" : "date-documenti";
            setEditing(false);
          }
          router.refresh();
        }
      } catch {
        setError("Salvataggio non confermato. Controlla la connessione e riprova.");
      }
    });
  }

  return <div className="mt-2 text-sm">
    {schedule?.done ? <p className="font-semibold text-teal-900">Completata · {calendarDate(schedule.due ?? schedule.remind!)}</p> : schedule && <div className="space-y-1.5 pt-1">
      {scheduleEvents(schedule, today).map(event => <p key={event.label} className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-medium">{event.reminder && "Promemoria · "}{event.label}</span>
        <DateLabel event={event} />
      </p>)}
    </div>}
    {editable && !editing && <div className="flex flex-wrap gap-x-4">
      {schedule && <button type="button" className={link} disabled={busy || conflict}
        onClick={() => save(schedule.done ? { due: schedule.due, remind: schedule.remind, kind: schedule.kind } : { ...schedule, done: true })}>
        {schedule.done ? "Riapri date" : "Segna come completata"}
      </button>}
      {!schedule && doc?.suggested && !doc.uncertain && <button type="button" className={link} disabled={busy || conflict}
        onClick={() => save({ due: doc.suggested, remind: null, kind: null })}>Aggiungi allo scadenzario</button>}
      {!schedule?.done && <button type="button" className={link} disabled={busy} onClick={() => setEditing(true)}>
        <svg aria-hidden="true" className="size-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 11h18M9 16h6"/>
        </svg>
        {schedule ? "Modifica date" : doc?.uncertain ? "Verifica e aggiungi" : "Aggiungi scadenza o promemoria"}
      </button>}
      {!schedule?.done && schedule?.remind && schedule.remind <= today && (!schedule.due || tomorrow <= schedule.due) &&
        <button type="button" className={link} disabled={busy || conflict} onClick={() => save({ ...schedule, remind: tomorrow })}>Posticipa a domani</button>}
      {!schedule?.done && schedule?.remind && schedule.remind <= today && <button type="button" className={link} disabled={busy || conflict}
        onClick={() => {
          if (window.confirm("Rimuovere il promemoria? L’eventuale scadenza resta salvata.")) {
            save(schedule.due ? { due: schedule.due, remind: null, kind: null } : null);
          }
        }}>Rimuovi promemoria</button>}
    </div>}
    {editing && <form className="mt-3 rounded-xl bg-page p-3 sm:p-4" onSubmit={event => {
      event.preventDefault();
      if (!invalid && !verify && dirty) save(due || remind ? { due: due || null, remind: remind || null, kind: remind ? kind : null } : null);
    }}>
      <fieldset disabled={busy} className="min-w-0">
        <legend className="font-bold">Date personali</legend>
        <p className="mt-1 leading-5">Puoi indicare anche una sola data. Le date seguono l’ora italiana. Per ricevere un riepilogo, salva le date e attiva le email nell’account.{doc && " Seleziona anche “Includi i documenti”."}</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="min-w-0 font-semibold">Scadenza
            <input type="date" min="1000-01-01" max="9999-12-31" className={field} value={due} onChange={event => { setDue(event.target.value); setConfirmed(false); }} />
          </label>
          <label className="min-w-0 font-semibold">Data del promemoria
            <input type="date" min="1000-01-01" max="9999-12-31" className={field} value={remind} aria-invalid={invalid} onChange={event => setRemind(event.target.value)} />
          </label>
        </div>
        {doc?.uncertain && due !== schedule?.due && due && <label className="mt-3 flex items-center gap-2 rounded-lg bg-amber-50 p-3 text-amber-950">
          <input type="checkbox" className="size-5 shrink-0" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} />
          Ho controllato la scadenza sul documento
        </label>}
        {shortcuts.length > 0 && <div className="mt-2 flex flex-wrap items-center gap-x-3">
          <span>Ricordami</span>
          {shortcuts.map(({ day, days }) => <button key={days} className={link} type="button" onClick={() => setRemind(day)}>
            {days === 1 ? "1 giorno prima" : `${days} giorni prima`}
          </button>)}
        </div>}
        {invalid && <p role="alert" className="mt-2 text-danger-dark">Scegli un promemoria entro la scadenza.</p>}
        {remind && <label className="mt-3 block font-semibold">Cosa vuoi ricordare?
          <select className={field} value={kind} onChange={event => setKind(event.target.value as keyof typeof reminderKinds)}>
            {Object.entries(reminderKinds).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
          <button type="submit" className="min-h-11 rounded-lg bg-brand px-4 font-semibold text-white disabled:opacity-60" disabled={!dirty || !!verify || invalid || conflict}>
            {busy ? "Salvataggio…" : due || remind || !schedule ? "Salva date" : "Rimuovi date"}
          </button>
          <button type="button" className={link} onClick={cancel}>Annulla</button>
          {schedule && <button type="button" className={link} onClick={() => { setDue(""); setRemind(""); }}>Svuota date</button>}
        </div>
      </fieldset>
    </form>}
    {error && <p role="alert" className="mt-2 text-danger-dark">{error}</p>}
    {conflict && <button type="button" className={link} onClick={() => router.refresh()}>Ricarica la dashboard</button>}
  </div>;
}
