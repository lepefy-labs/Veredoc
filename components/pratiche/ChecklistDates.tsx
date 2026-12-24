"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { agendaWindow, beforeDeadline, calendarDate, reminderKinds, scheduleEvents, todayInRome, type ChecklistSchedule } from "@/lib/pratiche/checklist-schedule";
import type { ChecklistKey } from "@/lib/pratiche/checklist-state";

type DatedList = {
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

function DateLabel({ event }: { event: DateEvent }) {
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

export function ChecklistAgenda({ lists, today }: { lists: DatedList[]; today: string }) {
  const events = lists.flatMap(item => item.schedule
    ? scheduleEvents(item.schedule, today).map(event => ({ ...event, item })) : []);
  if (!events.length) return null;
  const { visible, remaining } = agendaWindow(events);
  function rows(entries: typeof events) {
    return <ul className="divide-y divide-line">
      {entries.map(event => <li key={event.item.revision + event.label}>
        <a href={"#" + listAnchor(event.item.key)}
          className="grid items-center gap-2 rounded-lg py-3 text-sm hover:bg-page focus-visible:outline-2 focus-visible:outline-brand sm:grid-cols-[13rem_1fr_auto]">
          <span><DateLabel event={event} /></span>
          <span className="wrap-anywhere"><strong className="block">{event.reminder && "Promemoria · "}{event.label}</strong>{event.item.title ?? "Guida non più disponibile"}</span>
          <span aria-hidden="true" className="hidden text-lg text-brand sm:block">↓</span>
        </a>
      </li>)}
    </ul>;
  }
  return <section aria-label="Scadenze e promemoria" className="mb-6 rounded-2xl border border-line bg-white px-4 py-2 text-ink sm:px-5">
    <h2 className="pt-2 text-xl font-bold">Scadenze e promemoria</h2>
    <Link href="/account#notifiche" prefetch={false} className={link + " text-sm"}>Gestisci le email delle checklist</Link>
    {rows(visible)}
    {remaining.length > 0 && <details className="group border-t border-line">
      <summary className="cursor-pointer py-3 text-sm font-semibold text-brand">
        <span className="group-open:hidden">Altre date ({remaining.length})</span>
        <span className="hidden group-open:inline">Mostra meno</span>
      </summary>
      {rows(remaining)}
    </details>}
  </section>;
}

export function ChecklistDates({ item, userId, today, editable }: {
  item: DatedList; userId: string; today: string; editable: boolean;
}) {
  const { schedule } = item;
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [due, setDue] = useState(schedule?.due ?? "");
  const [remind, setRemind] = useState(schedule?.remind ?? "");
  const [kind, setKind] = useState<keyof typeof reminderKinds>(schedule?.kind ?? "prepare");
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(false);
  const [busy, start] = useTransition();
  const invalid = !!due && remind > due;
  const shortcuts = [1, 3, 7].map(days => ({ days, day: beforeDeadline(due, days) })).filter(option => option.day >= today);
  const dirty = due !== (schedule?.due ?? "") || remind !== (schedule?.remind ?? "") || (!!remind && kind !== schedule?.kind);

  function cancel() {
    setDue(schedule?.due ?? "");
    setRemind(schedule?.remind ?? "");
    setKind(schedule?.kind ?? "prepare");
    setError("");
    setEditing(false);
  }

  function save(next: ChecklistSchedule | null) {
    if (busy || conflict) return;
    setError("");
    start(async () => {
      try {
        const response = await fetch("/api/pratiche/checklists", {
          method: "PATCH",
          headers: { "Content-Type": "application/json", "X-Checklist-Account": userId },
          body: JSON.stringify({ ...item.key, revision: item.revision, schedule: next }),
        });
        if (response.status === 409) {
          setConflict(true);
          setError("Questa lista è cambiata su un altro dispositivo. Ricarica prima di modificare le date.");
        } else if (!response.ok) {
          setError(response.status === 401 || response.status === 403
            ? "Verifica l’account e ricarica la pagina." : "Date non salvate. Controlla la lista e riprova.");
        } else {
          router.refresh();
        }
      } catch {
        setError("Salvataggio non confermato. Controlla la connessione e riprova.");
      }
    });
  }

  return <div className="mt-2 text-sm">
    {schedule && <div className="space-y-1.5 pt-1">
      {scheduleEvents(schedule, today).map(event => <p key={event.label} className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-medium">{event.reminder && "Promemoria · "}{event.label}</span>
        <DateLabel event={event} />
      </p>)}
    </div>}
    {editable && !editing && <div className="flex flex-wrap gap-x-4">
      <button type="button" className={link} disabled={busy} onClick={() => setEditing(true)}>
        <svg aria-hidden="true" className="size-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 11h18M9 16h6"/>
        </svg>
        {schedule ? "Modifica date" : "Aggiungi scadenza o promemoria"}
      </button>
      {schedule?.remind && schedule.remind <= today && <button type="button" className={link} disabled={busy || conflict}
        onClick={() => {
          if (window.confirm("Rimuovere il promemoria? La checklist e l’eventuale scadenza restano salvate.")) {
            save(schedule.due ? { due: schedule.due, remind: null, kind: null } : null);
          }
        }}>Rimuovi promemoria</button>}
    </div>}
    {editing && <form className="mt-3 rounded-xl bg-page p-3 sm:p-4" onSubmit={event => {
      event.preventDefault();
      if (!invalid && dirty) save(due || remind ? { due: due || null, remind: remind || null, kind: remind ? kind : null } : null);
    }}>
      <fieldset disabled={busy} className="min-w-0">
        <legend className="font-bold">Date personali</legend>
        <p className="mt-1 leading-5">Puoi indicare anche una sola data. Le date seguono l’ora italiana. Per ricevere un riepilogo, salva le date e attiva le email nell’account.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="min-w-0 font-semibold">Scadenza
            <input type="date" min="1000-01-01" max="9999-12-31" className={field} value={due} onChange={event => setDue(event.target.value)} />
          </label>
          <label className="min-w-0 font-semibold">Data del promemoria
            <input type="date" min="1000-01-01" max="9999-12-31" className={field} value={remind} aria-invalid={invalid} onChange={event => setRemind(event.target.value)} />
          </label>
        </div>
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
          <button type="submit" className="min-h-11 rounded-lg bg-brand px-4 font-semibold text-white disabled:opacity-60" disabled={!dirty || invalid || conflict}>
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
