import { guideEvidence } from "@/lib/pratiche/assistant-evidence";
import { plans, planKey } from "@/lib/pratiche/life-plans";
import { praticheEnabled } from "@/lib/pratiche/feature";
import PlanBuilder from "@/components/pratiche/PlanBuilder";
import ChecklistArt from "@/components/ui/ChecklistArt";
import GuideTopicIcon from "@/components/pratiche/GuideTopicIcon";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import CafChecklist from "@/components/pratiche/CafChecklist";
import GuideChecks from "@/components/pratiche/GuideChecks";
import GuideSimulation from "@/components/pratiche/GuideSimulation";
import { GuideYear } from "@/components/pratiche/GuideJourney";
import GuideDecision from "@/components/pratiche/GuideDecision";
import { ChecklistSession } from "@/components/pratiche/ChecklistAccount";
import { checklistAccount } from "@/lib/pratiche/saved-checklists";
import type { ChecklistKey } from "@/lib/pratiche/checklist-state";
import GuideAssistant from "@/components/pratiche/GuideAssistant";
import PracticalGuide from "@/components/pratiche/PracticalGuide";
import OfficialGuideLink from "@/components/pratiche/OfficialGuideLink";
import { guideCards, publicGuide, publicGuides } from "@/lib/pratiche/public-guides";
import { cafPath, guideNavigation, guideTopics, supportsCaf } from "@/lib/pratiche/guide-navigation";

export const dynamic = "force-dynamic";

const origin = "https://www.veredoc.it";
const reviewDateFormat = new Intl.DateTimeFormat("it-IT", { dateStyle: "long", timeZone: "UTC" });

const relatedSlugs: Readonly<Record<string, readonly string[]>> = {
  "permesso-soggiorno-lavoro": ["conversione-permesso-soggiorno", "permesso-ue-lungo-periodo", "controllare-permesso-di-soggiorno"],
  "permesso-soggiorno-studio": ["conversione-permesso-soggiorno", "controllare-permesso-di-soggiorno"],
  "permesso-ue-lungo-periodo": ["permesso-soggiorno-lavoro", "permesso-soggiorno-motivi-familiari", "controllare-permesso-di-soggiorno"],
  "conversione-permesso-soggiorno": ["permesso-soggiorno-studio", "permesso-soggiorno-lavoro", "controllare-permesso-di-soggiorno"],
  "coesione-familiare": ["ricongiungimento-familiare", "permesso-soggiorno-motivi-familiari", "controllare-permesso-di-soggiorno"],
  "permesso-soggiorno-motivi-familiari": ["coesione-familiare", "ricongiungimento-familiare", "controllare-permesso-di-soggiorno"],
  "ricongiungimento-familiare": ["coesione-familiare", "permesso-soggiorno-motivi-familiari", "controllare-permesso-di-soggiorno"],
  "controllare-permesso-di-soggiorno": ["permesso-soggiorno-motivi-familiari", "ricongiungimento-familiare"],
  "cittadinanza-italiana-per-residenza": ["cambio-residenza", "certificati-anagrafici"],
  "cambio-residenza": ["voltura-o-subentro-luce-gas", "tari-trasloco", "cambio-medico"],
  "tari-trasloco": ["cambio-residenza", "voltura-o-subentro-luce-gas"],
  "cambio-medico": ["cambio-residenza", "primo-pediatra"],
  "dichiarazione-nascita": ["primo-pediatra", "assegno-unico", "bonus-nuovi-nati-2026"],
  "primo-pediatra": ["dichiarazione-nascita", "cambio-medico", "assegno-unico"],
  naspi: ["siisl-pad", "dis-coll", "isee-corrente"],
  "dis-coll": ["naspi", "siisl-pad", "isee-corrente"],
  "siisl-pad": ["naspi", "dis-coll"],
  "preparazione-dsu-isee": ["assegno-unico", "bonus-asilo-nido", "isee-corrente", "bonus-sociale-luce-gas-acqua", "bonus-nuovi-nati-2026"],
  "assegno-unico": ["preparazione-dsu-isee", "bonus-asilo-nido", "bonus-nuovi-nati-2026"],
  "bonus-asilo-nido": ["preparazione-dsu-isee", "assegno-unico", "bonus-nuovi-nati-2026"],
  "bonus-sociale-luce-gas-acqua": ["preparazione-dsu-isee", "isee-corrente", "come-leggere-bolletta-luce-gas"],
  "come-leggere-bolletta-luce-gas": ["bonus-sociale-luce-gas-acqua", "voltura-o-subentro-luce-gas"],
  "voltura-o-subentro-luce-gas": ["cambio-residenza", "come-leggere-bolletta-luce-gas"],
  "isee-corrente": ["preparazione-dsu-isee", "bonus-sociale-luce-gas-acqua"],
  "bonus-nuovi-nati-2026": ["preparazione-dsu-isee", "assegno-unico", "bonus-asilo-nido"],
};

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ da?: string | string[]; modalita?: string | string[]; profilo?: string; bozza?: string }>;
};

