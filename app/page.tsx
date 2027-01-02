import PlanCards from "@/components/pratiche/PlanCards";
import GoalArt from "@/components/ui/GoalArt";
import GuideTopicIcon from "@/components/pratiche/GuideTopicIcon";
import Link from "next/link";
import GuideSearchForm from "@/components/pratiche/GuideSearchForm";
import PricingCardPro from "@/components/PricingCardPro";
import { TEXTS } from "@/lib/config/texts";
import { praticheEnabled } from "@/lib/pratiche/feature";
import { cafPath, guideTopics, supportsCaf } from "@/lib/pratiche/guide-navigation";
import { guideCards } from "@/lib/pratiche/public-guides";

export const dynamic = "force-dynamic";

const featuredSlugs = ["preparazione-dsu-isee", "cambio-residenza", "assegno-unico"];

const action = "inline-flex min-h-11 items-center font-semibold text-brand underline decoration-brand/30 underline-offset-4 hover:decoration-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

export default async function Home() {
  if (!praticheEnabled()) return <DocumentHome />;
  const guides = await guideCards(featuredSlugs);
  const featured = featuredSlugs.flatMap((slug) => {
    const guide = guides.find((entry) => entry.slug === slug);
    return guide ? [guide] : [];
  });

  return (
    <main className="flex-1">
      <section className="vd-start">
        <div className="mx-auto max-w-6xl px-4 pb-6 pt-7 sm:px-6 sm:py-10 lg:pt-14">
          <div className="mx-auto max-w-3xl sm:text-center">
            <h1 className="vd-title">Pratiche in ordine.<br />Spese sotto <span>controllo<svg aria-hidden="true" viewBox="0 0 240 15" preserveAspectRatio="none"><path d="M3 11Q110 -6 237 8Q128 3 4 15Z" fill="currentColor"/></svg></span>.</h1>
            <p className="mt-4 text-base leading-6 text-muted sm:text-lg">Guide ed esempi gratuiti, anche senza account.</p>
            <div className="mx-auto mt-5 max-w-2xl text-left sm:mt-6"><GuideSearchForm id="home-search" label="Cerca per bisogno o argomento" /></div>
          </div>
          <div className="mt-5 grid gap-3 md:grid-cols-2 md:gap-5 sm:mt-7">
            <section className="vd-goal vd-paper" aria-labelledby="prepare-title">
              <GoalArt/>
              <h2 id="prepare-title">Preparo una pratica</h2>
              <p>Scopri cosa serve e stampa la tua lista.</p>
              <Link className="vd-go" href="/guide">Leggi le guide gratuite <span aria-hidden="true">→</span></Link>
              <div>{guides.some(supportsCaf) ?
                <Link href={cafPath}>ISEE al CAF <span aria-hidden="true">·</span> Prepara il promemoria <span aria-hidden="true">↗</span></Link> :
                <Link href="/guide?q=Ho+cambiato+casa">Ho cambiato casa →</Link>}</div>
            </section>
            <section className="vd-goal vd-money" aria-labelledby="money-title">
              <GoalArt bill/>
              <h2 id="money-title">Controllo le spese</h2>
              <p>Bolletta di esempio · 12&nbsp;€ in più per un ricalcolo.</p>
              <Link className="vd-go" href="/analisi?tipo=bolletta">Leggi la bolletta <span aria-hidden="true">→</span></Link>
              <div><Link href="/guide?q=risparmiare">Voglio risparmiare <span aria-hidden="true">↗</span></Link>
              <Link href="/analisi?tipo=busta-paga">Busta paga <span aria-hidden="true">↗</span></Link></div>
            </section>
          </div>
        </div>
      </section>
      <div className="mx-auto max-w-6xl space-y-9 px-4 py-7 sm:px-6 sm:py-10">
        <Link href="/bonus" className="flex min-h-12 items-center justify-between gap-3 rounded-2xl border border-teal-200 bg-teal-50 p-4 font-bold text-brand-dark hover:underline">Quali bonus e agevolazioni posso verificare? <span aria-hidden>→</span></Link>
        <PlanCards />
        <section aria-labelledby="home-topics">
          <h2 id="home-topics" className="text-2xl font-bold tracking-tight text-ink">Esplora per argomento</h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {guideTopics.map(({ id, title, description, href }) => <li key={id}>
              <Link href={href} className="vd-card group flex h-full items-center gap-3 p-4 lg:flex-col lg:items-start hover:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
                <GuideTopicIcon topic={id} />
                <span className="min-w-0 flex-1"><span className="font-semibold text-ink group-hover:text-brand">{title}</span>
                <span className="mt-1 block text-sm leading-6 text-muted">{description}</span></span>
                <span aria-hidden="true" className="text-brand lg:hidden">→</span>
              </Link>
            </li>)}
          </ul>
        </section>
        {featured.length > 0 && <section aria-labelledby="home-featured">
          <h2 id="home-featured" className="text-2xl font-bold tracking-tight text-ink">Guide in evidenza</h2>
          <ul className="mt-4 grid gap-3 md:grid-cols-3">
            {featured.map(({ slug, title, description }) => <li key={slug} className="vd-card relative px-5 pb-5 pt-3">
              <Link href={`/guide/${slug}`} className={action + " after:absolute after:inset-0"}>{title}</Link>
              <p className="text-sm leading-6 text-muted">{description}</p>
            </li>)}
          </ul>
        </section>}
        <section aria-labelledby="home-how" className="rounded-2xl bg-brand-soft p-5 sm:p-7">
          <h2 id="home-how" className="text-2xl font-bold tracking-tight text-ink">Come preparare una pratica</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-6 text-ink">
            <li>Apri una guida gratuita e consulta i requisiti e le fonti.</li>
            <li>Spunta le voci sul dispositivo. Puoi stampare la lista o accedere per salvarla.</li>
            <li>Quando hai tutto pronto, segui le indicazioni per la sede o il servizio ufficiale.</li>
          </ol>
        </section>
      </div>
    </main>
  );
}

