"use client";

import { useState } from "react";
import { fieldValue, parseInput, reviewFields, reviewIssues } from "@/lib/ai/review";
import { readLines } from "@/lib/ai/read-lines";

function display(value: unknown) {
  return typeof value === "number" ? String(value).replace(".", ",") : typeof value === "string" ? value : "";
}

type Props = {
  id: string;
  type: string;
  updatedAt: string;
  data: Record<string, unknown>;
  original?: Record<string, unknown> | null;
  onSaved: () => void;
};

export default function ReviewExtraction({ id, type, updatedAt, data, original, onSaved }: Props) {
  const [open, setOpen] = useState(false);
  const [changes, setChanges] = useState<Record<string, string>>({});
  const [lines, setLines] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const fields = reviewFields(type);
  const issues = reviewIssues(type, data);
  const flagged = fields.filter((f) => issues[f.key]);
  const edited = fields.filter((f) => Array.isArray(data.correzioni) && data.correzioni.includes(f.key));
  const invalid = fields.filter((f) => f.key in changes && parseInput(f, changes[f.key]) === undefined);
  const suggestions = readLines(type, lines);
  function change(key: string, value: string) {
    setError("");
    setChanges((prev) => ({ ...prev, [key]: value }));
  }
  async function save() {
    if (saving || invalid.length || !Object.keys(changes).length) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/documents/" + id, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ updatedAt, changes }), signal: AbortSignal.timeout(30000),
      });
      if (!res.ok) {
        setError((await res.json()).error || "Salvataggio non riuscito.");
        return;
      }
      setOpen(false);
      setChanges({});
      setLines("");
      onSaved();
    } catch {
      setError("Non ho ricevuto conferma. Ricarica il report per controllare i dati salvati.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section id="controllo-dati" aria-label="Controllo dei dati" className={"scroll-mt-24 mb-5 rounded-2xl border p-4 text-sm leading-6 wrap-anywhere sm:p-5 " +
      (flagged.length ? "border-amber-300 bg-amber-50 text-amber-950" : "border-line bg-white text-ink")}>
      {typeof data.righe_incomplete === "number" && data.righe_incomplete > 0 &&
        <p>Voci di dettaglio escluse perché incomplete · {data.righe_incomplete}. Verifica le singole righe sul documento.</p>}
      {flagged.length > 0 && <>
        <h2 className="font-semibold text-base">Dati da verificare sul documento</h2>
        <p>{flagged.map((f) => f.label).join(" · ")}</p>
        {[...new Set(flagged.map((f) => issues[f.key]).filter((s) => s !== "Dato mancante"))].map((s) => <p key={s}>{s}</p>)}
      </>}
      {edited.length > 0 && <p className="font-medium">Dati modificati da te · {edited.map((f) => f.label).join(" · ")}</p>}
      <button type="button" className="min-h-11 font-semibold text-brand underline underline-offset-4"
        disabled={saving} aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? "Chiudi il controllo" : "Controlla e correggi i dati"}
      </button>
      {open && <fieldset disabled={saving} className="mt-2 min-w-0 space-y-4 text-ink">
        <p>Ricopia solo ciò che trovi sul documento. Usa la virgola per i decimali. Lascia vuoti i dati che non conosci. Le modifiche aggiornano il report e i confronti. Il file originale resta invariato.</p>
        <details className="rounded-xl border border-line bg-white px-3">
          <summary className="cursor-pointer py-3 font-semibold">Leggi alcune righe dal PDF</summary>
          <p>{type === "BUSTA_PAGA"
            ? "Per due totali affiancati, includi le intestazioni nello stesso ordine del cedolino. Puoi aggiungere la retribuzione lorda del mese e l’INPS dipendente."
            : type === "BOLLETTA_GAS" ? "Puoi incollare le due righe di vendita con il prezzo per Smc o per mese e l’importo finale in euro."
            : fields.some((f) => f.key === "materia_energia.quota_fissa_eur") && "Puoi aggiungere la quota fissa di vendita del periodo."} Incolla solo le righe con l’etichetta e l’importo, senza dati personali. Il testo resta nel browser. Scegli i valori suggeriti e controllali prima di salvare.</p>
          <textarea aria-label="Righe del documento" className="my-2 w-full rounded-lg border border-line p-2 text-base" rows={3}
            value={lines} maxLength={12000} onChange={(e) => setLines(e.target.value)}
            placeholder={type === "BUSTA_PAGA" ? "Trattenute | Competenze\nTotali del mese | 350,00 | 1.800,72" : "Totale da pagare 86,20 €"} />
          {lines && <div aria-live="polite" className="mb-3">
            {suggestions.ambiguous.length > 0 && <p>Valori discordanti o incompleti. Ricopia a mano le voci dubbie.</p>}
            {!Object.keys(suggestions.values).length && <p>Nessun valore univoco riconosciuto. Puoi inserirlo a mano.</p>}
            {fields.filter((f) => f.key in suggestions.values).map((f) =>
              <button type="button" key={f.key} className="block min-h-11 text-left font-semibold text-brand underline"
                onClick={() => change(f.key, suggestions.values[f.key])}>
                {changes[f.key] === suggestions.values[f.key] ? "Inserito" : "Usa"} · {f.label} {suggestions.values[f.key]}
              </button>)}
          </div>}
        </details>
        <div className="grid gap-4 sm:grid-cols-2">
          {fields.map((f) => {
            const bad = invalid.includes(f);
            const hint = f.kind === "period" ? (type === "BUSTA_PAGA" ? "03/2026" : "03/2026 o 01/03/2026 - 31/03/2026") :
              f.kind === "date" ? "GG/MM/AAAA" : f.kind === "days" ? "Numero di giorni" : "";
            return <div key={f.key}>
              <label className="block font-medium" htmlFor={"edit-" + f.key}>{f.label}</label>
              <input id={"edit-" + f.key} autoComplete="off" maxLength={120} placeholder={hint || "Non disponibile"}
                className="min-h-11 w-full rounded-lg border border-slate-400 bg-white px-3 text-base tabular-nums aria-invalid:border-red-700"
                aria-invalid={bad} aria-describedby={"note-" + f.key}
                inputMode={["party", "period", "date"].includes(f.kind) ? "text" : "decimal"}
                value={changes[f.key] ?? display(fieldValue(data, f.key))}
                onChange={(e) => change(f.key, e.target.value)} />
              <p id={"note-" + f.key} className={bad ? "text-red-800" : "text-muted"}>
                {bad ? "Verifica il formato. " + (hint || (f.kind === "party" ? "Ricopia il nome." : "Usa la virgola per i decimali.")) :
                  f.key in changes ? "Modifica da salvare" :
                    issues[f.key] === "Dato mancante" && f.key === "stipendio_lordo"
                      ? "Cerca la retribuzione lorda del mese. Le competenze possono includere anche rimborsi."
                      : issues[f.key]}
              </p>
              {issues[f.key] && !(f.key in changes) && (f.kind === "date" || (type === "BOLLETTA_GAS" &&
                f.key.startsWith("materia_energia."))) && (f.kind === "date" || fieldValue(data, f.key) != null) &&
                <button type="button" className="min-h-11 font-semibold text-brand underline"
                  onClick={() => change(f.key, display(fieldValue(data, f.key)))}>
                  {fieldValue(data, f.key) == null ? "Confermo che manca la scadenza" : "Confermo il valore sul documento"}
                </button>}
              {original && (edited.includes(f) || f.key in changes) &&
                <p className="text-muted">Prima lettura · {display(fieldValue(original, f.key)) || "Dato assente"}</p>}
            </div>;
          })}
        </div>
        {error && <p role="alert" className="text-red-800">{error}</p>}
        <div className="flex flex-wrap gap-3">
          <button type="button" disabled={!!invalid.length || !Object.keys(changes).length} onClick={save}
            className="min-h-11 rounded-lg bg-brand px-4 font-semibold text-white disabled:opacity-50">
            {saving ? "Salvataggio…" : "Salva e aggiorna il report"}
          </button>
          <button type="button" className="min-h-11 px-2 font-semibold" onClick={() => {
            setChanges({}); setLines(""); setError(""); setOpen(false);
          }}>Annulla</button>
        </div>
      </fieldset>}
    </section>
  );
}
