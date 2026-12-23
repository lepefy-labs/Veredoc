import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { praticheEnabled } from "@/lib/pratiche/feature";
import { guideNavigation, guideTopics, guideSearch, cafPath, supportsCaf } from "@/lib/pratiche/guide-navigation";
import { publicGuides } from "@/lib/pratiche/public-guides";
import OfficialGuideLink from "@/components/pratiche/OfficialGuideLink";
import GuideSearchForm from "@/components/pratiche/GuideSearchForm";
import GuideSearchMeasurement from "@/components/pratiche/GuideSearchMeasurement";
import GuideTopicIcon from "@/components/pratiche/GuideTopicIcon";

export const dynamic = "force-dynamic";

const title = "Guide per le pratiche | Veredoc";
const description = "Trova guide gratuite e servizi ufficiali per permessi, cittadinanza, residenza, bollette, ISEE e bonus per le famiglie.";
const linkClass = "inline-flex min-h-11 items-center font-semibold text-brand underline decoration-brand/30 underline-offset-4 hover:decoration-brand";

type Props = { searchParams: Promise<{ q?: string | string[] }> };

function searchQuery(value: string | string[] | undefined) {
  return typeof value === "string" ? value.trim().slice(0, 120) : "";
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const query = searchQuery((await searchParams).q);
  return {
    title, description,
    alternates: { canonical: "/guide" },
    openGraph: { title, description, url: "/guide", type: "website" },
    ...(query ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function GuidesPage({ searchParams }: Props) {
  if (!praticheEnabled()) notFound();
  const [guides, { q }] = await Promise.all([publicGuides(), searchParams]);
  const query = searchQuery(q);
  const { results, prompt, hint, permitStatus } = guideSearch(guides, query);

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
      <div className="grid grid-cols-1 items-center gap-5 rounded-3xl bg-brand-dark p-5 text-white sm:p-8 lg:grid-cols-[4fr_5fr] lg:gap-10">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">Guide per le pratiche</h1>
          {!query && <p className="mt-3 leading-7">Scopri quali documenti servono, dove inviare la richiesta e come seguirla. Puoi usare e stampare le checklist senza registrarti.</p>}
        </div>
        <GuideSearchForm id="guide-search" query={query} />
      </div>
      {!query && guides.some(supportsCaf) && <Link href={cafPath} className="mt-4 flex min-h-12 flex-wrap items-center justify-between gap-x-4 rounded-xl border border-teal-200 bg-teal-50 px-5 py-3 font-semibold text-teal-950 hover:underline">
        Prepara l’appuntamento ISEE al CAF <span className="text-sm">Apri il promemoria →</span>
      </Link>}

      {query ? (
        <section aria-labelledby="search-results" className="mt-8">
          <GuideSearchMeasurement key={query} hasResults={results.length > 0} />
          <h2 id="search-results" className="text-xl font-bold wrap-anywhere text-ink">Risultati per «{query}»</h2>
          {prompt && results.length > 0 && <p className="mt-4 text-lg font-semibold">{prompt}</p>}
          {hint && results.length > 0 && <p className="mt-1 max-w-2xl leading-6">{hint}</p>}
          {permitStatus && <div className="mt-3">
            {permitStatus.authority
              ? <OfficialGuideLink href={permitStatus.href} subject="ricerca-guide" className={linkClass}>Sì, controlla lo stato su {permitStatus.authority} ↗</OfficialGuideLink>
              : <Link href={permitStatus.href} className={linkClass}>Sì, controlla lo stato della domanda</Link>}
            <p className="mt-2 font-semibold">Se devi ancora presentarla, scegli il tipo di permesso</p>
            <Link href="/guide/temi/permessi-e-cittadinanza" className={linkClass}>Non so da dove iniziare</Link>
          </div>}
          {results.length ? (
            <ul className="mt-4 grid max-w-3xl gap-3">
              {results.map(({ title, href, description, authority }) => (
                <li key={href + title} className="relative rounded-xl border border-line bg-white px-5 py-4 hover:border-brand focus-within:ring-2 focus-within:ring-brand">
                  <p className="text-sm font-medium text-ink">
                    {authority ? "Sito ufficiale · " + authority + " ↗" : href.startsWith("/analisi?") ? "Esempio gratuito · Senza accesso" :
                      href === cafPath ? "Promemoria gratuito" : "Guida gratuita"}
                  </p>
                  <h3 className="mt-1 text-lg font-semibold text-brand">
                    {authority
                      ? <OfficialGuideLink href={href} subject="ricerca-guide" className="after:absolute after:inset-0 hover:underline">{title}</OfficialGuideLink>
                      : <Link href={href} className="after:absolute after:inset-0 hover:underline">{title}</Link>}
                  </h3>
                  <p className="mt-1 text-sm leading-6 text-ink">{description}</p>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-4 max-w-2xl rounded-xl border border-line bg-white p-5">
              <p className="font-semibold">Non abbiamo trovato un percorso per questa richiesta.</p>
              <p className="mt-1">Prova con poche parole o scegli un esempio da cui ripartire.</p>
              <div className="mt-2 flex flex-wrap gap-x-5">
                {["ISEE", "Cambio di residenza", "Bolletta", "Busta paga"].map((term) =>
                  <Link key={term} className={linkClass} href={"/guide?q=" + encodeURIComponent(term)}>{term}</Link>)}
              </div>
            </div>
          )}
          <Link href="/guide" className={linkClass}>Torna a tutte le guide</Link>
        </section>
      ) : null}

      <nav aria-label="Argomenti delle guide" className="mt-9">
        <h2 className="text-xl font-bold text-ink">Esplora per argomento</h2>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {guideTopics.map(({ id, title, description, href }) => (
            <li key={id}>
              <Link href={href} className="group flex h-full gap-3 rounded-2xl border border-line bg-white p-4 hover:border-brand/50 hover:shadow-sm lg:flex-col">
                <GuideTopicIcon topic={id} />
                <span>
                  <span className="font-bold text-ink underline-offset-4 group-hover:text-brand group-hover:underline">{title}</span>
                  <span className="mt-1 block text-sm leading-6 text-muted">{description}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {!query && [...guideTopics, { id: "altre", title: "Altre guide" }].map(({ id, title }) => {
        const entries = guides.filter(({ slug }) => (guideNavigation[slug]?.topic ?? "altre") === id);
        if (!entries.length) return null;
        return (
          <section key={id} id={id} aria-labelledby={`topic-${id}`} className="mt-9 scroll-mt-24">
            <h2 id={`topic-${id}`} className="text-xl font-bold text-ink">{title}</h2>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2">
              {entries.map(({ slug, title, description, guide }) => (
                <li key={slug} className="relative flex flex-col rounded-2xl border border-line bg-white p-5 hover:border-brand/50 focus-within:ring-2 focus-within:ring-brand">
                  <h3 className="text-lg font-semibold text-brand-dark"><Link href={`/guide/${slug}`} className="after:absolute after:inset-0 hover:underline">{title}</Link></h3>
                  <p className="mt-2 flex-1 text-sm leading-6 text-ink">{description}</p>
                  <p className="mt-4 flex items-center justify-between border-t border-line pt-3 text-sm text-muted">
                    {guide.documents.length} {guide.documents.length === 1 ? "voce" : "voci"} in lista · {guide.steps.length} {guide.steps.length === 1 ? "passaggio" : "passaggi"}
                    <span aria-hidden="true" className="font-bold text-brand">→</span>
                  </p>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {!query && !guides.length && <p className="mt-8 text-muted">Le guide sono in aggiornamento.</p>}
      <Link href="/per-i-caf" className={`mt-8 text-sm ${linkClass}`}>Lavori in un CAF?</Link>
    </main>
  );
}
