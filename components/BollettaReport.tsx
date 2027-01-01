"use client";

import Link from "next/link";
import { useState, useRef, useEffect } from "react";
import Card from "@/components/ui/Card";
import { BollettaAnalysis, OffertaMercato } from "@/types/bolletta";
import BollettaDecisionSummary, { PaymentHelp } from "@/components/BollettaDecisionSummary";
import { savingsView } from "@/lib/insights/savings";
import { getProviderDisplay } from "@/lib/utils/provider";
import { getMarketFreshness } from "@/lib/parsers/market-offers";


interface BollettaReportProps {
  data: BollettaAnalysis;
  documentId: string;
  issues: Record<string, string>;
}

function formatScadenza(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  const mesi = ['gen','feb','mar','apr','mag','giu','lug','ago','set','ott','nov','dic'];
  const d = new Date(dateStr);
  return `${d.getDate()} ${mesi[d.getMonth()]}`;
}

function fmt(value: number | null | undefined, decimals = 2): string {
  if (value == null) return "—";
  return value.toLocaleString("it-IT", {
    style: "currency",
    currency: "EUR", useGrouping: "always",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function fmtKwh(value: number | null | undefined): string {
  if (value == null) return "—";
  return value.toLocaleString("it-IT", { minimumFractionDigits: 3, maximumFractionDigits: 5 });
}

export default function BollettaReport({ data, documentId, issues }: BollettaReportProps) {
  const [refreshing, setRefreshing] = useState(false);

  const [refreshError, setRefreshError] = useState(false);
  const handleRefreshMarket = async () => {
    setRefreshError(false);
    setRefreshing(true);
    try {
      const res = await fetch(`/api/documents/${documentId}/refresh-market`, {
        method: "POST", signal: AbortSignal.timeout(30000),
      });
      if (!res.ok) throw new Error("refresh");
      window.location.reload();
    } catch {
      setRefreshError(true);
    } finally {
      setRefreshing(false);
    }
  };

  const confronto = data.confronto_mercato;
  const [marketNow] = useState(() => new Date());
  const [help,setHelp] = useState(false);
  const comparison = savingsView(data, marketNow, issues);
  const { energy: isEnergy, freshness, reliable, available, outdated } = comparison;
  const unitaConsumi = data.consumi?.unita?.toUpperCase() ?? 'KWH';
  const unitaLabel = unitaConsumi === 'SMC' ? '€/Smc' : '€/kWh';

  const deadline = !issues.scadenza && (data.scadenza_verificata || data.correzioni?.includes("scadenza")) ? data.scadenza : null;
  const materiaEur = comparison.blocked ? 0 : data.materia_energia?.totale_eur ?? 0;
  const totale = issues.importo_totale ? null : data.importo_totale;
  const canoRai = data.altro?.canone_rai_eur ?? 0;
  const baseConfronto = totale == null ? null : totale - canoRai;
  const quotaMateria = baseConfronto != null && baseConfronto > 0 ? Math.round((materiaEur / baseConfronto) * 100) : null;

  const haBreakdown = isEnergy && (materiaEur > 0 || (data.rete_e_oneri?.totale_eur ?? 0) > 0);

  return (
    <div className="space-y-6 wrap-anywhere">
      {isEnergy && <div id="risparmio" tabIndex={-1} className="scroll-mt-24">
        <PaymentHelp active={help} toggle={()=>setHelp(!help)} />
        {!help && <BollettaDecisionSummary view={comparison} />}
        <Link prefetch={false} className="mt-2 inline-flex min-h-12 items-center rounded-xl bg-mint px-4 text-sm font-bold text-pine" href={"/dashboard/risparmi?id="+encodeURIComponent(documentId)+"#verifica"}>Verifica il risparmio o registra un rimborso →</Link>
      </div>}

      <Card>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Stat label="Fornitore" value={data.fornitore || "Da verificare"} />
          <Stat label="Periodo" value={data.periodo || "Da verificare"} />
          <Stat label="Importo totale" value={totale != null ? fmt(totale) : "Da verificare"} mono />
          {deadline && <Stat label="Scadenza" value={deadline} />}
          {data.consumi && (
            <Stat label="Consumi" value={issues["consumi.valore"] ? "Da verificare" : `${data.consumi.valore} ${data.consumi.unita}`} mono />
          )}
          {!issues["consumi.valore"] && !issues.periodo_giorni && data.consumi?.mensile_stimato != null && (
            <Stat label="Consumi/mese (stimati)" value={`${data.consumi.mensile_stimato} ${data.consumi.unita}`} mono />
          )}
          {data.offerta_nome && <Stat label="Offerta" value={data.offerta_nome} />}
          {data.potenza_impegnata_kw != null && (
            <Stat label="Potenza impegnata" value={`${data.potenza_impegnata_kw} kW`} mono />
          )}
        </div>
      </Card>

      {haBreakdown && (
        <div className="rounded-xl border border-line bg-page p-5">
          <h3 className="font-semibold text-ink mb-4">Come si compone la spesa</h3>
          {materiaEur > 0 && (
            <div className="mb-3">
              <div className="flex justify-between items-baseline">
                <span className="text-sm font-semibold text-ink">Materia energia</span>
                <span className="font-mono text-sm font-bold text-ink">{fmt(materiaEur)}</span>
              </div>
              {data.materia_energia?.quota_variabile_eur !== null && data.materia_energia?.quota_variabile_eur !== undefined && (
                <div className="flex justify-between items-baseline mt-1 pl-4">
                  <span className="text-xs text-muted">
                    ├─ Quota variabile
                    {data.consumi?.valore && data.materia_energia?.quota_variabile_prezzo_kwh
                      ? ` (${data.consumi.valore} ${data.consumi.unita} × ${fmtKwh(data.materia_energia.quota_variabile_prezzo_kwh)} ${unitaLabel})`
                      : ""}
                  </span>
                  <span className="font-mono text-xs text-muted">{fmt(data.materia_energia.quota_variabile_eur)}</span>
                </div>
              )}
              {data.materia_energia?.quota_fissa_eur !== null && data.materia_energia?.quota_fissa_eur !== undefined && (
                <div className="flex justify-between items-baseline mt-1 pl-4">
                  <span className="text-xs text-muted">
                    └─ Quota fissa del periodo
                    {data.materia_energia?.quota_fissa_mensile_eur
                      ? ` (${fmt(data.materia_energia.quota_fissa_mensile_eur)}/mese)`
                      : ""}
                  </span>
                  <span className="font-mono text-xs text-muted">{fmt(data.materia_energia.quota_fissa_eur)}</span>
                </div>
              )}
            </div>
          )}

          {([
            ["Rete e oneri", data.rete_e_oneri?.totale_eur],
            ["Imposte", data.imposte?.totale_eur],
            ["Canone TV", data.altro?.canone_rai_eur],
            ["Altre voci", data.altro?.altri_eur],
          ] as const).map(([label, amount]) => amount != null && (
            <div key={label} className="mb-3 flex justify-between gap-3 text-sm text-muted">
              <span className="font-semibold">{label}</span>
              <span className="font-mono">{fmt(amount)}</span>
            </div>
          ))}

          {materiaEur > 0 && quotaMateria !== null && quotaMateria <= 100 && (
            <div className="mt-4 pt-3 border-t border-line">
              <p className="text-sm font-medium text-brand">
                La materia energia rappresenta circa il {quotaMateria}% del totale{canoRai > 0 ? " escluso il canone RAI" : ""}.
              </p>
            </div>
          )}
        </div>
      )}

      <Card>
        <h3 className="font-semibold text-ink mb-4">Voci in dettaglio</h3>
        <div className="space-y-3">
          {!data.voci_dettaglio?.length && <p className="text-sm">Nessuna voce di dettaglio leggibile. Verifica il file originale.</p>}
          {data.voci_dettaglio?.map((voce, i) => (
            <div key={i} className="flex justify-between items-start gap-4 pb-3 border-b border-line last:border-0 last:pb-0">
              <div>
                <p className="text-sm font-medium text-ink">{voce.nome}</p>
                <p className="text-xs text-muted mt-0.5">{voce.spiegazione}</p>
              </div>
              <p className="font-mono text-sm font-semibold text-ink whitespace-nowrap">
                {fmt(voce.importo)}
              </p>
            </div>
          ))}
        </div>
      </Card>

      {isEnergy && !help && <section id="confronto-mercato" className="scroll-mt-24 space-y-3">
      {confronto && available && (
        <Card>
          <h3 className="font-semibold text-ink mb-1">Confronto con il mercato</h3>
          <MarketFreshness {...freshness} showSource={isEnergy} />
          {!reliable && <p className="mb-3 text-sm">Dati incompleti o da aggiornare. Le differenze di prezzo non sono disponibili.</p>}
          {reliable && <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 mb-4">
            {confronto.costo_materia_mensile_attuale !== null && (
              <Stat label="Materia energia/mese" value={fmt(confronto.costo_materia_mensile_attuale)} mono />
            )}
            {confronto.media_mercato_mensile !== null && (
              <Stat label="Media mensile (fino a 10 offerte)" value={fmt(confronto.media_mercato_mensile)} mono />
            )}
            {confronto.minimo_mercato_mensile !== null && (
              <Stat label="Minimo mensile tra le offerte" value={fmt(confronto.minimo_mercato_mensile)} mono />
            )}
            {confronto.kwh_mese_stimati !== null && (
              <Stat label={`${unitaConsumi}/mese stimati`} value={`${confronto.kwh_mese_stimati}`} mono />
            )}
          </div>}

          {reliable && !outdated && confronto.offerte.length > 0 && (
            <OfferteSection
              offerte={confronto.offerte}
              unitaLabel={unitaLabel}
              stimaAffidabile={reliable}
              percentualeSopraMedia={confronto.percentuale_sopra_media}
              areraPrezzo={confronto.arera_prezzo_kwh}
            />
          )}
        </Card>
      )}

      {!available && (
        <Card>
          <p className="text-sm text-muted">
            {comparison.blocked
              ? <>Confronto sospeso. Nello scontrino cerca le due righe “di cui spesa per la vendita di gas”. <a className="font-semibold underline" href="#controllo-dati">Controlla prezzo e quota fissa</a></>
              : "Mancano prezzi o offerte confrontabili. Puoi provare ad aggiornare i dati di mercato."}
          </p>
          {isEnergy && freshness.snapshotAt && <p className="mt-2 text-xs text-muted">
            Ultimi dati ARERA disponibili del {formatSnapshotDate(freshness.snapshotAt)}.
          </p>}
        </Card>
      )}

      {!comparison.blocked && <div className="text-center pt-2">
        {refreshError && <p role="alert" className="text-sm text-danger">Aggiornamento non riuscito. I dati precedenti sono ancora visibili. Riprova più tardi.</p>}
        <button
          onClick={handleRefreshMarket}
          disabled={refreshing}
          className="text-sm text-muted hover:text-brand underline disabled:opacity-50"
        >
          {refreshing ? "Aggiornamento..." : "Aggiorna confronto mercato"}
        </button>
      </div>}
      </section>}
    </div>
  );
}

function formatSnapshotDate(date: Date) {
  return date.toLocaleDateString("it-IT", { timeZone: "UTC" });
}

function MarketFreshness({ snapshotAt, expiredCount, stale, showSource }: ReturnType<typeof getMarketFreshness> & { showSource: boolean }) {
  return (
    <div className="mb-4 space-y-2">
      {showSource && snapshotAt && (
        <p className="text-xs text-muted">Data dei dati ARERA usati nel confronto · {formatSnapshotDate(snapshotAt)}</p>
      )}
      {expiredCount > 0 && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          {expiredCount === 1 ? "Un’offerta di questo confronto è scaduta." : `${expiredCount} offerte di questo confronto sono scadute.`} Aggiorna il confronto per vedere le offerte disponibili.
        </p>
      )}
      {showSource && stale && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          {snapshotAt ? "Il file ARERA risale a più di una settimana fa. Le offerte potrebbero essere cambiate." : "La data dei dati di mercato non è disponibile per questo confronto. Aggiornalo per verificare le offerte."}
        </p>
      )}
    </div>
  );
}

type FiltroTipo = "tutte" | "fisso" | "variabile";

interface OfferteSectionProps {
  offerte: OffertaMercato[];
  unitaLabel: string;
  stimaAffidabile: boolean;
  percentualeSopraMedia: number | null;
  areraPrezzo: number | null;
}

function OfferteSection({ offerte, unitaLabel, stimaAffidabile, percentualeSopraMedia, areraPrezzo }: OfferteSectionProps) {
  const [filtroTipo, setFiltroTipo] = useState<FiltroTipo>("tutte");
  const [visibleCount, setVisibleCount] = useState(5);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const offerteFiltrate = filtroTipo === "tutte"
    ? offerte
    : offerte.filter((o) => o.tipo_offerta === filtroTipo);

  const handleFilterChange = (tipo: FiltroTipo) => {
    setFiltroTipo(tipo);
    setVisibleCount(5);
  };

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setVisibleCount((prev) => Math.min(prev + 5, offerteFiltrate.length));
        }
      },
      { threshold: 0.1 }
    );
    const sentinel = sentinelRef.current;
    if (sentinel) observer.observe(sentinel);
    return () => observer.disconnect();
  }, [offerteFiltrate.length]);

  const offerteVisibili = offerteFiltrate.slice(0, visibleCount);
  const hasTutti = offerte.some((o) => o.tipo_offerta === "fisso") && offerte.some((o) => o.tipo_offerta === "variabile");

  return (
    <>
      <h4 className="text-sm font-semibold text-ink mb-3">
        {!stimaAffidabile || percentualeSopraMedia == null || percentualeSopraMedia < -5
          ? "Confronto con altre offerte"
          : "Offerte considerate"}
      </h4>
      {!stimaAffidabile && (
        <p className="text-xs text-faint mb-2">
          Controlla prezzo unitario e quota fissa nelle condizioni di ogni offerta.
        </p>
      )}

      {hasTutti && (
        <div className="flex gap-2 mb-4 flex-wrap">
          {(["tutte", "fisso", "variabile"] as FiltroTipo[]).map((tipo) => (
            <button
              key={tipo}
              onClick={() => handleFilterChange(tipo)}
              className={`text-sm min-h-11 px-3 py-1 rounded-full border font-medium capitalize transition-colors ${
                filtroTipo === tipo
                  ? "bg-brand border-brand text-white"
                  : "bg-white border-line text-muted hover:border-brand hover:text-brand"
              }`}
            >
              {tipo === "tutte" ? "Tutte" : tipo.charAt(0).toUpperCase() + tipo.slice(1)}
            </button>
          ))}
        </div>
      )}

      {offerteFiltrate.length === 0 && (
        <p className="text-sm text-faint mb-4">Nessuna offerta disponibile per questo filtro.</p>
      )}

      {offerteFiltrate.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {offerteVisibili.map((offerta, i) => {
            const isMoreExpensive = (offerta.risparmio_mensile ?? 0) < 0;
            const hasRisparmio = offerta.risparmio_mensile !== null && offerta.risparmio_mensile > 0;
            const display = getProviderDisplay(offerta.provider);

            const inner = (
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-2">
                    <div
                      style={{ width: 36, height: 36, borderRadius: 8, background: display.colore, flexShrink: 0 }}
                      className="flex items-center justify-center"
                    >
                      <span style={{ color: '#fff', fontSize: 13, fontWeight: 500 }}>{display.iniziali}</span>
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-ink text-[15px] m-0 leading-snug">{display.nome}</p>
                      <p className="text-[13px] text-muted m-0 leading-snug">{offerta.plan_name}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {offerta.tipo_offerta && (
                      <span className="text-[12px] text-muted bg-chip px-2 py-0.5 rounded-full capitalize">
                        {offerta.tipo_offerta}{offerta.durata_mesi ? ` · ${offerta.durata_mesi} mesi` : ""}
                      </span>
                    )}
                    <span className="text-[12px] text-muted bg-chip px-2 py-0.5 rounded-full font-mono">
                      {fmtKwh(offerta.prezzo_kwh)} {unitaLabel}
                    </span>
                    {offerta.quota_fissa_mensile !== null && (
                      <span className="text-[12px] text-muted bg-chip px-2 py-0.5 rounded-full font-mono">
                        {offerta.quota_fissa_mensile === 0 ? "0 €/mese fissi" : `${fmt(offerta.quota_fissa_mensile)}/mese fissi`}
                      </span>
                    )}
                    {offerta.offerta_fine && (
                      <span className="text-[12px] text-muted bg-chip px-2 py-0.5 rounded-full">
                        Scade {formatScadenza(offerta.offerta_fine)}
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-[12px] text-muted m-0 mb-0.5">Energia/mese</p>
                  <p className="text-[15px] text-ink m-0 mb-2 font-mono">
                    {stimaAffidabile && offerta.stima_completa && offerta.costo_mensile_stimato !== null
                      ? <>{fmt(offerta.costo_mensile_stimato)}</>
                      : "—"
                    }
                  </p>
                  {stimaAffidabile && offerta.stima_completa && offerta.risparmio_mensile != null && (
                    <p className={`text-[15px] font-medium m-0 whitespace-nowrap ${
                      isMoreExpensive ? "text-danger" : hasRisparmio ? "text-success" : "text-muted"
                    }`}>
                      {isMoreExpensive
                        ? `+${fmt(Math.abs(offerta.risparmio_mensile))}/mese`
                        : hasRisparmio
                          ? `-${fmt(offerta.risparmio_mensile)}/mese`
                          : "uguale"
                      }
                    </p>
                  )}
                </div>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="flex-shrink-0 mt-1 text-faint"
                  aria-hidden="true"
                >
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </div>
            );

            return offerta.url ? (
              <a
                key={i}
                href={offerta.url}
                target="_blank"
                rel="noopener noreferrer"
                className="block no-underline text-inherit border border-line rounded-xl p-4 hover:border-[#CBD5E1] transition-colors"
                style={{ color: "inherit", textDecoration: "none" }}
              >
                {inner}
              </a>
            ) : (
              <div
                key={i}
                className="border border-line rounded-xl p-4"
              >
                {inner}
              </div>
            );
          })}
        </div>
      )}

      {offerteFiltrate.length > 0 && visibleCount < offerteFiltrate.length && (
        <div ref={sentinelRef} className="h-4 mt-1" />
      )}

      <p className="text-xs text-muted mt-2">
        * Solo componente materia energia. Esclude rete, oneri, accise e IVA.
      </p>
      {areraPrezzo && (
        <p className="text-xs text-faint mt-3">
          Riferimento ARERA (tutela vulnerabili): {fmtKwh(areraPrezzo)} {unitaLabel}
        </p>
      )}
    </>
  );
}

function Stat({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <p className="text-xs text-muted uppercase tracking-wide mb-0.5">{label}</p>
      <p className={`text-sm font-semibold text-ink ${mono ? "font-mono" : ""}`}>{value}</p>
    </div>
  );
}
