import Card from "@/components/ui/Card";
import { BustaPagaData, PayrollBalance, PayrollCheck, PayrollPeriodEvent } from "@/types/bustapaga";
import { calcolaAliquotaEffettiva } from "@/lib/parsers/bustapaga";

import PeriodComparison, { type HistoryProps } from "./PeriodComparison";

interface BustaPagaReportProps extends HistoryProps {
  data: BustaPagaData;
}

function verdictStyle(verdict: BustaPagaData["verifica"] extends infer V ? V extends { verdict: infer T } ? T : never : never) {
  if (verdict === "da_verificare") return "border-amber-300 bg-amber-50 text-amber-900";
  if (verdict === "coerente") return "border-emerald-200 bg-emerald-50 text-emerald-900";
  return "border-blue-200 bg-blue-50 text-blue-900";
}

function checkStyle(level: PayrollCheck["level"]) {
  if (level === "warning") return "border-amber-200 bg-amber-50";
  if (level === "ok") return "border-emerald-200 bg-emerald-50";
  return "border-line bg-page";
}

function checkIcon(level: PayrollCheck["level"]) {
  if (level === "warning") return "!";
  if (level === "ok") return "✓";
  return "i";
}

const BALANCE_LABELS: Record<PayrollBalance["tipo"], string> = {
  ferie: "Ferie",
  permessi: "Permessi",
  rol: "ROL",
  ex_festivita: "Ex festività",
  altro: "Altro saldo",
};

const EVENT_LABELS: Record<PayrollPeriodEvent["tipo"], string> = {
  straordinario: "Straordinario",
  premio: "Premio",
  assenza: "Assenza",
  malattia: "Malattia",
  ferie: "Ferie",
  permesso: "Permesso",
  altro: "Altra voce",
};

function numberValue(value: number | null, unit: string | null): string {
  if (value == null) return "—";
  return `${value.toLocaleString("it-IT", { maximumFractionDigits: 2 })}${unit ? ` ${unit}` : ""}`;
}

function moneyValue(value: number | null): string {
  if (value == null) return "—";
  return value.toLocaleString("it-IT", { style: "currency", currency: "EUR", useGrouping: "always" });
}

