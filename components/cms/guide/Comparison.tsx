"use client";
import { emphasis, type Difference } from "@/lib/cms/changes";
import type { Report } from "@/lib/cms/validation";

export function Comparison({ changes }: { changes: Difference[] }) {
  const sections = new Map<string, Difference[]>();
  for (const change of changes) {
    if (!sections.has(change.section)) sections.set(change.section, []);
    sections.get(change.section)!.push(change);
  }
  return (
    <details className="rounded-xl border border-line bg-white p-4 text-sm">
      <summary className="cursor-pointer font-bold text-brand">
        Confronta le versioni · {changes.length} {changes.length === 1 ? "differenza" : "differenze"}
      </summary>
      {!changes.length && <p className="mt-3">La bozza coincide con la versione pubblicata.</p>}
      {[...sections].map(([section, items]) => (
        <section key={section} className="mt-5">
          <h3 className="text-base font-bold">
            {section} · {items.length}
          </h3>
          {items.map(({ label, before, after }, i) => {
            const diff = emphasis(before ?? "", after ?? "");
            const status = before === undefined ? "Aggiunta" : after === undefined ? "Rimozione" : "Modifica";
            return (
              <div key={i} className="mt-3">
                <p className="mb-1 font-semibold">
                  {status} · {label}
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {(["before", "after"] as const).map((side) => {
                    const left = side === "before",
                      value = left ? before : after;
                    const [start, middle, end] = diff(side);
                    return (
                      <div
                        key={side}
                        className={
                          "min-w-0 whitespace-pre-wrap rounded-lg p-3 leading-relaxed [overflow-wrap:anywhere] " +
                          (value === undefined
                            ? "bg-slate-50 text-muted"
                            : left
                              ? "bg-rose-50 text-rose-950"
                              : "bg-teal-50 text-teal-950")
                        }
                      >
                        <span className="mb-1 block text-xs font-bold uppercase tracking-wide">
                          {left ? "Online" : "Bozza"}
                        </span>
                        {value === undefined ? (
                          "Assente"
                        ) : value === "" ? (
                          "Campo vuoto"
                        ) : (
                          <>
                            {start}
                            {middle &&
                              (left ? (
                                <del className="bg-rose-200">{middle}</del>
                              ) : (
                                <ins className="bg-teal-200">{middle}</ins>
                              ))}
                            {end}
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </section>
      ))}
    </details>
  );
}

export function Validation({
  report,
  inspect,
  busy,
}: {
  report: Report;
  inspect: (id: string) => void;
  busy: boolean;
}) {
  const ordered = [...report.checks].sort((a, b) => a.level.localeCompare(b.level));
  return (
    <details className="rounded-xl border border-line bg-white p-4 text-sm">
      <summary className="cursor-pointer font-bold">
        Fonti della bozza · {ordered.length}
        {report.blocked ? (
          <span className="text-red-800"> · Pubblicazione bloccata</span>
        ) : report.manual ? (
          <span className="text-amber-900"> · Da verificare a mano ({report.manual})</span>
        ) : (
          <span className="text-teal-800"> · Raggiungibili</span>
        )}
      </summary>
      <p className="my-3 text-muted">
        La risposta del sito non garantisce la correttezza delle istruzioni. Apri le fonti e verifica che
        confermino la bozza. Il controllo tecnico aggiorna il monitor condiviso.
      </p>
      {!ordered.length && <p>Aggiungi una fonte prima di pubblicare.</p>}
      <ul className="divide-y divide-line">
        {ordered.map((s) => (
          <li key={s.id} className="space-y-1 py-3 [overflow-wrap:anywhere]">
            {s.level === "blocked" && !s.status ? (
              <b>{s.label}</b>
            ) : (
              <a
                href={s.href}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-brand underline"
              >
                {s.label} ↗
              </a>
            )}
            <p className="text-xs text-muted">{s.href}</p>
            <p
              className={
                s.level === "ok" ? "text-teal-800" : s.level === "blocked" ? "text-red-800" : "text-amber-900"
              }
            >
              {s.reason}
              {s.status ? " · HTTP " + s.status : ""}
              {s.checked ? " · " + new Date(s.checked).toLocaleString("it-IT") : ""}
            </p>
            {(s.level !== "blocked" || s.status === 404 || s.status === 410) && (
              <button
                type="button"
                className="min-h-10 font-semibold text-brand underline disabled:opacity-50"
                disabled={busy}
                onClick={() => inspect(s.id)}
              >
                Controlla ora
              </button>
            )}
          </li>
        ))}
      </ul>
    </details>
  );
}
