import {SampleSavings} from "@/components/BollettaDecisionSummary";
import {FollowUp} from "@/components/ReportActions";
import Link from "next/link";
import PeriodComparison from "@/components/PeriodComparison";
import { exampleHistory } from "@/lib/insights/examples";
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
    period: "Luce · Aprile · 180 kWh",
    rows: [
      ["Spesa per i consumi", "48,60 €", "180 kWh a 0,27 € per kWh. Controlla se i consumi sono letti o stimati e quanti giorni copre la fattura."],
      ["Quote fisse e potenza", "18,00 €", "In questo esempio rimangono uguali a marzo. Controlla anche i costi che paghi indipendentemente dai consumi."],
      ["Ricalcolo", "+12,00 €", "Il fornitore ha corretto una stima precedente. Cerca nella fattura il periodo ricalcolato e le letture utilizzate."],
      ["Imposte e IVA", "7,80 €", "Sono già comprese nel totale da pagare."],
    ],
    action: "Analizza la tua bolletta",
  },
  "busta-paga": {
    title: "Busta paga",
    question: "Perché il netto è sceso?",
    period: "Cedolino · Aprile",
    rows: [
      ["Competenze lorde", "2.100,00 €", "In questo esempio il lordo è uguale a quello di marzo. Se cambia, confronta anche ore e voci variabili."],
      ["Contributi", "−193,00 €", "È la parte dei contributi trattenuta in questo cedolino."],
      ["Trattenute fiscali", "−298,75 €", "Nell’esempio questa voce raggruppa le imposte ordinarie del mese."],
      ["Conguaglio a debito", "−60,00 €", "È una rettifica aggiuntiva. Cerca il periodo di riferimento e controlla se sono previste altre rate."],
    ],
    action: "Analizza la tua busta paga",
  },
};

export default async function Examples({ searchParams }: { searchParams: Promise<{ tipo?: string }> }) {
  const type = (await searchParams).tipo === "busta-paga" ? "busta-paga" : "bolletta";
  const sample = examples[type];
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-28 pt-4 text-ink sm:px-6 sm:pt-8">
      <h1 className="text-2xl font-bold tracking-tight sm:text-4xl">{sample.question}</h1>
      <p className="mt-1 text-sm leading-6">Esempio gratuito con dati inventati · senza account</p>
      <nav aria-label="Scegli un esempio" className="mt-3 grid max-w-sm grid-cols-2 gap-1 rounded-xl border border-line bg-white p-1">
        {Object.entries(examples).map(([key, item]) => (
          <Link key={key} href={"/analisi?tipo=" + key} aria-current={key === type ? "page" : undefined}
            className="rounded-lg py-3 text-center font-semibold text-brand hover:underline aria-[current=page]:bg-brand aria-[current=page]:text-white">{item.title}</Link>
        ))}
      </nav>
      <div className="mt-4 grid items-start gap-6 md:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <article className="overflow-hidden rounded-2xl border border-line bg-white" key={type}>
          <h2 className="bg-ink px-4 py-3 text-sm font-bold text-white">Esempio · {sample.period}</h2>
          <PeriodComparison payroll={type === "busta-paga"} demo periodHistory={exampleHistory(type === "busta-paga")} />
          <div className="p-5 sm:p-7">
            <h3 className="font-bold">Come si arriva al totale di aprile</h3>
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
          </div>
          {type==="bolletta" && <SampleSavings/>}
          <FollowUp payroll={type==="busta-paga"}/>
        </article>
        <aside className="rounded-2xl border border-line bg-white p-5 sm:p-6">
          <h2 className="text-xl font-bold">Vuoi usare il tuo documento?</h2>
          <p className="mt-3 text-sm leading-6">Accedi e scegli un PDF, JPG o PNG fino a 10 MB. Puoi controllare file e profilo prima dell’invio.</p>
          <p className="mt-3 text-sm leading-6">L’analisi automatica può sbagliare. Le voci disponibili dipendono dal file. Carica un documento per volta nello stesso profilo. Con due periodi diversi dello stesso tipo e dello stesso fornitore o datore di lavoro, il confronto appare nel report senza consumare altre analisi.</p>
          <p className="mt-4 border-t border-line pt-4 text-sm leading-6"><strong>Piano gratuito</strong> · {ANALYSIS_LIMITS.FREE} analisi al mese<br /><strong>PRO</strong> · {ANALYSIS_LIMITS.PRO} al mese e oscuramento manuale prima dell’invio</p>
          <AnalysisPrivacy />
          <Link href="/analyze" prefetch={false} className="mt-2 flex min-h-12 items-center justify-center rounded-xl bg-brand px-3 py-3 text-center font-semibold text-white hover:bg-brand-dark">{sample.action}</Link>
        </aside>
      </div>
    </main>
  );
}