export default function BustaPagaReport({ data, ...history }: BustaPagaReportProps) {
  const aliquota = data.stipendio_lordo != null && data.stipendio_lordo > 0 && data.contributi_inps != null && data.irpef != null ? calcolaAliquotaEffettiva(data) : null;
  const verifica = data.verifica;
  const warnings = verifica?.checks.filter((check) => check.level === "warning") ?? [];
  const otherChecks = verifica?.checks.filter((check) => check.level !== "warning") ?? [];
  const balances = data.saldi_assenze ?? [];
  const events = data.eventi_periodo ?? [];
  const hasOperationalData = balances.length > 0 || events.length > 0 || data.tfr_progressivo != null;

  return (
    <div className="space-y-6 wrap-anywhere">
      <section className="overflow-hidden rounded-2xl border border-line bg-white">
        <div className="bg-brand-dark p-5 text-white sm:p-6">
          <h2 className="font-semibold">Netto in busta · {data.competenza || "Periodo da verificare"}</h2>
          <p className="mt-2 text-4xl font-bold tabular-nums">{moneyValue(data.stipendio_netto)}</p>
          <p className="mt-3 text-sm">Lordo {moneyValue(data.stipendio_lordo)} · {data.datore_lavoro || "Datore da verificare"}</p>
        </div>
        <PeriodComparison {...history} payroll />
        <div className="space-y-3 p-5 text-sm leading-6 text-ink sm:p-6">
          {!history.periodHistory?.changes.length && <>
          <h3 className="text-lg font-semibold">Se il netto è cambiato</h3>
          <p>Confronta il lordo e le trattenute con il cedolino precedente. Cerca premi, assenze o conguagli. Una singola busta paga può dare indizi sulla differenza.</p>
          {events.length > 0 && <p><strong>Da confrontare questo mese</strong> · {events.slice(0, 3).map((event) => event.descrizione || EVENT_LABELS[event.tipo]).join(" · ")}</p>}
          <div className="rounded-xl bg-brand-soft p-4">
            <h3 className="font-semibold">Chiedi all’ufficio paghe</h3>
            <p>{warnings.length ? `«Potete aiutarmi a verificare questa segnalazione sul cedolino? ${warnings[0].title}. Quali voci devo confrontare?»` :
              "«Quali voci hanno inciso sul netto questo mese? Quali si ripeteranno sul prossimo cedolino?»"}</p>
          </div>
          </>}
          <a className="inline-flex min-h-11 items-center font-semibold text-brand underline" href="#trattenute">Controlla contributi, imposte e voci</a>
        </div>
      </section>
      {verifica && (
        <section className={`rounded-2xl border p-5 ${verdictStyle(verifica.verdict)}`}>
          <p className="text-sm font-semibold">Controllo automatico del cedolino</p>
          <h2 className="mt-1 text-xl font-bold">{verifica.title}</h2>
          <p className="mt-2 text-sm leading-6">{verifica.summary}</p>
          {warnings.map((check) => <Check key={check.id} check={check} />)}
          {otherChecks.length > 0 && (
            <details className="mt-3">
              <summary className="cursor-pointer py-3 text-sm font-semibold underline">Altri controlli ({otherChecks.length})</summary>
              {otherChecks.map((check) => <Check key={check.id} check={check} />)}
            </details>
          )}
          <p className="mt-3 text-sm">Verifica le segnalazioni sul cedolino originale. Il controllo automatico può sbagliare e non verifica il contratto o la situazione fiscale annuale.</p>
        </section>
      )}

      {hasOperationalData && (
        <Card>
          <div className="mb-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-brand">Cosa è successo questo mese</p>
            <h3 className="font-semibold text-ink mt-1">Ferie, permessi, TFR e voci variabili</h3>
            <p className="text-sm text-muted mt-1">Mostriamo solo dati esplicitamente letti dal cedolino, senza ricostruire valori mancanti.</p>
          </div>

          {balances.length > 0 && (
            <div className="space-y-3 mb-5">
              <p className="text-sm font-semibold text-ink">Saldi tempo</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {balances.map((balance, index) => (
                  <div key={`${balance.tipo}-${index}`} className="rounded-xl border border-line bg-page p-4">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm font-semibold text-ink">{BALANCE_LABELS[balance.tipo]}</p>
                      <span className={`text-xs font-semibold ${balance.residuo != null && balance.residuo < 0 ? "text-danger" : "text-brand"}`}>
                        Residuo {numberValue(balance.residuo, balance.unita)}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-3 mt-3 text-xs">
                      <div><p className="text-muted">Maturato</p><p className="font-mono font-semibold text-ink">{numberValue(balance.maturato, balance.unita)}</p></div>
                      <div><p className="text-muted">Goduto</p><p className="font-mono font-semibold text-ink">{numberValue(balance.goduto, balance.unita)}</p></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {data.tfr_progressivo != null && (
            <div className="rounded-xl border border-line p-4 mb-5 flex items-center justify-between gap-4">
              <div><p className="text-sm font-semibold text-ink">TFR progressivo</p><p className="text-xs text-muted mt-0.5">Valore riportato nel cedolino</p></div>
              <p className="font-mono text-lg font-bold text-ink">{moneyValue(data.tfr_progressivo)}</p>
            </div>
          )}

          {events.length > 0 && (
            <div className="space-y-3">
              <p className="text-sm font-semibold text-ink">Voci variabili del periodo</p>
              {events.map((event, index) => (
                <div key={`${event.tipo}-${event.descrizione}-${index}`} className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 rounded-lg border border-line px-3 py-3">
                  <div className="flex-1 min-w-0">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-brand">{EVENT_LABELS[event.tipo]}</span>
                    <p className="text-sm font-medium text-ink truncate">{event.descrizione}</p>
                  </div>
                  {event.quantita != null && <p className="text-xs font-mono text-muted">{numberValue(event.quantita, event.unita)}</p>}
                  {event.importo != null && <p className="text-sm font-mono font-semibold text-ink">{moneyValue(event.importo)}</p>}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      <Card>
        <h3 id="trattenute" className="scroll-mt-24 font-semibold text-ink mb-4">Trattenute e imponibili</h3>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Stat label="Contributi INPS" value={moneyValue(data.contributi_inps)} mono />
          <Stat label="IRPEF" value={moneyValue(data.irpef)} mono />
          <Stat label="Incidenza trattenute principali" value={aliquota == null ? "—" : `${aliquota}%`} mono />
          {data.tfr_maturato != null && <Stat label="TFR maturato nel periodo" value={moneyValue(data.tfr_maturato)} mono />}
          {data.imponibile_previdenziale != null && <Stat label="Imponibile previdenziale" value={moneyValue(data.imponibile_previdenziale)} mono />}
          {data.imponibile_fiscale != null && <Stat label="Imponibile fiscale" value={moneyValue(data.imponibile_fiscale)} mono />}
          {data.detrazioni != null && <Stat label="Detrazioni" value={moneyValue(data.detrazioni)} mono />}
          {data.addizionali != null && <Stat label="Addizionali" value={moneyValue(data.addizionali)} mono />}
        </div>
      </Card>

      <Card>
        <details>
          <summary className="cursor-pointer list-none flex items-center justify-between gap-4 font-semibold text-ink">
            <span>Voci della busta paga</span>
            <span className="text-xs font-normal text-muted">Apri dettaglio</span>
          </summary>
          <div className="space-y-1 mt-5">
            <div className="flex text-xs text-muted uppercase tracking-wide px-3 py-1">
              <span className="flex-1">Voce</span>
              <span className="w-28 text-right">Importo</span>
              <span className="w-28 text-right hidden sm:block">Tipo</span>
            </div>
            {!data.voci?.length && <p className="text-sm">Nessuna voce di dettaglio leggibile. Verifica il file originale.</p>}
            {data.voci?.map((voce, i) => (
              <div key={i} className="flex items-start gap-4 px-3 py-3 rounded-lg hover:bg-page border-b border-line last:border-0">
                <div className="flex-1">
                  <p className="text-sm font-medium text-ink">{voce.nome}</p>
                  <p className="text-xs text-muted mt-0.5">{voce.spiegazione}</p>
                </div>
                <p className={`font-mono text-sm font-semibold w-28 text-right ${voce.tipo === "trattenuta" ? "text-danger" : "text-success"}`}>
                  {voce.tipo === "trattenuta" ? "-" : "+"}{Math.abs(voce.importo).toLocaleString("it-IT", { style: "currency", currency: "EUR", useGrouping: "always" })}
                </p>
                <span className={`hidden sm:block text-xs px-2 py-0.5 rounded-full w-28 text-center ${voce.tipo === "trattenuta" ? "bg-red-100 text-red-700" : "bg-green-100 text-green-700"}`}>
                  {voce.tipo === "trattenuta" ? "Trattenuta" : "Competenza"}
                </span>
              </div>
            ))}
          </div>
        </details>
      </Card>
    </div>
  );
}

function Check({ check }: { check: PayrollCheck }) {
  return (
    <div className={`mt-3 flex items-start gap-3 rounded-xl border p-4 text-sm leading-6 text-ink ${checkStyle(check.level)}`}>
      <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-full border border-current font-bold">{checkIcon(check.level)}</span>
      <div>
        <p className="font-semibold">{check.level === "warning" && "Da verificare · "}{check.title}</p>
        <p>{check.summary}</p>
      </div>
    </div>
  );
}

function Stat({ label, value, mono, highlight }: { label: string; value: string; mono?: boolean; highlight?: boolean }) {
  return (
    <div>
      <p className="text-xs text-muted uppercase tracking-wide mb-0.5">{label}</p>
      <p className={`text-sm font-semibold ${mono ? "font-mono" : ""} ${highlight ? "text-success text-base" : "text-ink"}`}>{value}</p>
    </div>
  );
}
