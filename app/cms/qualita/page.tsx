import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { modules, visibleModules, type ModuleId } from "@/lib/cms/modules";
import { dashboardSql } from "@/lib/cms/monitor/sql";

export const metadata = { title: "Qualità editoriale | Veredoc", robots: { index: false, follow: false } };
const states = [
  ["Tutti", "bg-slate-100 text-slate-800"],
  ["Critici", "bg-red-50 text-red-900"],
  ["Fonti cambiate", "bg-orange-50 text-orange-900"],
  ["Da rivedere", "bg-amber-50 text-amber-900"],
  ["In attesa", "bg-sky-50 text-sky-900"],
  ["Verificati", "bg-teal-50 text-teal-900"],
];
const problems: Record<string, string> = {
  blocked: "Indirizzo da autorizzare",
  address: "Destinazione non consentita",
  size: "File oltre 6 MiB",
  format: "Formato inatteso",
  unreadable: "Contenuto non leggibile",
  network: "Errore di rete",
  timeout: "Tempo di attesa superato",
  incomplete: "PDF incompleto",
  redirect: "Troppi reindirizzamenti",
  http: "Risposta non valida",
};
type Source = {
  url: string;
  label: string;
  status: number | null;
  format: string | null;
  error: string | null;
  checked: string | null;
  changed: boolean;
  changedAt: string | null;
  next: string;
  failures: number;
};
type Item = {
  module: ModuleId;
  slug: string;
  title: string;
  reviewed: string | null;
  total: number;
  severity: number;
  errors: number;
  changes: number;
  pending: number;
  oldest: string | null;
  links: Source[];
};
type Result = {
  counts: Record<string, number>;
  items: Item[];
  matches: number;
  latest: Date | null;
  due: number;
  origins: number;
};
const date = (v: Date | string | null) =>
  v
    ? new Date(v).toLocaleString("it-IT", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Rome" })
    : "Mai";
const stale = (s: string | null, hours: number) => !!s && Date.parse(s) < Date.now() - hours * 3600000;
function reason(item: Item) {
  const messages = [];
  if (!item.total) messages.push("Mancano i riferimenti");
  if (item.changes) messages.push("Fonti modificate: " + item.changes);
  if (item.errors) messages.push("Controlli falliti: " + item.errors);
  if (item.pending) messages.push("Primi controlli da eseguire: " + item.pending);
  if (!item.reviewed || stale(item.reviewed, 24 * 91)) messages.push("Verifica editoriale da aggiornare");
  if (stale(item.oldest, 48)) messages.push("Ultima lettura oltre 48 ore fa");
  return messages.join(" · ") || "Nessuna variazione rilevata";
}
function SourceRow({ source: s }: { source: Source }) {
  const safe = /^https:\/\//i.test(s.url);
  return (
    <li className="space-y-1 py-3 text-sm [overflow-wrap:anywhere]">
      {safe ? (
        <a
          href={s.url}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-brand underline"
        >
          {s.label} ↗
        </a>
      ) : (
        <strong>{s.label}</strong>
      )}
      <p className="text-muted">{s.url}</p>
      <p className="font-semibold">
        {s.error
          ? (problems[s.error] ?? "Errore") + " · " + s.failures + " tentativi falliti"
          : s.checked
            ? s.format?.toUpperCase()
            : "In attesa del primo controllo"}
        {s.status ? " · HTTP " + s.status : ""}
        {s.changed ? " · Modifica rilevata il " + date(s.changedAt) : ""}
      </p>
      <p className="text-muted">
        Controllo: {date(s.checked)} · Prossimo tentativo: {date(s.next)}
      </p>
    </li>
  );
}
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
export default async function Quality({ searchParams }: Props) {
  const allowed = visibleModules((await auth())?.user?.id ?? "");
  if (!allowed.length) notFound();
  const filters = await searchParams;
  const selected = allowed.find((id) => id === filters.modulo);
  const q = typeof filters.q === "string" ? filters.q.trim().slice(0, 100) : "";
  const state = states.findIndex((_, i) => String(i) === filters.stato);
  const level = Math.max(0, state);
  const page = Math.min(100000, Math.max(1, Math.trunc(Number(filters.pagina) || 1)));
  const href = (s: number, p = 1) =>
    "/cms/qualita?" + new URLSearchParams({ q, modulo: selected ?? "", stato: String(s), pagina: String(p) });
  const [result] = await prisma.$queryRawUnsafe<Result[]>(
    dashboardSql,
    selected ? [selected] : allowed,
    level,
    q,
    (page - 1) * 20,
  );
  const count = Object.values(result.counts).reduce((a, b) => a + b, 0);
  const control = "min-h-11 rounded-xl border border-line bg-white px-3 text-sm";
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8">
      <Link href="/cms" className="text-sm font-bold text-brand">
        ← Centro editoriale
      </Link>
      <header className="space-y-2">
        <h1 className="text-3xl font-bold text-ink">Qualità editoriale</h1>
        <p className="text-muted">Ultimo controllo automatico: {date(result.latest)} · Orario italiano</p>
        <p className="text-sm font-semibold">
          {result.origins} fonti distinte · {result.due} controlli in coda
        </p>
        {process.env.CMS_MONITOR_ENABLED === "false" ? (
          <p role="status" className="rounded-lg bg-amber-50 p-3 text-amber-950">
            Monitoraggio automatico sospeso.
          </p>
        ) : result.latest && stale(result.latest.toISOString(), 48) ? (
          <p role="status" className="rounded-lg bg-amber-50 p-3 text-amber-950">
            Nessun controllo nelle ultime 48 ore. Verifica la pianificazione del processo.
          </p>
        ) : null}
        <p className="max-w-3xl text-sm leading-6">
          Controlla prima i collegamenti interrotti e le fonti cambiate. Dopo il confronto aggiorna la data di
          verifica e ripubblica dall’editor.
        </p>
      </header>
      <nav aria-label="Filtra per stato" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {states.map(([label, color], i) => (
          <Link
            key={label}
            href={href(i)}
            prefetch={false}
            aria-current={i === level ? "page" : undefined}
            className={
              color + " rounded-2xl p-4 text-sm font-semibold aria-current:ring-2 aria-current:ring-brand"
            }
          >
            <span className="mb-1 block text-3xl font-bold tabular-nums">
              {i === 0 ? count : (result.counts[i] ?? 0)}
            </span>
            {label}
          </Link>
        ))}
      </nav>
      <form className="flex flex-wrap gap-2" action="/cms/qualita">
        <input type="hidden" name="stato" value={level} />
        <input
          className={control + " min-w-0 flex-1"}
          type="search"
          aria-label="Titolo o indirizzo"
          name="q"
          maxLength={100}
          defaultValue={q}
          placeholder="Titolo o indirizzo"
        />
        <select className={control} name="modulo" aria-label="Modulo" defaultValue={selected ?? ""}>
          <option value="">Tutti i moduli</option>
          {allowed.map((id) => (
            <option key={id} value={id}>
              {modules[id].title}
            </option>
          ))}
        </select>
        <button className="min-h-11 rounded-xl bg-brand px-5 font-semibold text-white">Cerca</button>
      </form>
      <section className="space-y-3" aria-label="Contenuti pubblicati">
        <h2 className="font-bold">{result.matches} risultati</h2>
        {result.items.map((item) => (
          <article
            key={item.module + "/" + item.slug}
            className="rounded-2xl border border-line bg-white p-5"
          >
            <div className="flex flex-wrap items-start gap-4">
              <div className="min-w-0 flex-1 space-y-2">
                <span
                  className={
                    "inline-block rounded-full px-3 py-1 text-xs font-bold " + states[item.severity][1]
                  }
                >
                  {states[item.severity][0]}
                </span>
                <h3 className="text-lg font-bold [overflow-wrap:anywhere]">{item.title}</h3>
                <p className="text-sm">{reason(item)}</p>
                <p className="text-sm text-muted">
                  {modules[item.module].title} · Revisione:{" "}
                  {item.reviewed?.split("-").reverse().join("/") ?? "Assente"}
                </p>
              </div>
              <Link
                href={"/cms/" + item.module + "?slug=" + encodeURIComponent(item.slug)}
                prefetch={false}
                className={control + " inline-flex items-center font-bold text-brand"}
              >
                {item.module === "guide" && item.changes ? "Apri editor e confronta →" : "Apri editor →"}
              </Link>
            </div>
            <details className="mt-3 border-t border-line pt-3">
              <summary className="cursor-pointer font-semibold text-brand">
                Fonti e controlli ({item.total})
              </summary>
              <ul className="divide-y divide-line">
                {item.links.map((s) => (
                  <SourceRow key={s.url} source={s} />
                ))}
              </ul>
            </details>
          </article>
        ))}
        {!result.items.length && (
          <p>
            Nessun contenuto in questa selezione.{" "}
            <Link className="text-brand underline" href="/cms/qualita">
              Azzera filtri
            </Link>
          </p>
        )}
      </section>
      <nav aria-label="Pagine" className="flex items-center justify-between gap-3 text-brand">
        {page > 1 && (
          <Link prefetch={false} href={href(level, page - 1)}>
            ← Precedente
          </Link>
        )}
        {result.matches > 20 && (
          <span>
            Pagina {page} di {Math.ceil(result.matches / 20)}
          </span>
        )}
        {result.matches > 20 * page && (
          <Link prefetch={false} href={href(level, page + 1)}>
            Successiva →
          </Link>
        )}
      </nav>
      <details className="text-sm leading-6 text-muted">
        <summary className="cursor-pointer font-bold">Come vengono assegnati gli stati?</summary>
        <p>
          Un errore 404 o 410, oppure tre errori consecutivi, richiedono attenzione prioritaria. Le modifiche
          indicano differenze nel testo HTML o nel file PDF rispetto alla revisione, anche solo grafiche per i
          PDF.
        </p>
        <p>
          Una revisione più vecchia di 90 giorni, una fonte mancante o un controllo fallito o arretrato
          richiedono una verifica. Il primo controllo stabilisce il riferimento. Il monitoraggio non certifica
          la correttezza dei contenuti.
        </p>
      </details>
    </main>
  );
}
