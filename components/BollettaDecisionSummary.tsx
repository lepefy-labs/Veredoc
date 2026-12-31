"use client";
import Link from "next/link";
import { useState } from "react";
import { euros } from "@/lib/ai/report-review";
import { scenario, type savingsView } from "@/lib/insights/savings";
import { RISPARMIO_MINIMO_BANNER_EURO } from "@/lib/config/constants";

type View = ReturnType<typeof savingsView>;

export function PaymentHelp({ active, toggle }: { active: boolean; toggle: () => void }) {
  return (
    <div className="text-sm leading-6">
      <button
        className="min-h-11 font-bold text-brand underline underline-offset-4"
        aria-expanded={active}
        onClick={toggle}
      >
        {active ? "Torna al confronto" : "Non riesci a pagare la bolletta?"}
      </button>
      {active && (
        <div className="rounded-xl bg-brand-soft p-4">
          <h3 className="font-bold">Verifica la scadenza e contatta il fornitore</h3>
          <p>
            Usa i recapiti sulla bolletta e chiedi se puoi pagare a rate, entro quando e con quali costi. Conserva
            la risposta.
          </p>
          <Link
            className="inline-flex min-h-11 items-center font-semibold text-brand underline"
            href="/guide/bonus-sociale-luce-gas-acqua"
          >
            Verifica se puoi chiedere il bonus sociale
          </Link>
        </div>
      )}
    </div>
  );
}

export default function BollettaDecisionSummary({ view }: { view?: View }) {
  const [units, setUnits] = useState(180);
  const unit = view?.unit ?? "kWh";
  const result = view
    ? view.result
    : scenario(
        { name: "Oggi", price: 0.27, fee: 8 },
        [
          { name: "Piano A", price: 0.22, fee: 12 },
          { name: "Piano B", price: 0.24, fee: 11 },
        ],
        units,
      );
  const rate = (n: number) => n.toLocaleString("it-IT", { maximumFractionDigits: 6 });
  return (
    <section
      aria-label="Risparmio intelligente"
      className="rounded-2xl border border-line bg-white p-4 text-sm leading-6 wrap-anywhere sm:p-6"
    >
      <h3 className="text-xl font-bold tracking-tight">Conviene cambiare offerta?</h3>
      {!view && (
        <div className="my-3">
          <p>
            Simulazione con due offerte inventate. Degli 18 € di quote fisse e potenza, ipotizziamo 8 € di vendita.
            Il ricalcolo di 12 € resta fuori.
          </p>
          <label className="mt-3 block font-semibold">
            Consumo mensile · {units} kWh
            <input
              type="range"
              min="0"
              max="450"
              step="10"
              value={units}
              onChange={(e) => setUnits(Number(e.target.value))}
              className="block h-11 w-full accent-brand"
            />
          </label>
          <button className="min-h-11 font-semibold text-brand underline" onClick={() => setUnits(60)}>
            Prova con 60 kWh
          </button>
          <button className="ml-3 min-h-11 font-semibold text-brand underline" onClick={() => setUnits(180)}>
            Ripristina
          </button>
        </div>
      )}
      {result ? (
        <>
          <div className="my-3 rounded-xl bg-mint p-4 text-pine" aria-live="polite">
            <p className="font-semibold">{view ? "Risparmio potenziale" : "Esempio · risparmio potenziale"}</p>
            <p className="text-2xl font-bold tracking-tight">
              {result.monthly > 0 ? euros(result.monthly) + " al mese" : "Conviene restare con il piano attuale"}
            </p>
            {result.monthly > 0 ? (
              <p>
                {euros(result.annual)} su 12 mesi a prezzi e consumi invariati.{" "}
                {result.annual < RISPARMIO_MINIMO_BANNER_EURO
                  ? "Il margine è piccolo. Verifica eventuali costi di cambio."
                  : "Controlla durata, vincoli e sconti prima di scegliere."}
              </p>
            ) : (
              <p>Nessuna delle alternative considerate costa meno con questi consumi.</p>
            )}
          </div>
          <p>
            Solo vendita · {rate(result.units)} {unit} stimati su 30 giorni · {result.count} offerte nel campione.
            Esclusi rete, imposte e rettifiche. Il campione non copre tutto il mercato.
          </p>
          <dl className="my-3 divide-y divide-line border-y border-line">
            {[result.current, result.best].map((r, i) => (
              <div key={i} className="flex flex-wrap justify-between gap-1 py-2">
                <dt className="font-bold">
                  {i === 1 && "Migliore alternativa · "}
                  {r.name}
                </dt>
                <dd className="font-bold tabular-nums">{euros(i === 0 ? result.before : result.after)}/mese</dd>
                <dd className="w-full text-muted">
                  {rate(r.price)} €/{unit} + {euros(r.fee)} fissi al mese
                </dd>
              </div>
            ))}
          </dl>
          {view?.alternatives && (
            <details className="mb-3 rounded-xl border border-line px-3">
              <summary className="cursor-pointer py-3 font-semibold text-brand">
                E se i miei consumi cambiano?
              </summary>
              <p>A prezzi invariati, confrontiamo di nuovo tutte le offerte con un consumo diverso.</p>
              {view.alternatives.map(
                (option) =>
                  option && (
                    <p className="my-3" key={option.units}>
                      <strong>
                        {rate(option.units)} {unit}
                      </strong>{" "}
                      ·{" "}
                      {option.monthly > 0
                        ? euros(option.monthly) + " in meno al mese con " + option.best.name
                        : "il piano attuale resta conveniente"}
                      .
                    </p>
                  ),
              )}
            </details>
          )}
          <p>
            <strong>Risparmio effettivo ancora da verificare.</strong> Confronta la prossima fattura con il costo
            del vecchio piano agli stessi consumi e per la stessa durata.
          </p>
          {view && (
            <a
              className="inline-flex min-h-11 items-center font-semibold text-brand underline"
              href="#confronto-mercato"
            >
              Vedi le offerte considerate
            </a>
          )}
        </>
      ) : (
        view && (
          <div className="mt-3 rounded-xl bg-amber-50 p-4 text-amber-950">
            <p className="font-bold">Stima sospesa</p>
            <p>{view.reason}</p>
            <a href="#controllo-dati" className="inline-flex min-h-11 items-center font-semibold underline">
              Controlla i dati
            </a>
            {!view.blocked && (
              <a
                href="#confronto-mercato"
                className="ml-3 inline-flex min-h-11 items-center font-semibold underline"
              >
                Rivedi il confronto
              </a>
            )}
          </div>
        )
      )}
    </section>
  );
}

export function SampleSavings() {
  const [help, setHelp] = useState(false);
  return (
    <div id="risparmio" className="scroll-mt-24 px-4 pb-4">
      <PaymentHelp active={help} toggle={() => setHelp(!help)} />
      {!help && <BollettaDecisionSummary />}
    </div>
  );
}
