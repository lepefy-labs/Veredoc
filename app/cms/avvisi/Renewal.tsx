"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Change, Review } from "@/lib/cms/review";
import { calendarDate } from "@/lib/pratiche/checklist-schedule";
const headers = { "x-veredoc-editor": "1", "Content-Type": "application/json" };
const btn = "min-h-11 rounded-xl bg-brand px-4 py-2 font-bold text-white disabled:opacity-50";
export default function Renewal({
  section,
  slug,
  revision,
  token,
  until,
  ready,
  extend,
  changed,
}: {
  section: string;
  slug: string;
  revision: number;
  token: string;
  until: string;
  ready: boolean;
  extend: boolean;
  changed: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [changes, setChanges] = useState<Change[]>([]),
    [enabled, setEnabled] = useState(false),
    [reports, setReports] = useState<Record<string, Review>>({});
  const path =
    "/api/cms/guide/review?" + new URLSearchParams({ module: section, slug, revision: String(revision) });
  async function run(url: string, body?: object, change?: Change) {
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch(url, { headers, method: body ? "POST" : "GET", body: JSON.stringify(body) });
      if (body && !change) {
        if (!res.ok) throw Error("Rinnovo non riuscito. Ricarica e verifica la versione e le fonti.");
        setMessage("Rinnovo registrato.");
        router.refresh();
        return;
      }
      const data = await res.json();
      if (!res.ok) throw Error(data.error || "Verifica non disponibile.");
      if (change) setReports((prev) => ({ ...prev, [change.source]: data }));
      else {
        setEnabled(data.enabled);
        setChanges(data.changes);
        if (!data.changes.length) setMessage("Nessuna variazione confrontabile. Controlla la fonte originale.");
      }
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Errore di rete.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-3 text-sm">
      {changed && (
        <button disabled={busy} className={btn} onClick={() => run(path)}>
          Confronta le fonti
        </button>
      )}
      {changes.map((c) => (
        <section key={c.source} className="space-y-3 rounded-xl bg-slate-50 p-3 [overflow-wrap:anywhere]">
          <strong>{c.label} · Estratti parziali</strong>
          <p className="text-red-900">Prima · {c.removed.join(" ")}</p>
          <p className="text-green-900">Ora · {c.added.join(" ")}</p>
          {c.reason ||
            (!enabled ? (
              "IA non disponibile"
            ) : (
              <button
                className={btn}
                disabled={busy}
                onClick={() => run(path + "&source=" + c.source + "&digest=" + c.digest, {}, c)}
              >
                Chiedi la revisione IA
              </button>
            ))}
          {reports[c.source] && (
            <aside>
              <strong>Proposta IA da verificare</strong>
              <p>{reports[c.source].summary}</p>
              {reports[c.source].proposals.map((p) => (
                <blockquote key={p.id} className="mt-2 border-l-2 border-brand pl-3">
                  {p.label} · {p.replacement}
                  <br />
                  Fonte · «{p.quote}»<br />
                  {p.reason}
                </blockquote>
              ))}
            </aside>
          )}
        </section>
      ))}
      {!ready ? (
        <p>Rinnovo bloccato. Servono letture valide di tutte le fonti nelle ultime 48 ore.</p>
      ) : !extend ? (
        <p>Nessuna proroga disponibile oggi.</p>
      ) : (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const note = new FormData(e.currentTarget).get("note");
            void run("/api/cms/renew", { module: section, slug, token, note, confirmed: true });
          }}
        >
          <p>
            Il rinnovo aggiorna la validità e usa le letture attuali per i prossimi confronti. Se servono
            correzioni, modifica prima il contenuto.
          </p>
          <textarea
            className="w-full rounded-xl border p-3 text-base"
            name="note"
            aria-label="Nota di verifica"
            placeholder="Cosa hai verificato? Almeno 10 caratteri"
            required
            minLength={10}
            maxLength={500}
          />
          <label className="flex items-center gap-2">
            <input className="size-5 shrink-0" type="checkbox" required />
            Ho controllato tutte le fonti e confermo che il contenuto pubblicato è ancora corretto.
          </label>
          <button className={btn} disabled={busy}>
            Rinnova fino al {calendarDate(until)}
          </button>
        </form>
      )}
      <p role="status">{busy ? "Operazione in corso…" : message}</p>
    </div>
  );
}
