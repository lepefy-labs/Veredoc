"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { deliveryHours, type ChecklistEmailSettings } from "@/lib/notifications/checklist-email";

export default function ChecklistEmailForm({ userId, initial, verified, active }: {
  userId: string; initial: ChecklistEmailSettings; verified: boolean; active: boolean;
}) {
  const router = useRouter();
  const [saved, setSaved] = useState(initial);
  const [value, setValue] = useState(initial);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const enabled = value.weekly || value.deadlines || value.reminders;
  const dirty = saved.weekly !== value.weekly || saved.documents !== value.documents || saved.deadlines !== value.deadlines || saved.reminders !== value.reminders || saved.hour !== value.hour;

  function edit(changes: Partial<ChecklistEmailSettings>) {
    setValue({ ...value, ...changes });
    setError("");
    setNotice("");
  }

  async function save(next: ChecklistEmailSettings) {
    setPending(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/account/checklist-email", {
        method: "PUT",
        headers: { "Content-Type": "application/json", "X-Checklist-Account": userId },
        body: JSON.stringify(next),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error ?? "Preferenze non salvate. Riprova.");
        return;
      }
      const updated = { ...next, revision: result.revision };
      setSaved(updated);
      setValue(updated);
      setNotice(next.weekly || next.deadlines || next.reminders ? "Preferenze email salvate." : "Email dello scadenzario disattivate.");
      router.refresh();
    } catch {
      setError("Salvataggio non confermato. Controlla la connessione e ricarica la pagina.");
    } finally { setPending(false); }
  }

  return <form className="space-y-3 border-t border-line pt-4 text-sm text-ink" onSubmit={event => {
    event.preventDefault();
    if (dirty && !pending) void save(value);
  }}>
    <fieldset disabled={pending || !verified} className="min-w-0">
      <legend className="text-base font-bold">Email dello scadenzario</legend>
      <p className="mt-1 leading-6">Scegli gli avvisi per le checklist. Puoi includere anche le date salvate dai documenti. Inviamo al massimo un’email al giorno, con i conteggi e un link alla dashboard. I dettagli restano nel tuo account.</p>
      {!verified && <p className="mt-2 rounded-lg bg-amber-50 p-3 text-amber-950">
        <a href="#accesso" className="font-semibold underline">Conferma l’indirizzo email</a> per attivare gli avvisi.
      </p>}
      {!active && <p className="mt-2 rounded-lg bg-page p-3">Invii al momento sospesi. Le preferenze salvate saranno valide quando il servizio sarà attivo.</p>}
      <div className="mt-3 space-y-2">
        {(["deadlines", "reminders", "weekly", "documents"] as const).map(key => (
          <label key={key} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-line p-3 font-semibold has-checked:border-brand has-checked:bg-brand-soft has-disabled:cursor-default">
            <input type="checkbox" className="size-5 shrink-0 accent-brand" checked={value[key]} onChange={event => edit({ [key]: event.target.checked })} />
            {key === "deadlines" ? "Il giorno della scadenza" : key === "reminders" ? "Il giorno del promemoria"
              : key === "weekly" ? "Ogni lunedì, tutte le scadenze e i promemoria fino a domenica"
              : "Includi i documenti negli avvisi selezionati"}
          </label>
        ))}
      </div>
      {!enabled && value.documents && <p className="mt-2">Seleziona almeno un avviso per ricevere email.</p>}
      {enabled && <label className="mt-3 block font-semibold">Orario di invio (ora italiana)
        <select className="mt-1 block min-h-11 w-full rounded-lg border border-muted bg-white px-3 text-base font-normal" value={value.hour}
          onChange={event => edit({ hour: Number(event.target.value) })}>
          {deliveryHours.map(hour => <option key={hour} value={hour}>Dalle {String(hour).padStart(2, "0")}:00</option>)}
        </select>
      </label>}
    </fieldset>
    <p className="leading-5 text-muted">Le date aggiunte dopo il riepilogo di oggi restano visibili nella dashboard. Disattivare le email lascia invariate le date salvate.</p>
    <div className="flex flex-wrap gap-2">
      {verified && <button type="submit" className="min-h-11 rounded-lg bg-brand px-4 font-semibold text-white disabled:opacity-60" disabled={!dirty || pending}>
        {pending ? "Salvataggio…" : "Salva preferenze"}
      </button>}
      {(saved.weekly || saved.deadlines || saved.reminders || saved.documents) && <button type="button" className="min-h-11 font-semibold text-brand underline underline-offset-4" disabled={pending}
        onClick={() => save({ ...saved, documents: false, weekly: false, deadlines: false, reminders: false })}>Disattiva email dello scadenzario</button>}
    </div>
    {notice && <p role="status" className="font-semibold text-teal-900">{notice}</p>}
    {error && <p role="alert" className="text-danger-dark">{error}</p>}
  </form>;
}
