"use client";

import { useEffect, useState } from "react";
import { applyProposal, type Review, type Change } from "@/lib/cms/review";
import type { Content } from "@/lib/pratiche/cms-schema";

const button =
  "rounded-xl border border-line bg-white px-4 py-2 text-sm font-bold text-brand disabled:opacity-50";
type Report = { changes: Change[]; enabled: boolean };
async function read<T>(url: string, ai = false): Promise<T> {
  const response = await fetch(url, {
    cache: "no-store",
    method: ai ? "POST" : "GET",
    headers: { "x-veredoc-editor": "1" },
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.error);
  return data;
}

export default function SourceReview({
  slug,
  revision,
  value,
  change,
}: {
  slug: string;
  revision: number;
  value: Content;
  change: (c: Content) => void;
}) {
  const url = "/api/cms/guide/review?" + new URLSearchParams({ slug, revision: String(revision) });
  const [report, setReport] = useState<Report>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState("");
  const [reviews, setReviews] = useState<Record<string, Review>>({});
  const [decisions, setDecisions] = useState<Record<string, string>>({});
  useEffect(() => {
    let active = true;
    read<Report>(url)
      .then((r) => {
        if (active) setReport(r);
      })
      .catch(() => {
        if (active) setError("Confronto non disponibile. Riapri la guida o verifica le fonti manualmente.");
      });
    return () => {
      active = false;
    };
  }, [url]);
  async function analyze(c: Change) {
    setLoading(c.source);
    setError("");
    try {
      const result = await read<Review>(url + "&source=" + c.source + "&digest=" + c.digest, true);
      setReviews((old) => ({ ...old, [c.source]: result }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Riprova più tardi.");
    } finally {
      setLoading("");
    }
  }
  if (!error && !report?.changes.length) return null;
  return (
    <section className="my-4 space-y-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm [overflow-wrap:anywhere]">
      <h2 className="text-lg font-bold">Revisione delle fonti</h2>
      <p>
        Confronto con la versione di riferimento della guida pubblicata. Verifica gli estratti sul sito
        originale. Le proposte IA restano qui fino alla chiusura o al salvataggio.
      </p>
      {error && (
        <p role="alert" className="font-semibold text-red-800">
          {error}
        </p>
      )}
      {report?.changes.map((c) => {
        const review = reviews[c.source];
        return (
          <details key={c.source} className="rounded-xl border border-line bg-white p-4">
            <summary className="cursor-pointer font-bold">{c.label} · Confronta</summary>
            <a
              href={c.url}
              target="_blank"
              rel="noopener noreferrer"
              className="my-3 inline-block font-bold text-brand underline"
            >
              Apri fonte originale ↗
            </a>
            {(c.removed.length > 0 || c.added.length > 0) && (
              <div className="grid gap-3 md:grid-cols-2">
                {(
                  [
                    ["Prima", c.removed],
                    ["Adesso", c.added],
                  ] as const
                ).map(([label, lines]) => (
                  <div
                    key={label}
                    className={
                      "space-y-2 rounded-lg p-3 " + (label === "Prima" ? "bg-rose-50" : "bg-emerald-50")
                    }
                  >
                    <strong>{label}</strong>
                    {lines.length ? (
                      lines.map((s, i) => <p key={i}>{s}</p>)
                    ) : (
                      <p>Nessun passaggio isolato.</p>
                    )}
                  </div>
                ))}
              </div>
            )}
            {c.partial && (
              <p className="my-2 font-semibold">
                Confronto limitato agli estratti disponibili. Controlla il documento completo.
              </p>
            )}
            {c.reason ? (
              <p className="mt-3">{c.reason}</p>
            ) : !report.enabled ? (
              <p>Revisione IA disattivata.</p>
            ) : !review ? (
              <div className="mt-4 space-y-2">
                <p>
                  Invia a Claude questi estratti e i testi della guida pubblicata. La bozza resta privata.
                </p>
                <button className={button} disabled={!!loading} onClick={() => analyze(c)}>
                  {loading === c.source ? "Analisi in corso…" : "Proponi correzioni con IA"}
                </button>
              </div>
            ) : (
              <div aria-live="polite" className="mt-4 space-y-3">
                <strong>Valutazione IA da verificare</strong>
                <p>{review.summary}</p>
                {!review.proposals.length && (
                  <p>Nessuna correzione proposta. Completa la verifica manuale.</p>
                )}
                {review.proposals.map((p) => {
                  const key = c.source + ":" + p.id;
                  const next = applyProposal(value, p);
                  return (
                    <div key={key} className="space-y-2 rounded-xl border border-line p-3">
                      <h3 className="font-bold">{p.label}</h3>
                      <p>
                        <b>Pubblicato · </b>
                        {p.previous}
                      </p>
                      <p className="bg-emerald-50 p-2">
                        <b>Proposta · </b>
                        {p.replacement}
                      </p>
                      <p>{p.reason}</p>
                      <blockquote className="border-l-2 border-brand pl-3">«{p.quote}»</blockquote>
                      {decisions[key] ? (
                        <p role="status">{decisions[key]}</p>
                      ) : !next ? (
                        <p>Campo già modificato nella bozza. Confronta i testi manualmente.</p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          <button
                            className={button}
                            onClick={() => {
                              change(next);
                              setDecisions({
                                ...decisions,
                                [key]: "Inserita nella bozza locale. Controlla e salva.",
                              });
                            }}
                          >
                            Approva in bozza
                          </button>
                          <button
                            className={button}
                            onClick={() =>
                              setDecisions({ ...decisions, [key]: "Scartata per questa revisione." })
                            }
                          >
                            Scarta
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </details>
        );
      })}
    </section>
  );
}