function DocumentHome() {
  return (
    <main className="flex-1">
      <section className="border-b border-line bg-white">
        <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-20">
          <h1 className="text-4xl font-bold tracking-tight text-ink sm:text-6xl">Capisci meglio bollette e buste paga.</h1>
          <p className="mt-4 max-w-xl text-lg leading-7 text-muted">Carica un documento per leggere le voci principali e capire quali punti meritano una verifica.</p>
          <Link href="/analisi" className={`${action} mt-5`}>Analizza un documento</Link>
        </div>
      </section>
      <section id="prezzi" className="mx-auto w-full max-w-4xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="text-center"><p className="text-xs font-bold uppercase tracking-[0.14em] text-brand">Analisi documenti</p><h2 className="mt-3 text-3xl font-bold tracking-tight text-ink sm:text-4xl">{TEXTS.pricing.title}</h2><p className="mt-3 text-muted">Questi piani riguardano l’analisi di bollette e buste paga.</p></div>
        <div className="mt-10 grid gap-6 sm:grid-cols-2">
          <div className="flex h-full flex-col rounded-2xl border border-line bg-white p-6">
            <span className="mb-4 self-start rounded-full bg-chip px-2 py-0.5 text-[11px] font-semibold text-muted">{TEXTS.pricing.free.badge}</span>
            <p><span className="font-mono text-3xl font-bold text-ink">{TEXTS.pricing.free.price}</span><span className="text-sm text-muted"> / {TEXTS.pricing.free.period}</span></p>
            <ul className="mt-6 flex-1 space-y-2.5 text-sm text-ink">{TEXTS.pricing.free.features.map((feature) => <li key={feature} className="flex items-start gap-2"><span aria-hidden="true" className="font-bold text-success">✓</span><span>{feature}</span></li>)}</ul>
            <Link href="/register" className="mt-6 inline-flex min-h-12 items-center justify-center rounded-lg border border-brand px-5 font-semibold text-brand transition-colors hover:bg-brand-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">{TEXTS.pricing.free.cta}</Link>
          </div>
          <PricingCardPro />
        </div>
        <p className="mt-8 text-center text-sm text-muted">{TEXTS.pricing.dataNote}</p>
      </section>
    </main>
  );
}
