"use client";

import { emptyChecklist, outcomeLabels, type GuideOutcome } from "@/lib/pratiche/checklist-state";
import { useChecklist } from "./ChecklistAccount";

export function GuideYear({ current }: { current: number }) {
  const session = useChecklist();
  if (!session || session.identity.edition !== "pv_isee_1") return null;
  const { identity, state, account, update } = session;
  const saved = account && account !== "unavailable";
  const years = [...new Set([current - 1, current, current + 1, ...(state.year ? [state.year] : [])])]
    .filter((y) => y >= 2026)
    .sort();
  function choose(value: string) {
    if (
      saved &&
      (Object.keys(state.items).length || state.answers.length || state.outcome) &&
      !window.confirm(
        "Cambiando anno riparti con una lista vuota. La copia nell’account sarà sostituita solo se salvi. Scadenze e promemoria restano invariati. Continuare?",
      )
    )
      return;
    update({ ...emptyChecklist(identity), year: value ? Number(value) : undefined, outcome: undefined });
  }
  return (
    <section
      id="anno-isee"
      className="scroll-mt-24 mt-4 rounded-2xl border border-teal-200 bg-teal-50 p-4 text-sm leading-6 text-teal-950 print:break-inside-avoid print:bg-white"
      aria-label="Anno ISEE ordinario"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <label className="font-bold text-base" htmlFor="dsu-year">
          Quando presenti la DSU ordinaria?
        </label>
        <select
          id="dsu-year"
          value={state.year ?? ""}
          onChange={(event) => choose(event.target.value)}
          className="min-h-11 rounded-xl border border-teal-700 bg-white px-3 text-base"
          autoComplete="off"
        >
          <option value="">Anno da verificare</option>
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </div>
      <div aria-live="polite" className="mt-2">
        {state.year ? (
          <p>
            <b>
              DSU {state.year} · Redditi e patrimoni del {state.year - 2}.
            </b>{" "}
            Verifica il saldo al 31 dicembre {state.year - 2} e la giacenza media del {state.year - 2}.
          </p>
        ) : (
          <p>
            <b>Verifica l’anno</b> prima di usare le spunte. Redditi e patrimoni risalgono a due anni prima.
          </p>
        )}
        <p>
          Gli esempi possono riferirsi ad altri anni. Verifica con il CAF o con{" "}
          <a
            className="font-semibold underline"
            href="https://www.inps.it/it/it/dettaglio-scheda.it.schede-servizio-strumento.schede-servizi.Portale-unico-ISEE.html"
          >
            INPS ↗
          </a>
          .
        </p>
      </div>
      <p className="mt-1 text-xs leading-5 print:hidden">
        {saved
          ? "Ogni profilo conserva una lista per percorso. Cambiando anno controlla anche le date salvate."
          : "Per ritrovare le spunte su questo dispositivo riseleziona lo stesso anno."}
      </p>
    </section>
  );
}

export function YearReminder() {
  const year = useChecklist()?.state.year;
  return year ? (
    <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm leading-6 text-amber-950">
      <b>Hai scelto la DSU ordinaria {year}.</b> Usa redditi e patrimoni del {year - 2}. Se una fonte o un esempio riguarda un anno diverso, verifica le istruzioni aggiornate con il CAF o con INPS.
    </p>
  ) : null;
}

export function GuideOutcomePanel() {
  const session = useChecklist();
  if (!session) return null;
  const { state, update, identity, account } = session;
  const caf = identity.mode === "caf";
  return (
    <section
      id="esito"
      aria-labelledby="outcome-title"
      className="mt-5 scroll-mt-24 rounded-2xl border border-line bg-white p-4 print:hidden"
    >
      <h3 id="outcome-title" className="text-lg font-bold">
        {caf ? "Com’è andata al CAF?" : "Hai raggiunto il tuo obiettivo?"}
      </h3>
      <p className="mt-1 text-sm leading-6 text-muted">
        Indicalo quando torni. È una tua annotazione. Non modifica lo stato presso l’ente, le pratiche
        nell’account o i promemoria.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {(Object.keys(outcomeLabels) as GuideOutcome[]).map((key) => (
          <button
            type="button"
            className="min-h-11 rounded-xl border border-line px-3 py-2 text-left text-sm font-semibold text-brand-dark aria-pressed:border-brand aria-pressed:bg-brand aria-pressed:text-white"
            key={key}
            aria-pressed={state.outcome === key}
            onClick={() => update({ outcome: key })}
          >
            {outcomeLabels[key]}
          </button>
        ))}
      </div>
      <div aria-live="polite" className="text-sm leading-6">
        {state.outcome && (
          <div className="mt-3 rounded-xl bg-teal-50 p-3 text-teal-950">
            {state.outcome === "more" ? (
              <p>
                Controlla cosa manca e il termine comunicato.{" "}
                <a className="font-bold underline" href="#documenti">
                  Aggiorna i documenti
                </a>{" "}
                e consegna le integrazioni sul canale richiesto.
              </p>
            ) : state.outcome === "waiting" ? (
              <p>
                Conserva la ricevuta e il riferimento della richiesta.{" "}
                {caf ? (
                  "Chiedi alla sede come controllare la risposta."
                ) : (
                  <a className="font-bold underline" href="#dove">
                    Rivedi il canale indicato
                  </a>
                )}
              </p>
            ) : (
              <p>
                Hai segnato il tuo obiettivo come concluso. Conserva la conferma e rivedi eventuali promemoria
                ancora attivi.
              </p>
            )}
            <p className="mt-1 font-semibold">
              {account && account !== "unavailable"
                ? "Per conservare l’esito usa il salvataggio qui sotto."
                : "L’esito resta nella pagina fino al ricaricamento. Puoi salvarlo con la lista nell’account."}
            </p>
            <button
              type="button"
              className="min-h-11 font-bold underline"
              onClick={() => update({ outcome: undefined })}
            >
              Rimuovi esito
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
