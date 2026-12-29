"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Difference } from "@/lib/cms/changes";
import type { Report } from "@/lib/cms/validation";
import { Comparison, Validation } from "./Comparison";
import { priorities, reviewPage, type Priority } from "@/lib/cms/priorities";
import { request } from "./request";

type Item = {
  slug: string;
  title: string;
  revision: number;
  live: number;
  problem?: string;
  changes: Difference[];
  report: Report;
};
type Page = { items: Item[]; more: boolean };
const button =
  "min-h-11 rounded-xl border border-line bg-white px-4 py-2 text-sm font-bold text-brand disabled:opacity-50";
const primary = "min-h-11 rounded-xl bg-brand px-4 py-2 text-sm font-bold text-white disabled:opacity-50";
const endpoint = (q: string, after: string) => "?drafts=1&" + new URLSearchParams({ q, after });
const ready = (row: Item) => !row.problem && !row.report.blocked;
export default function ApprovalDesk() {
  const [filter, setFilter] = useState<Priority>("all");
  const [source, setSource] = useState("");
  const [page, setPage] = useState<Page>();
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [selection, setSelection] = useState<string[]>([]);
  const [manual, setManual] = useState<string[]>([]);
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [verified, setVerified] = useState(false);
  const [date, setDate] = useState("");
  useEffect(() => {
    let active = true;
    request<Page>(endpoint("", ""))
      .then((p) => {
        if (active) setPage(p);
      })
      .catch(() => {
        if (active) setError("Elenco non disponibile. Riprova.");
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, []);
  function reset() {
    setSelection([]);
    setManual([]);
    setConfirming(false);
    setVerified(false);
  }
  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await task();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Operazione non riuscita.");
      reset();
    } finally {
      setBusy(false);
    }
  }
  async function load(query: string, after = "") {
    const result = await request<Page>(endpoint(query, after));
    setFilter("all");
    setSource("");
    setPage(result);
    setQ(query);
    setSearch(query);
    reset();
  }
  const rows = page?.items ?? [];
  const { visible, counts, sources } = reviewPage(rows, filter, source);
  function changeFilter(next: Priority, id: string) {
    setFilter(next);
    setSource(id);
    setSelection([]);
    setVerified(false);
  }
  const selectable = visible.filter((r) => ready(r) && (!r.report.manual || manual.includes(r.slug)));
  const selected = selectable.filter((r) => selection.includes(r.slug));
  function inspect(row: Item, source: string) {
    void run(async () => {
      const { report } = await request<{ report: Report }>("", {
        action: "inspect",
        source,
        slug: row.slug,
        revision: row.revision,
      });
      const affected = rows.filter((r) => r.report.checks.some((c) => c.id === source));
      if (affected.length > 1) {
        await load(q);
        setMessage(
          "Fonte condivisa ricontrollata. Elenco aggiornato dalla prima pagina, selezione azzerata.",
        );
      } else {
        setPage({ ...page!, items: rows.map((r) => (r === row ? { ...row, report } : r)) });
        setManual(manual.filter((s) => s !== row.slug));
        setSelection(selection.filter((s) => s !== row.slug));
        setMessage("Controllo completato. Verifica lo stato delle fonti di " + row.title + ".");
      }
    });
  }
  function publish() {
    if (!verified || !selected.length || busy) return;
    void run(async () => {
      const { published } = await request<{ published: number }>("", {
        action: "publishMany",
        date,
        verified,
        items: selected.map((r) => ({
          slug: r.slug,
          revision: r.revision,
          token: r.report.token,
          manual: manual.includes(r.slug),
        })),
      });
      reset();
      setPage(undefined);
      setMessage("Pubblicazione completata · " + published + " guide online.");
      await load(q);
    });
  }
  return (
    <div className="space-y-4">
      <div role="status" className="text-sm font-bold">
        {busy ? "Operazione in corso…" : message}
      </div>
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-900">
          {error} Prima di riprovare ricarica l’elenco.
        </p>
      )}
      <fieldset disabled={busy} className="min-w-0 space-y-4">
        {confirming ? (
          <section className="rounded-2xl border border-teal-300 bg-white p-5 space-y-4">
            <h2 className="text-xl font-bold">Conferma la pubblicazione</h2>
            <p>
              Le bozze selezionate sostituiranno le versioni online. La data di verifica sarà aggiornata al{" "}
              {date.split("-").reverse().join("/")}. Se un controllo fallisce nessuna guida verrà pubblicata.
            </p>
            <ul className="divide-y divide-line">
              {selected.map((r) => (
                <li key={r.slug} className="py-2 [overflow-wrap:anywhere]">
                  <b>{r.title}</b> · v{r.live} → v{r.revision + 1} · {r.report.manual} fonti con verifica
                  manuale
                </li>
              ))}
            </ul>
            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                className="mt-1 size-5 shrink-0"
                checked={verified}
                onChange={(e) => setVerified(e.target.checked)}
              />
              Ho verificato le modifiche, le fonti e la data per tutte le guide selezionate.
            </label>
            <div className="flex flex-wrap gap-3">
              <button className={button} onClick={() => setConfirming(false)}>
                Torna alla selezione
              </button>
              <button className={primary} disabled={!verified || !selected.length} onClick={publish}>
                Approva e pubblica ({selected.length})
              </button>
            </div>
          </section>
        ) : (
          <>
            <form
              className="flex flex-wrap gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void run(() => load(search));
              }}
            >
              <input
                type="search"
                aria-label="Cerca fra le bozze"
                placeholder="Titolo o indirizzo"
                className="min-w-0 flex-1 rounded-xl border border-line bg-white px-3"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <button className={button}>Cerca</button>
              <button type="button" className={button} onClick={() => void run(() => load(q))}>
                Ricarica
              </button>
            </form>
            {rows.length > 0 && (
              <section
                aria-label="Priorità di revisione"
                className="space-y-3 rounded-2xl border border-line bg-white p-4"
              >
                <h2 className="font-bold">Priorità in questa pagina</h2>
                {!!sources.length && (
                  <details>
                    <summary className="cursor-pointer py-2 font-semibold text-brand">
                      Fonti condivise con avvisi ({sources.length})
                    </summary>
                    <ul className="max-h-72 overflow-y-auto divide-y divide-line">
                      {sources.map((s) => (
                        <li key={s.id}>
                          <button
                            type="button"
                            className="w-full py-3 text-left text-sm [overflow-wrap:anywhere]"
                            aria-pressed={s.id === source}
                            onClick={() => changeFilter("all", s.id === source ? "" : s.id)}
                          >
                            <b className="text-brand underline">
                              {s.id === source ? "Rimuovi filtro" : "Mostra guide"} · {s.label}
                            </b>
                            <span className="block text-muted">{s.href}</span>
                            {s.total} guide · {s.alerts} con avvisi · {s.blocked} bloccate da questa fonte
                          </button>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
                {source && (
                  <button
                    className={button + " max-w-full [overflow-wrap:anywhere]"}
                    onClick={() => changeFilter("all", "")}
                  >
                    Rimuovi filtro fonte · {sources.find((s) => s.id === source)?.label} ×
                  </button>
                )}
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(priorities) as Priority[]).map((key) => (
                    <button
                      key={key}
                      aria-pressed={filter === key}
                      className={filter === key ? primary : button}
                      onClick={() => {
                        if (key !== filter) changeFilter(key, source);
                      }}
                    >
                      {priorities[key]} ({counts[key]})
                    </button>
                  ))}
                </div>
                <p className="text-sm text-muted">
                  Cambiando filtro azzeri la selezione. Le verifiche manuali già confermate restano valide in
                  questa pagina.
                </p>
              </section>
            )}
            <div className="sticky top-0 z-10 rounded-xl border border-line bg-white p-3 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <b aria-live="polite">
                  {selected.length} selezionate su {visible.length} visibili
                </b>
                <button
                  className={button}
                  disabled={!selectable.length}
                  onClick={() =>
                    setSelection(selected.length === selectable.length ? [] : selectable.map((r) => r.slug))
                  }
                >
                  {selected.length === selectable.length && selected.length
                    ? "Deseleziona tutte"
                    : "Seleziona idonee"}
                </button>
                <button
                  className={primary}
                  disabled={!selected.length}
                  onClick={() => {
                    setDate(new Date().toISOString().slice(0, 10));
                    setVerified(false);
                    setConfirming(true);
                    window.scrollTo(0, 0);
                  }}
                >
                  Riepilogo ({selected.length})
                </button>
              </div>
            </div>
            <p className="text-sm text-muted">
              La selezione vale per questa pagina. Ricerca e ricarica azzerano le conferme. Le fonti segnalate
              richiedono un controllo manuale per guida.
            </p>
            {page && !rows.length && <p>Nessuna bozza da revisionare per questa ricerca.</p>}
            {!!rows.length && !visible.length && (
              <p role="status">
                Nessuna bozza con questi filtri.{" "}
                <button className={button} onClick={() => changeFilter("all", "")}>
                  Mostra tutte
                </button>
              </p>
            )}
            {visible.map((row) => {
              const { slug, report } = row;
              const blocked = !ready(row);
              return (
                <article
                  key={slug}
                  className={
                    "space-y-3 rounded-2xl border p-4 [overflow-wrap:anywhere] " +
                    (selection.includes(slug) ? "border-teal-500 bg-teal-50" : "border-line bg-white")
                  }
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="text-lg font-bold">{row.title || slug}</h2>
                      <p className="text-sm text-muted">
                        Online v{row.live} · Bozza {row.revision} · /guide/{slug}
                      </p>
                    </div>
                    <Link
                      className="py-2 text-sm font-bold text-brand underline"
                      href={"/cms/guide?slug=" + encodeURIComponent(slug)}
                      prefetch={false}
                      target="_blank"
                      rel="noopener"
                    >
                      Apri editor ↗
                    </Link>
                  </div>
                  <Comparison changes={row.changes} />
                  <Validation report={report} inspect={(id) => inspect(row, id)} busy={busy} />
                  {blocked ? (
                    <p className="text-sm font-bold text-red-800">
                      {row.problem || "Correggi le fonti bloccate nell’editor."}
                    </p>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-3 text-sm font-semibold">
                      {!!report.manual && (
                        <label className="flex min-h-11 items-center gap-2 text-amber-900">
                          <input
                            type="checkbox"
                            className="size-5 shrink-0"
                            checked={manual.includes(slug)}
                            onChange={(e) => {
                              setManual(
                                e.target.checked ? [...manual, slug] : manual.filter((s) => s !== slug),
                              );
                              setSelection(selection.filter((s) => s !== slug));
                            }}
                          />
                          Ho verificato manualmente le fonti segnalate ({report.manual})
                        </label>
                      )}
                      <label className="flex min-h-11 items-center gap-2">
                        <input
                          className="size-5 shrink-0"
                          type="checkbox"
                          aria-label={"Seleziona " + row.title}
                          checked={selection.includes(slug)}
                          disabled={!selectable.includes(row)}
                          onChange={(e) =>
                            setSelection(
                              e.target.checked ? [...selection, slug] : selection.filter((s) => s !== slug),
                            )
                          }
                        />
                        Seleziona guida
                      </label>
                    </div>
                  )}
                </article>
              );
            })}
            {page?.more && (
              <button className={button} onClick={() => void run(() => load(q, rows.at(-1)!.slug))}>
                Pagina successiva →
              </button>
            )}
          </>
        )}
      </fieldset>
    </div>
  );
}
