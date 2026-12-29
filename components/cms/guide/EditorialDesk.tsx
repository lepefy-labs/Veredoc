"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { newContent, validatePublication, type Content } from "@/lib/pratiche/cms-schema";
import SourceReview from "./SourceReview";
import ContentEditor from "./ContentEditor";

type Listed = { slug: string; title: string; pending: boolean; live: number | null };
type RecordData = {
  slug: string;
  live: number | null;
  revision: number;
  report?: Report;
  draft?: Content;
  published?: Content;
  history: { revision: number; publishedAt: string; title: string }[];
};
import { request } from "./request";
import { Comparison, Validation } from "./Comparison";
import { differences } from "@/lib/cms/changes";
import type { Report } from "@/lib/cms/validation";
const primary = "rounded-xl bg-brand px-4 py-3 text-sm font-bold text-white disabled:opacity-50";
const secondary =
  "rounded-xl border border-line bg-white px-4 py-3 text-sm font-semibold text-brand disabled:opacity-50";
export default function EditorialDesk({ initialSlug }: { initialSlug?: string }) {
  const [loadingSlug, setLoadingSlug] = useState(initialSlug);
  useEffect(() => {
    if (!loadingSlug) return;
    let active = true;
    void request<RecordData>("?slug=" + encodeURIComponent(loadingSlug))
      .then((row) => {
        if (!active) return;
        setEntry(row);
        setContent(row.draft ?? row.published);
      })
      .catch(() => {
        if (active) setMessage("Contenuto non disponibile.");
      })
      .finally(() => {
        if (active) setLoadingSlug(undefined);
      });
    return () => {
      active = false;
    };
  }, [loadingSlug]);
  const [list, setList] = useState<Listed[]>([]);
  const [term, setTerm] = useState("");
  const [entry, setEntry] = useState<RecordData>();
  const [content, setContent] = useState<Content>();
  const [message, setMessage] = useState("");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [verified, setVerified] = useState(false);
  const [preview, setPreview] = useState(false);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(() => {
    if (entry || loadingSlug) return;
    const controller = new AbortController();
    const timer = setTimeout(
      () =>
        void request<{ items: Listed[] }>("?q=" + encodeURIComponent(term))
          .then(({ items }) => {
            if (!controller.signal.aborted) setList(items);
          })
          .catch(() => {
            if (!controller.signal.aborted)
              setMessage("Catalogo non disponibile. Controlla la migrazione 011.");
          }),
      200,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term, entry, loadingSlug]);
  async function run(task: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try {
      await task();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Riprova.");
    } finally {
      setBusy(false);
    }
  }
  async function open(slug: string) {
    const row = await request<RecordData>("?slug=" + encodeURIComponent(slug));
    setEntry(row);
    setContent(row.draft ?? row.published);
    setDirty(false);
    setVerified(false);
    setPreview(false);
  }
  const status = (
    <p role="status" className="my-2 text-sm font-semibold text-ink">
      {busy ? "Operazione in corso…" : message}
    </p>
  );
  if (loadingSlug) return <p role="status">Apertura della guida…</p>;
  if (!entry || !content)
    return (
      <>
        <Link href="/cms" className="text-sm font-bold text-brand">
          ← Centro editoriale
        </Link>
        <div className="my-6 flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-3xl font-bold">Redazione guide</h1>
          <button
            className={primary}
            disabled={busy}
            onClick={() => {
              setMessage("");
              setEntry({ slug: "", revision: 0, live: null, history: [] });
              setContent(newContent());
              setDirty(true);
              setVerified(false);
              setPreview(false);
            }}
          >
            + Nuova guida
          </button>
        </div>
        <Link
          href="/cms/guide/revisioni"
          className="mb-4 block rounded-xl border border-teal-200 bg-teal-50 p-4 font-bold text-brand"
        >
          Confronta e approva più bozze →
        </Link>
        <input
          className="w-full rounded-xl border border-line bg-white p-3"
          aria-label="Cerca per titolo o indirizzo"
          placeholder="Cerca per titolo o indirizzo"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
        />
        {status}
        <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
          {list.slice(0, 30).map((g) => (
            <li key={g.slug}>
              <button
                disabled={busy}
                onClick={() => run(() => open(g.slug))}
                className="flex w-full flex-wrap items-center justify-between gap-2 p-4 text-left hover:bg-brand-soft"
              >
                <span className="min-w-0 break-words font-bold">
                  {g.title || g.slug}
                  <small className="block font-normal text-muted">/guide/{g.slug}</small>
                </span>
                <span className="rounded-full bg-brand-soft px-3 py-1 text-sm font-semibold text-brand">
                  {g.live ? "Online · v" + g.live : "Non pubblicata"}
                  {g.pending ? " · Bozza" : ""}
                </span>
              </button>
            </li>
          ))}
        </ul>
        {list.length > 30 && (
          <button
            disabled={busy}
            className={secondary}
            onClick={() =>
              run(async () => {
                const next = await request<{ items: Listed[] }>(
                  "?q=" + encodeURIComponent(term) + "&after=" + list[29].slug,
                );
                setList(next.items);
              })
            }
          >
            Pagina successiva →
          </button>
        )}
        <button
          className={secondary}
          disabled={busy}
          onClick={() =>
            run(async () =>
              setList((await request<{ items: Listed[] }>("?q=" + encodeURIComponent(term))).items),
            )
          }
        >
          Prima pagina
        </button>
      </>
    );
  const issue = validatePublication(content, entry.published);
  function action(action: string, from?: number) {
    if (!entry) return;
    if (action === "retire" && !confirm("Ritirare la pagina pubblica? Le liste restano conservate.")) return;
    if (
      action === "restore" &&
      !confirm("Sostituire la bozza con questa versione? La pagina pubblica resta invariata.")
    )
      return;
    void run(async () => {
      const { revision, slug } = entry;
      await request("", {
        action,
        revision,
        slug,
        from,
        content: action === "save" ? content : undefined,
        token: action === "publish" ? entry.report?.token : undefined,
        manual: action === "publish" ? verified : undefined,
        verified: action === "publish" ? verified : undefined,
      });
      await open(slug);
      setMessage(
        action === "publish"
          ? "Pubblicazione completata."
          : action === "retire"
            ? "Guida ritirata."
            : "Bozza salvata.",
      );
    });
  }
  return (
    <>
      <button
        className="text-sm font-bold text-brand"
        disabled={busy}
        onClick={() => {
          if (!dirty || confirm("Uscire senza salvare?")) {
            setEntry(undefined);
            setDirty(false);
            setMessage("");
          }
        }}
      >
        ← Tutte le guide
      </button>
      <h1 className="my-4 text-2xl font-bold">{content.title || "Nuova guida"}</h1>
      <div className="sticky top-0 z-10 rounded-xl border border-line bg-white p-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-auto text-sm font-bold">
            {dirty ? "Modifiche da salvare" : entry.draft ? "Bozza" : "Pubblicata"}
          </span>
          {entry.live && (
            <a
              target="_blank"
              rel="noopener"
              href={"/guide/" + entry.slug}
              className="text-sm font-bold text-brand underline"
            >
              Online ↗
            </a>
          )}
          <button
            className={secondary}
            disabled={busy || (!preview && !!issue)}
            onClick={() => setPreview(!preview)}
          >
            {preview ? "Modifica" : "Anteprima"}
          </button>
          <button className={primary} disabled={busy || !dirty} onClick={() => action("save")}>
            Salva bozza
          </button>
        </div>
        {status}
      </div>
      <fieldset disabled={busy} className="min-w-0">
        {(entry.draft || dirty) && (
          <div className="my-4 space-y-3">
            <Comparison changes={differences(entry.published, content)} />
            {dirty ? (
              <p className="text-sm text-muted">Salva la bozza per aggiornare il controllo delle fonti.</p>
            ) : (
              entry.report && (
                <Validation
                  report={entry.report}
                  busy={busy}
                  inspect={(source) =>
                    void run(async () => {
                      setVerified(false);
                      const { report } = await request<{ report: Report }>("", {
                        action: "inspect",
                        slug: entry.slug,
                        revision: entry.revision,
                        source,
                      });
                      setEntry({ ...entry, report });
                      setMessage("Controllo completato. Verifica lo stato delle fonti.");
                    })
                  }
                />
              )
            )}
          </div>
        )}
        {entry.live && (
          <SourceReview
            key={entry.slug + ":" + entry.revision}
            slug={entry.slug}
            revision={entry.revision}
            value={content}
            change={(next) => {
              setContent(next);
              setDirty(true);
              setVerified(false);
            }}
          />
        )}
        {!entry.revision && (
          <label className="mt-4 block text-sm font-bold">
            Indirizzo dopo /guide/
            <input
              className="block w-full rounded-lg border border-line bg-white p-3"
              placeholder="esempio-di-guida"
              value={entry.slug}
              onChange={(e) => setEntry({ ...entry, slug: e.target.value })}
            />
          </label>
        )}
        <ContentEditor
          value={content}
          original={entry.published}
          preview={preview}
          change={(c) => {
            setContent(c);
            setDirty(true);
            setVerified(false);
          }}
        />
        <section className="mt-5 space-y-4 rounded-xl border border-line bg-white p-5">
          <h2 className="text-lg font-bold">Verifica e pubblica</h2>
          <p className="text-sm">
            {issue ||
              (dirty
                ? "Salva la bozza prima di pubblicare."
                : "Controlla i documenti dei tre casi, le simulazioni e le fonti.")}
          </p>
          {!dirty && entry.report?.blocked && (
            <p role="alert" className="text-red-800">
              Correggi gli indirizzi bloccati nelle fonti della bozza.
            </p>
          )}
          {!dirty && !!entry.report?.manual && (
            <p className="text-amber-900">
              La conferma comprende la verifica manuale delle fonti segnalate ({entry.report.manual}).
            </p>
          )}
          <label className="flex gap-2">
            <input
              type="checkbox"
              checked={verified}
              disabled={dirty || !!issue || !entry.draft || !entry.report || entry.report.blocked}
              onChange={(e) => setVerified(e.target.checked)}
            />
            Ho verificato le fonti e la data di revisione
          </label>
          <button
            className={primary}
            disabled={!verified || dirty || !entry.draft || !!issue || !entry.report || entry.report.blocked}
            onClick={() => action("publish")}
          >
            Pubblica guida
          </button>
          {entry.live && (
            <button
              className="ml-3 text-sm text-red-800 underline"
              disabled={dirty}
              onClick={() => action("retire")}
            >
              Ritira guida
            </button>
          )}
        </section>
        <details className="mt-4">
          <summary className="cursor-pointer font-bold">Ultime pubblicazioni</summary>
          {entry.history.map((h) => (
            <div
              key={h.revision}
              className="flex flex-wrap items-center justify-between border-b border-line py-2"
            >
              v{h.revision} · {new Date(h.publishedAt).toLocaleDateString("it-IT")} · {h.title}
              <button className={secondary} onClick={() => action("restore", h.revision)}>
                Ripristina in bozza
              </button>
            </div>
          ))}
        </details>
      </fieldset>
    </>
  );
}
