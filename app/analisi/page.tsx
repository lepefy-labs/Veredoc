import Link from "next/link";
import AnalysisPrivacy from "@/components/AnalysisPrivacy";
import { ANALYSIS_LIMITS } from "@/lib/config/constants";

export const metadata = {
  title: "Capire bollette e buste paga con esempi",
  description: "Esplora due esempi gratuiti prima di scegliere se analizzare una bolletta o un cedolino.",
  alternates: { canonical: "https://www.veredoc.it/analisi" },
};

const examples = {
  bolletta: {
    title: "Bolletta",
    question: "Perché pago di più?",
    amount: "86,40 €",
    metric: "Totale da pagare",
    period: "Luce · Aprile · 180 kWh",
    rows: [
      ["Spesa per i consumi", "48,60 €", "180 kWh a 0,27 € per kWh. Controlla se i consumi sono letti o stimati e quanti giorni copre la fattura."],
      ["Quote fisse e potenza", "18,00 €", "In questo esempio rimangono uguali a marzo. Controlla anche i costi che paghi indipendentemente dai consumi."],
      ["Ricalcolo", "+12,00 €", "Il fornitore ha corretto una stima precedente. Cerca nella fattura il periodo ricalcolato e le letture utilizzate."],
      ["Imposte e IVA", "7,80 €", "Sono già comprese nel totale da pagare."],
    ],
    change: "12,00 € in più rispetto a marzo",
    reason: "A marzo il totale era 74,40 €. In questo esempio i consumi sono identici e la differenza viene dal ricalcolo.",
    ask: "Chiedi al fornitore",
    message: "A quali letture si riferiscono i 12 € di ricalcolo? Potete mostrarmi il dettaglio?",
    action: "Analizza la tua bolletta",
  },
  "busta-paga": {
    title: "Busta paga",
    question: "Perché il netto è sceso?",
    amount: "1.548,25 €",
    metric: "Netto in busta",
    period: "Cedolino · Aprile",
    rows: [
      ["Competenze lorde", "2.100,00 €", "In questo esempio il lordo è uguale a quello di marzo. Se cambia, confronta anche ore e voci variabili."],
      ["Contributi", "−193,00 €", "È la parte dei contributi trattenuta in questo cedolino."],
      ["Trattenute fiscali", "−298,75 €", "Nell’esempio questa voce raggruppa le imposte ordinarie del mese."],
      ["Conguaglio a debito", "−60,00 €", "È una rettifica aggiuntiva. Cerca il periodo di riferimento e controlla se sono previste altre rate."],
    ],
    change: "60,00 € in meno rispetto a marzo",
    reason: "A marzo il netto era 1.608,25 €. Qui il lordo e le trattenute ordinarie sono invariati. La differenza viene dal conguaglio.",
    ask: "Chiedi all’ufficio paghe",
    message: "A quale periodo si riferisce il conguaglio di 60 €? Sono previste altre trattenute?",
    action: "Analizza la tua busta paga",
  },
};

export default async function Examples({ searchParams }: { searchParams: Promise<{ tipo?: string }> }) {
  const type = (await searchParams).tipo === "busta-paga" ? "busta-paga" : "bolletta";
  const sample = examples[type];
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-28 pt-8 text-ink sm:px-6 sm:pt-12">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Capisci le voci del documento</h1>
      <p className="mt-3 leading-6">Esplora un esempio gratuito con dati inventati. Non serve un account e non consumi analisi.</p>
      <nav aria-label="Scegli un esempio" className="mt-5 grid max-w-sm grid-cols-2 gap-1 rounded-xl border border-line bg-white p-1">
        {Object.entries(examples).map(([key, item]) => (
          <Link key={key} href={"/analisi?tipo=" + key} aria-current={key === type ? "page" : undefined}
            className="rounded-lg py-3 text-center font-semibold text-brand hover:underline aria-[current=page]:bg-brand aria-[current=page]:text-white">{item.title}</Link>
        ))}
      </nav>
      <div className="mt-6 grid items-start gap-6 md:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <article className="overflow-hidden rounded-2xl border border-line bg-white" key={type}>
          <div className="bg-brand-dark p-5 text-white sm:p-7">
            <p className="text-sm font-semibold">Esempio · {sample.period}</p>
            <h2 className="mt-4 text-2xl font-bold">{sample.question}</h2>
            <p className="mt-5 text-sm">{sample.metric}</p>
            <p className="mt-1 text-4xl font-bold tabular-nums">{sample.amount}</p>
            <p className="mt-3 font-semibold">{sample.change}</p>
          </div>
          <div className="p-5 sm:p-7">
            <p className="leading-6">{sample.reason}</p>
            <h3 className="mt-6 font-bold">Come si arriva al totale</h3>
            <p className="mt-1 text-sm text-muted">Apri una voce per capire cosa controllare.</p>
            <div className="mt-3 divide-y divide-line border-y border-line">
              {sample.rows.map(([label, amount, hint]) => (
                <details key={label} className="group">
                  <summary className="flex cursor-pointer items-center gap-2 py-4 text-sm font-medium hover:text-brand">
                    <span aria-hidden="true" className="font-bold text-brand group-open:rotate-90">›</span>
                    {label}<span className="ml-auto shrink-0 font-semibold tabular-nums">{amount}</span>
                  </summary>
                  <p className="pb-4 pl-4 text-sm leading-6">{hint}</p>
                </details>
              ))}
            </div>
            <div className="mt-5 rounded-xl bg-brand-soft p-4">
              <h3 className="font-semibold">{sample.ask}</h3>
              <p className="mt-1 leading-6">«{sample.message}»</p>
            </div>
          </div>
        </article>
        <aside className="rounded-2xl border border-line bg-white p-5 sm:p-6">
          <h2 className="text-xl font-bold">Vuoi usare il tuo documento?</h2>
          <p className="mt-3 text-sm leading-6">Accedi e scegli un PDF, JPG o PNG fino a 10 MB. Puoi controllare file e profilo prima dell’invio.</p>
          <p className="mt-3 text-sm leading-6">L’analisi automatica può sbagliare. Le voci disponibili dipendono dal file. Per confrontare i mesi tieni a portata di mano anche il documento precedente.</p>
          <p className="mt-4 border-t border-line pt-4 text-sm leading-6"><strong>Piano gratuito</strong> · {ANALYSIS_LIMITS.FREE} analisi al mese<br /><strong>PRO</strong> · {ANALYSIS_LIMITS.PRO} al mese e oscuramento manuale prima dell’invio</p>
          <AnalysisPrivacy />
          <Link href="/analyze" prefetch={false} className="mt-2 flex min-h-12 items-center justify-center rounded-xl bg-brand px-3 py-3 text-center font-semibold text-white hover:bg-brand-dark">{sample.action}</Link>
        </aside>
      </div>
    </main>
  );
}
