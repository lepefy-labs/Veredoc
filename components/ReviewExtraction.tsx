"use client";

import { useState } from "react";
import { fieldValue, parseInput, type Field } from "@/lib/ai/review";
import { euros, type ReportReview } from "@/lib/ai/report-review";
import { readLines } from "@/lib/ai/read-lines";

function display(value: unknown) {
  return typeof value === "number" ? String(value).replace(".", ",") : typeof value === "string" ? value : "";
}

type Props = {
  id: string;
  type: string;
  updatedAt?: string;
  review: ReportReview;
  data: Record<string, unknown>;
  original?: Record<string, unknown> | null;
  onSaved: () => Promise<void>;
};

export default function ReviewExtraction({ id, type, updatedAt, data, original, review, onSaved }: Props) {
  const [open, setOpen] = useState(false);
  const [changes, setChanges] = useState<Record<string, string>>({});
  const [lines, setLines] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const { fields, issues, missing, groups, ambiguous, mismatch, otherWarnings } = review;
  const incomplete = typeof data.righe_incomplete === "number" && data.righe_incomplete > 0 ? data.righe_incomplete : 0;
  const attention = groups.size > 0 || otherWarnings.length > 0;
  const edited = fields.filter((f) => Array.isArray(data.correzioni) && data.correzioni.includes(f.key));
  const invalid = fields.filter((f) => f.key in changes && parseInput(f, changes[f.key]) === undefined);
  const suggestions = readLines(type, lines);
  function editField(field: Field) {
    setOpen(true);
    requestAnimationFrame(() => {
      const input = document.getElementById("edit-" + field.key);
      input?.focus({ preventScroll: true });
      input?.scrollIntoView({ block: "center" });
    });
  }
  function fieldButton(field: Field) {
    const value = fieldValue(data, field.key);
    const label = field.label.replace(/ \(€\)$/, "");
    const text = ambiguous.has(field.key) ? "Lettura incerta" :
      field.kind === "date" ? "Da verificare" :
      value == null || value === "" ? "Dato mancante" :
      field.kind === "money" && typeof value === "number" ? euros(value) :
      field.key === "consumi.valore" ? "Lettura originale · " + display(value) + " " + display(fieldValue(data, "consumi.unita")) :
      display(value);
    return <li key={field.key} className="flex flex-wrap items-center justify-between gap-x-3 py-1">
      <span className="min-w-0 flex-1 basis-36"><span className="block font-semibold">{label}</span>
        <span className="tabular-nums">{text}</span></span>
      {updatedAt && <button type="button" disabled={saving} onClick={() => editField(field)}
        aria-label={"Controlla " + field.label} aria-controls={open ? "edit-" + field.key : undefined}
        className="min-h-11 rounded-lg px-2 font-semibold text-brand underline underline-offset-4 hover:bg-brand-soft">
        Controlla <span aria-hidden="true">→</span>
      </button>}
    </li>;
  }
  function change(key: string, value: string) {
    setError("");
    setChanges((prev) => ({ ...prev, [key]: value }));
  }
  async function save() {
    if (!updatedAt || saving || invalid.length || !Object.keys(changes).length) return;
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
      await onSaved();
    } catch {
      setError("Non ho ricevuto conferma. Ricarica il report per controllare i dati salvati.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section id="controllo-dati" tabIndex={-1} aria-label="Controllo dei dati"
      className="scroll-mt-24 space-y-3 rounded-b-2xl p-4 text-sm leading-6 text-ink wrap-anywhere sm:p-5">
      {attention && <div className="space-y-3">
        <h3 className="flex items-center gap-2 text-base font-bold">
          <span aria-hidden="true" className="grid size-6 place-items-center rounded-full bg-amber-100 text-amber-950">!</span>
          Da verificare sul documento
        </h3>
        {Array.from(groups, ([reason, group]) => {
          const difference = group.some((f) => f.key === "stipendio_netto") ? mismatch : null;
          return <div key={reason} className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-amber-950 sm:px-4">
            {difference && <div className="border-b border-amber-200 py-2 tabular-nums">
              <p className="font-bold">Il netto indicato è {euros(Math.abs(difference.delta))} {difference.delta > 0 ? "più alto" : "più basso"} del netto calcolato.</p>
              <dl className="mt-2">
                <div className="flex flex-wrap justify-between gap-x-2"><dt>Competenze</dt><dd>{euros(difference.earnings)}</dd></div>
                <div className="flex flex-wrap justify-between gap-x-2"><dt>Trattenute da sottrarre</dt><dd>{euros(difference.deductions)}</dd></div>
                <div className="flex flex-wrap justify-between gap-x-2 font-semibold"><dt>Netto calcolato</dt><dd>{euros(difference.calculated)}</dd></div>
              </dl>
            </div>}
            <ul className="divide-y divide-amber-200">{group.map(fieldButton)}</ul>
            <p className="border-t border-amber-200 pt-2">{difference
              ? "Controlla tutti e tre gli importi e gli eventuali conguagli. Il calcolo serve solo per il confronto."
              : reason}</p>
          </div>;
        })}
        {otherWarnings.length > 0 && <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-amber-950">
          <ul>{otherWarnings.map((warning) => <li className="font-semibold" key={warning.id}>{warning.title}</li>)}</ul>
          <a className="inline-flex min-h-11 items-center font-semibold text-brand underline" href="#verifiche-cedolino">Leggi i controlli del cedolino</a>
        </div>}
        {type === "BUSTA_PAGA" && <p>Una segnalazione può dipendere dalla lettura del file. Verifica gli importi sul cedolino prima di chiedere chiarimenti.</p>}
      </div>}
      {missing.length > 0 && <details className="rounded-xl border border-line bg-page px-3">
        <summary className="cursor-pointer py-3 font-semibold">Dati mancanti ({missing.length})
          <span className="mt-1 block font-normal">{missing.map((f) => f.label.replace(/ \(€\)$/, "")).join(" · ")}</span>
        </summary>
        <p>Un dato mancante non equivale a zero. Inseriscilo solo se compare sul documento.</p>
        <ul className="divide-y divide-line">{missing.map(fieldButton)}</ul>
      </details>}
      {incomplete > 0 && <p className="border-l-4 border-amber-300 pl-3">
        <strong>{incomplete === 1 ? "Una voce incompleta esclusa" : incomplete + " voci incomplete escluse"}</strong> dal dettaglio. Verifica le righe sull’originale.
      </p>}
      {edited.length > 0 && <p role="status" className="font-medium">Dati modificati da te · {edited.map((f) => f.label).join(" · ")}</p>}
      {updatedAt && <button type="button" className="min-h-11 font-semibold text-brand underline underline-offset-4"
        disabled={saving} aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? "Chiudi il controllo" : "Controlla e correggi i dati"}
      </button>}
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
          {review.ordered.map((f) => {
            const bad = invalid.includes(f);
            const hint = f.kind === "period" ? (type === "BUSTA_PAGA" ? "03/2026" : "03/2026 o 01/03/2026 - 31/03/2026") :
              f.kind === "date" ? "GG/MM/AAAA" : f.kind === "days" ? "Numero di giorni" : "";
            return <div key={f.key} className={issues[f.key] ? "rounded-xl border border-amber-200 bg-amber-50 p-3" : ""}>
              <label className="block font-medium" htmlFor={"edit-" + f.key}>{f.label}</label>
              <input id={"edit-" + f.key} autoComplete="off" maxLength={120} placeholder={hint || "Non disponibile"}
                className="min-h-11 w-full rounded-lg border border-slate-400 bg-white px-3 text-base tabular-nums focus:outline-2 focus:outline-brand aria-invalid:border-red-700"
                aria-invalid={bad} aria-describedby={"note-" + f.key}
                inputMode={["party", "period", "date"].includes(f.kind) ? "text" : "decimal"}
                value={changes[f.key] ?? display(fieldValue(data, f.key))}
                onChange={(e) => change(f.key, e.target.value)} />
              <p id={"note-" + f.key} className={bad ? "text-red-800" : issues[f.key] ? "text-amber-950" : "text-muted"}>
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