export async function generateMetadata({ params }: Pick<Props, "params">): Promise<Metadata> {
  const { slug } = await params;
  const plan = praticheEnabled() && plans.find(p => p.slug === slug);
  if (plan) return { title: plan.title + " · Piano personale | Veredoc", description: plan.summary, alternates: { canonical: "/guide/" + slug } };
  const item = await publicGuide(slug);
  if (!item) return { robots: { index: false, follow: false } };
  const url = `/guide/${item.slug}`;
  const title = `${item.title} | Veredoc`;

  return {
    title, description: item.description,
    alternates: { canonical: url },
    openGraph: {
      title, description: item.description, url, siteName: "Veredoc", locale: "it_IT",
      ...(item.lastModified
        ? { type: "article", modifiedTime: item.lastModified }
        : { type: "website" }),
    },
    twitter: { card: "summary", title, description: item.description },
  };
}

export default async function PublicGuidePage({ params, searchParams }: Props) {
  const [{ slug }, { da, modalita, bozza, profilo }] = await Promise.all([params, searchParams]);
  const plan = praticheEnabled() && plans.find(p => p.slug === slug);
  if (plan) {
    const identity = { ...planKey(plan), profileId: profilo };
    const [account, guides] = await Promise.all([checklistAccount(identity), publicGuides()]);
    return <main className="public-guide-print mx-auto w-full max-w-4xl flex-1 px-4 pt-4 pb-24 sm:px-6 print:p-0">
      <Link href="/guide" className="inline-flex min-h-11 items-center font-semibold text-brand print:hidden">← Tutte le guide</Link>
      <ChecklistSession key={JSON.stringify(identity)} identity={identity} account={account} path={null} titles={[]} transfer={bozza === "1"}>
        <PlanBuilder guides={guides.map(g => g.slug)} />
      </ChecklistSession>
    </main>;
  }
  const item = await publicGuide(slug);
  if (!item) notFound();
  const path = item.path;
  const checks = item.checks;
  const caf = supportsCaf(item) && (da === "caf" || modalita === "caf");
  const profileParam = profilo ? "&profilo=" + encodeURIComponent(profilo) : "";
  const identity: ChecklistKey = { profileId: profilo, slug, edition: item.versionId, mode: caf ? "caf" : "guide" };
  const account = path && checks ? await checklistAccount(identity) : null;
  const withDecision = (checklist: ReactNode) => {
    const help = <GuideAssistant slug={item.slug} scope={{ live: item.live, edition: item.versionId, title: item.title, rows: guideEvidence(item.guide, checks), path }} />;
    const reminders = <GuideChecks checks={checks} />;
    if (!path || !checks) return <>{reminders}{checklist}{help}</>;
    const sources = { 0: checks[0], 1: checks[1], guide: item.guide.source };
    const cases = item.cases.map(exercise => ({
      ...exercise, source: sources[exercise.outcome.source],
    }));
    return (
      <ChecklistSession key={JSON.stringify([identity, account && account !== "unavailable" ? account.userId : account])}
        identity={identity} account={account} path={path} titles={item.guide.documents.map(({ title }) => title)} transfer={bozza === "1"}>
        {supportsCaf(item) && <GuideYear current={Number(new Intl.DateTimeFormat("it-IT", {year:"numeric", timeZone:"Europe/Rome"}).format(new Date()))} />}
        <GuideDecision path={path} sources={sources} first={caf ? checklist : undefined}>
          {!caf && checklist}
          {caf && reminders}
          <GuideSimulation cases={cases} />
          {help}
        </GuideDecision>
      </ChecklistSession>
    );
  };
  if (caf) {
    const entryPoint = da === "caf" ? "caf_pilot" : "public_guide";
    return (
      <main className="public-guide-print mx-auto w-full max-w-3xl flex-1 px-4 pb-24 pt-5 sm:px-6 sm:pt-8 print:max-w-none print:p-0">
        <nav aria-label="Percorso" className="flex flex-wrap justify-between gap-x-4 text-sm font-semibold text-brand print:hidden">
          <Link className="inline-flex min-h-11 items-center underline" href="/guide">Tutte le guide</Link>
          <Link className="inline-flex min-h-11 items-center underline" href={"/guide/" + slug + profileParam.replace("&", "?")}>Faccio da solo su INPS →</Link>
        </nav>
        <div className="vd-hero rounded-3xl border border-line p-4 sm:p-6 print:border-0 print:bg-none print:p-0">
          <h1 className="text-2xl font-bold tracking-tight sm:text-4xl print:text-2xl">Prepara l’appuntamento ISEE al CAF</h1>
          <p className="mt-2 leading-6 print:hidden">Segna cosa manca e stampa le domande per la sede. Non servono account o file.</p>
          <nav aria-label="Appuntamento CAF" className="vd-steps print:hidden">
            <a href="#documenti">1 · Lista</a><a href="#promemoria">2 · Riepilogo</a><a href="#esito">3 · Esito</a>
          </nav>
        </div>
        {withDecision(<CafChecklist />)}
        <section className="mt-6 border-t border-line pt-4 text-sm">
          <h2 className="font-semibold">Fonte e istruzioni</h2>
          <OfficialGuideLink href={item.guide.source.href} subject={slug} printable className="inline-flex min-h-11 items-center font-semibold text-brand underline">{item.guide.source.label}</OfficialGuideLink>
          {item.lastModified && <p>Guida ISEE aggiornata il <time dateTime={item.lastModified}>{reviewDateFormat.format(new Date(item.lastModified))}</time></p>}
        </section>
        <section className="mt-6 rounded-xl border border-line bg-white p-5 print:hidden">
          <h2 className="text-lg font-semibold">Preferisci presentare la DSU online?</h2>
          <p className="mt-2 text-sm leading-6">La pratica guidata ti aiuta a seguire i passaggi della DSU. Il promemoria per il CAF resta separato.</p>
          <Link href={"/pratiche/" + item.slug + "?da=" + entryPoint + profileParam} prefetch={false} className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-brand underline">Continua con la checklist</Link>
        </section>
      </main>
    );
  }
  const related = relatedSlugs[slug] ? (await guideCards([...relatedSlugs[slug]])).slice(0, 3) : [];
  const navigation = item.navigation ?? guideNavigation[slug];
  const topic = guideTopics.find(({ id }) => id === navigation?.topic);
  const isBillGuide = slug === "come-leggere-bolletta-luce-gas";
  const url = new URL(`/guide/${item.slug}`, origin).href;
  const publisher = { "@type": "Organization", name: "Veredoc", url: origin };
  const article = item.lastModified ? {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: item.title,
    description: item.description,
    url,
    mainEntityOfPage: url,
    inLanguage: "it",
    dateModified: item.lastModified,
    author: publisher,
    publisher,
  } : null;
  const entryPoint = slug === "preparazione-dsu-isee" && da === "caf" ? "caf_pilot" : "public_guide";

  return (
    <main className="public-guide-print mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-4 sm:px-6 sm:pb-12 print:max-w-none print:p-0">
      <div className="vd-hero relative mx-auto max-w-3xl rounded-3xl border border-line px-4 pt-2 pb-4 sm:px-7 sm:pt-4 sm:pb-6 lg:max-w-none lg:pr-[18rem] print:border-0 print:bg-none print:p-0">
        <div className="absolute top-1/2 right-8 hidden -translate-y-1/2 lg:block print:hidden"><ChecklistArt /></div>
        <nav aria-label="Percorso" className="print:hidden">
          <ol className="flex flex-wrap items-center gap-x-2 text-sm">
            {topic && <li aria-hidden="true" className="max-sm:hidden"><GuideTopicIcon topic={topic.id} /></li>}
            <li><Link href="/guide" className="inline-flex min-h-11 items-center font-semibold text-brand underline">Tutte le guide</Link></li>
            {topic && (
              <li>
                <span aria-hidden="true" className="mr-2 text-muted">/</span>
                <Link href={topic.href} className="inline-flex min-h-11 items-center font-semibold text-brand underline">{topic.title}</Link>
              </li>
            )}
          </ol>
        </nav>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-balance text-ink min-[375px]:text-3xl sm:text-4xl">{item.title}</h1>
        <p className="mt-2 leading-6 text-ink sm:leading-7">{item.description}</p>
        {supportsCaf(item) && (
          <Link href={cafPath + profileParam} className="mt-4 flex min-h-12 flex-wrap items-center justify-between gap-x-4 rounded-xl border border-brand/30 bg-white px-4 py-3 text-brand-dark hover:underline print:hidden">
            <strong>Hai un appuntamento al CAF?</strong>
            <span className="font-semibold">Prepara il promemoria →</span>
          </Link>
        )}
        <div className="mt-1 flex flex-wrap items-start gap-x-5 text-sm font-semibold text-brand print:hidden">
          {navigation && <details className="max-w-prose"><summary className="inline-flex min-h-11 cursor-pointer items-center">A chi serve? ↓</summary><p className="font-normal leading-6 text-ink">{navigation.audience}</p></details>}
          <a href="#assistente" className="inline-flex min-h-11 items-center underline underline-offset-4">Fai una domanda ↓</a>
        </div>
        {slug === "controllare-permesso-di-soggiorno" ? (
          <OfficialGuideLink href={item.guide.link.href} subject={slug}
            className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark print:hidden">
            Verifica lo stato sul sito ufficiale
          </OfficialGuideLink>
        ) : path && checks ? (
          <nav aria-label="Passaggi della guida" className="vd-steps max-w-lg print:hidden">
            <a href={supportsCaf(item) ? "#anno-isee" : "#documenti"}>1 · Lista<span className="sr-only"> · Vai ai documenti e alla checklist</span></a>
            <a href="#passaggi">2 · Passaggi</a>
            <a href="#esito">3 · Esito</a>
          </nav>
        ) : (
          <a href="#documenti" className="mt-2 inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark print:hidden">
            Vai ai documenti e alla checklist
          </a>
        )}
        {item.lastModified && (
          <p className="mt-3 text-sm text-muted">
            Guida aggiornata il <time dateTime={item.lastModified}>{reviewDateFormat.format(new Date(item.lastModified))}</time>
          </p>
        )}
        {article && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(article).replace(/</g, "\\u003c") }}
          />
        )}
      </div>
      <div className="mx-auto max-w-3xl lg:grid lg:max-w-none lg:grid-cols-[minmax(0,1fr)_16rem] lg:items-start lg:gap-8 print:block">
        <nav aria-label="In questa guida" className="mt-3 lg:mt-6 lg:max-h-[calc(100dvh-7rem)] lg:overflow-auto lg:sticky lg:top-24 lg:col-start-2 lg:row-start-1 lg:rounded-2xl lg:border lg:border-line lg:bg-white lg:p-5 print:hidden">
          <p className="hidden text-lg font-bold text-ink lg:block">In questa guida</p>
          <ul className="flex gap-x-2 max-lg:overflow-x-auto max-lg:p-1 max-lg:[&_a]:rounded-xl max-lg:[&_a]:border max-lg:[&_a]:border-line max-lg:[&_a]:bg-white max-lg:[&_a]:px-3 max-lg:[&_a]:whitespace-nowrap max-lg:[&_a]:no-underline lg:mt-2 lg:flex-col lg:divide-y lg:divide-line">
            {path && checks && <li><a href="#percorso" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand hover:underline">Il tuo percorso</a></li>}
            {path && checks && <li><a href="#simulazione" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand hover:underline">Simulazioni ed esempi</a></li>}
            {checks && <li><a href="#prima" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand hover:underline">Prima di iniziare</a></li>}
            {slug !== "controllare-permesso-di-soggiorno" && <li><a href="#documenti" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand hover:underline">Lista dei documenti</a></li>}
            {slug === "controllare-permesso-di-soggiorno" && <li><a href="#documenti" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand underline underline-offset-4">Dove trovare il numero</a></li>}
            <li><a href="#dove" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand underline underline-offset-4">{item.guide.destinationHeading ?? "Dove fare domanda"}</a></li>
            <li><a href="#passaggi" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand underline underline-offset-4">Passaggi da seguire</a></li>
            {item.guide.example && <li><a href="#esempio" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand underline underline-offset-4">Esempio</a></li>}
            <li><a href="#assistente" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand hover:underline">Chiedi alla guida</a></li>
            <li><a href="#fonti" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand underline underline-offset-4">Fonti ufficiali</a></li>
          </ul>
        </nav>
        <div className="min-w-0 lg:col-start-1 lg:row-start-1">
          {withDecision(<PracticalGuide beforeDestination={checks && path ? <GuideChecks checks={checks} /> : undefined} hasChecks={!!checks} guide={item.guide} checklistEdition={item.versionId} guideSlug={slug} />)}
          {item.linked && <section aria-labelledby="save-checklist" className="mt-6 rounded-xl border border-line bg-white p-5 sm:p-6 print:hidden">
            <h2 id="save-checklist" className="text-lg font-semibold text-ink">
              {isBillGuide ? "Analizza la tua bolletta" : "Apri la pratica guidata"}
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              {isBillGuide
                ? "Guarda un esempio gratuito di costi e consumi. Per usare la tua bolletta potrai accedere dopo."
                : "La pratica guidata ti aiuta a seguire i passaggi nell’account. La lista dei documenti della guida si salva separatamente."}
            </p>
            <Link href={isBillGuide ? "/analisi?tipo=bolletta" : `/pratiche/${item.slug}?da=${entryPoint}${profileParam}`} prefetch={false} className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark">
              {isBillGuide ? "Vai all’analisi della bolletta" : "Continua con la checklist"}
            </Link>
          </section>}
          {related.length > 0 && <section aria-labelledby="related-guides" className="mt-6 rounded-xl border border-line bg-white p-5 print:hidden">
            <h2 id="related-guides" className="text-lg font-semibold text-ink">Guide collegate</h2>
            <ul className="mt-2">
              {related.map((candidate) => <li key={candidate.slug}>
                <Link href={`/guide/${candidate.slug}`} className="inline-flex min-h-11 items-center text-sm font-semibold text-brand underline">
                  {candidate.title}
                </Link>
              </li>)}
            </ul>
          </section>}
        </div>
      </div>
    </main>
  );
}
