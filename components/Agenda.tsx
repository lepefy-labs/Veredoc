"use client";

import { useState } from "react";
import { ChecklistDates, DateLabel, listAnchor, useRomeDay, type DatedList } from "./pratiche/ChecklistDates";
import { calendarFile, monthGrid, type DocumentDates } from "@/lib/dashboard/agenda";
import { agendaWindow, calendarDate, scheduleEvents } from "@/lib/pratiche/checklist-schedule";

const action = "inline-flex min-h-11 items-center justify-center rounded-lg px-3 text-sm font-semibold text-brand hover:bg-brand-soft focus-visible:outline-2 focus-visible:outline-brand";
const monthName = new Intl.DateTimeFormat("it-IT", { month: "long", year: "numeric", timeZone: "UTC" });
const modes = ["Elenco", "Mese", "Completate"] as const;

export default function Agenda({ userId, lists, documents, initialDay, profileId }: {
  profileId?: string;
  userId: string; lists: DatedList[]; documents: DocumentDates[]; initialDay: string;
}) {
  const today = useRomeDay(initialDay);
  const [mode, setMode] = useState<typeof modes[number]>("Elenco");
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState("");
  const [filter, setFilter] = useState<"late" | "soon" | null>(null);
  const [all, setAll] = useState(false);
  const entries = [...lists, ...documents].flatMap(item => {
    const schedule = item.schedule;
    if (!schedule) return [];
    const anchor = "id" in item ? "documento-" + item.id : listAnchor(item.key);
    const title = item.title ?? "Guida non più disponibile";
    return scheduleEvents(schedule, today).map(event => ({
      ...event, anchor, title, done: schedule.done, id: anchor + (event.reminder ? "-remind" : "-due"),
    }));
  }).sort((a, b) => a.days - b.days);
  const active = entries.filter(event => !event.done);
  const overdue = active.filter(event => !event.reminder && event.days < 0).length;
  const upcoming = active.filter(event => event.days >= 0 && event.days < 7).length;
  const completed = entries.filter(event => event.done).reverse();
  const monthly = active.filter(event => selected ? event.day === selected : event.day.startsWith(month));
  const filtered = filter === "late" ? active.filter(e => !e.reminder && e.days < 0)
    : filter === "soon" ? active.filter(e => e.days >= 0 && e.days < 7) : active;
  const visible = mode === "Mese" ? monthly : mode === "Completate" ? completed : filtered;
  const shown = all || mode !== "Elenco" || visible.length <= 5 ? visible : agendaWindow(visible).visible;
  const pending = documents.filter(doc => !doc.schedule && (doc.suggested || doc.uncertain));
  const scheduled = documents.filter(doc => doc.schedule);
  const manual = documents.filter(doc => !doc.schedule && !doc.suggested && !doc.uncertain);

  function move(delta: number) {
    const date = new Date(month + "-01");
    date.setUTCMonth(date.getUTCMonth() + delta);
    setMonth(delta ? date.toISOString().slice(0, 7) : today.slice(0, 7));
    setSelected("");
  }

  function download() {
    const url = URL.createObjectURL(new Blob([calendarFile(active, new Date())], { type: "text/calendar;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "veredoc.ics";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function documentCard(doc: DocumentDates) {
    return <article id={"documento-" + doc.id} key={doc.id + doc.revision} tabIndex={-1}
      className="scroll-mt-24 rounded-xl border border-line bg-white p-3 text-sm wrap-anywhere target:border-brand target:ring-2 target:ring-brand-soft">
      <a className="font-semibold underline underline-offset-4" href={"/analyze?id=" + encodeURIComponent(doc.id)}>{doc.title}</a>
      {doc.outcome && <p className="mt-1 font-semibold text-pine">La tua verifica · {doc.outcome}</p>}
      {!doc.schedule && (doc.uncertain ? <p className="mt-2 font-semibold text-amber-900">Da verificare sul documento{doc.suggested && " · " + calendarDate(doc.suggested)}</p>
        : doc.suggested && <p className="mt-2">Scadenza rilevata · <strong>{calendarDate(doc.suggested)}</strong></p>)}
      {doc.schedule?.due && doc.uncertain && <p className="mt-2 text-amber-900">L’analisi segnala una data incerta. Resta valida la tua data salvata.</p>}
      {doc.schedule?.due && doc.suggested && doc.schedule.due !== doc.suggested &&
        <p className="mt-2 text-amber-900">La data salvata è diversa da quella dell’analisi ({calendarDate(doc.suggested)}).</p>}
      <ChecklistDates item={doc} userId={userId} today={today} editable />
    </article>;
  }

  return <section id="scadenzario" aria-label="Scadenzario" className="scroll-mt-24 overflow-hidden rounded-2xl border border-line bg-white text-ink">
    <div className="flex flex-wrap items-center justify-between gap-2 bg-brand-soft px-4 py-4 sm:px-5">
      <div>
        <h2 className="text-xl font-bold">Scadenzario</h2>
        <p className="mt-1 text-sm">Oggi · {calendarDate(today)} · Ora italiana</p>
      </div>
      <a href="/account#notifiche" className={action + " bg-white"}>Gestisci avvisi email</a>
    </div>
    <div className="p-4 sm:p-5">
      {entries.length > 0 && <>
        <div className="grid gap-2 text-sm grid-flow-col auto-cols-fr">
          {[[overdue, "Scadute", "text-danger-dark"], [upcoming, "Nei prossimi 7 giorni", "text-brand"], [pending.length, "Proposte", "text-ink"]].map(([count, label, color], i) => i === 2 && !pending.length ? null :
            <a key={label} href={i === 2 ? "#date-documenti" : "#date-agenda"}
              onClick={() => { setMode("Elenco"); setFilter(i === 0 ? "late" : i === 1 ? "soon" : null); setAll(true); }}
              className="rounded-xl border border-line p-2 hover:bg-page sm:p-3">
              <strong className={"block text-2xl " + color}>{count}</strong>{label}
            </a>)}
        </div>
        <div id="date-agenda" className="mt-4 flex scroll-mt-24 flex-wrap gap-1">
          {modes.map(name => <button key={name} aria-pressed={mode === name}
            onClick={() => { setMode(name); setFilter(null); setAll(false); }} className={action + " aria-pressed:bg-brand aria-pressed:text-white"}>{name}</button>)}
        </div>
        {filter && <button className={action} onClick={() => setFilter(null)}>{filter === "late" ? "Scadute" : "Prossimi 7 giorni"} · Rimuovi filtro ×</button>}
        {mode === "Mese" && <div className="mt-3 rounded-xl border border-line p-2">
          <div className="flex flex-wrap items-center justify-between">
            <button className={action} aria-label="Mese precedente" disabled={month === "1000-01"} onClick={() => move(-1)}>←</button>
            <strong aria-live="polite" className="capitalize">{monthName.format(new Date(month + "-01"))}</strong>
            <button className={action} aria-label="Mese successivo" disabled={month === "9999-12"} onClick={() => move(1)}>→</button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-sm">
            {["Lu","Ma","Me","Gi","Ve","Sa","Do"].map(label => <span className="py-2 text-muted" key={label}>{label}</span>)}
            {monthGrid(month).map((day, i) => {
              if (!day) return <span key={i}/>;
              const count = active.filter(event => event.day === day).length;
              return <button key={day} aria-label={calendarDate(day) + " · " + count + " eventi"} aria-pressed={selected === day}
                aria-current={day === today ? "date" : undefined} onClick={() => setSelected(selected === day ? "" : day)}
                className={"min-h-11 rounded-lg aria-current:ring-1 aria-current:ring-brand aria-pressed:bg-brand aria-pressed:text-white " + (count ? "bg-brand-soft font-bold text-brand-dark" : "hover:bg-page")}>
                {Number(day.slice(-2))}{count > 0 && <span className="mx-auto mt-1 block size-1.5 rounded-full bg-current"/>}
              </button>;
            })}
          </div>
          <button className={action} onClick={() => move(0)}>Questo mese</button>
          {selected && <button className={action} onClick={() => setSelected("")}>Tutto il mese</button>}
        </div>}
        <section aria-label="Scadenze e promemoria" aria-live="polite">
          {!visible.length && <p className="py-4 text-sm text-muted">{mode === "Completate" ? "Nessuna data completata." : "Nessuna data in programma per questo periodo."}</p>}
          <ul className="divide-y divide-line">
            {shown.map(event => <li key={event.id}>
              <a href={"#" + event.anchor} className="grid items-center gap-2 rounded-lg py-3 text-sm hover:bg-page sm:grid-cols-[13rem_1fr_auto]">
                <span>{event.done ? "Completata · " + calendarDate(event.day) : <DateLabel event={event}/>}</span>
                <span className="wrap-anywhere"><strong className="block">{event.reminder && "Promemoria · "}{event.label}</strong>{event.title}</span>
                <span aria-hidden="true" className="hidden text-brand sm:block">↓</span>
              </a>
            </li>)}
          </ul>
          {mode === "Elenco" && visible.length > 5 && <button className={action} onClick={() => setAll(!all)}>{all ? "Mostra meno" : "Mostra tutte le date (" + visible.length + ")"}</button>}
        </section>
      </>}
      {!entries.length && <p className="text-sm leading-6 text-muted">Aggiungi una data da una checklist salvata o da un documento analizzato.</p>}
      {active.length > 0 && <details className="mt-2 text-sm">
        <summary className="cursor-pointer py-3 font-semibold text-brand">Esporta in Google Calendar o Apple Calendar</summary>
        <p>Importa il file .ics nel calendario. Contiene tutte le date attive con titoli generici. Le modifiche successive non si sincronizzano.</p>
        <button className={action} onClick={download}>Scarica calendario (.ics)</button>
      </details>}
    </div>
    {documents.length > 0 && <div id="date-documenti" className="scroll-mt-24 space-y-3 border-t border-line bg-page p-4 sm:p-5">
      <h3 className="font-bold">Date dai documenti</h3>
      {pending.length > 0 && <p className="text-sm">Controlla le proposte. Solo le date salvate entrano nello scadenzario.</p>}
      {pending.slice(0, 3).map(documentCard)}
      {pending.length > 3 && <details className="space-y-2">
        <summary className="cursor-pointer py-3 text-sm font-semibold text-brand">Altre proposte ({pending.length - 3})</summary>
        {pending.slice(3).map(documentCard)}
      </details>}
      {!pending.length && <p className="text-sm text-muted">Nessuna nuova data rilevata. <a className="font-semibold text-brand underline" href={profileId ? "/analyze?profile=" + encodeURIComponent(profileId) : "/analyze"}>Analizza un documento</a></p>}
      {([[scheduled, "Date salvate"], [manual, "Aggiungi una data manualmente"]] as const).map(([rows, title]) => {
        if (!rows.length) return null;
        return <details key={String(title)} className="space-y-2">
          <summary className="cursor-pointer py-3 text-sm font-semibold text-brand">{String(title)} ({rows.length})</summary>
          {rows.map(documentCard)}
        </details>;
      })}
    </div>}
  </section>;
}
