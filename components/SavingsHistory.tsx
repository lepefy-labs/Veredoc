"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { euros } from "@/lib/ai/report-review";
import { calendarDate } from "@/lib/pratiche/checklist-schedule";
import { benefit, history, refundCents, type Bill } from "@/lib/insights/realized";
import { useRomeDay } from "./pratiche/ChecklistDates";

const field =
  "mt-1 block min-h-12 w-full min-w-0 max-w-full rounded-xl border border-slate-400 bg-white px-2 text-base";
const link = "inline-flex min-h-11 items-center font-semibold text-brand underline underline-offset-4";
const button = "min-h-12 w-full rounded-xl bg-brand px-3 py-2 font-bold text-white disabled:bg-slate-500";
const money = (n: number) => euros(n / 100);
const difference = (n: number) => (!n ? "Costo invariato" : money(Math.abs(n)) + (n > 0 ? " in meno" : " in più"));
const describe = (b: Bill) =>
  [b.service === "gas" ? "Gas" : "Luce", b.period?.label ?? "Periodo da verificare", b.supplier, b.profile]
    .filter(Boolean)
    .join(" · ");
const url = (b: Bill) => "/analyze?id=" + encodeURIComponent(b.id);

function Compare({
  current,
  bills,
  userId,
  today,
  onFinish,
}: {
  current: Bill;
  bills: Bill[];
  userId: string;
  today: string;
  onFinish: () => void;
}) {
  const options = bills.filter((b) => benefit(b, current));
  const [baseline, setBaseline] = useState(current.saved?.baseline ?? "");
  const [refund, setRefund] = useState(!!current.saved?.refund);
  const [amount, setAmount] = useState("");
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const router = useRouter();
  const base = options.find((b) => b.id === baseline);
  const result = base && benefit(base, current);
  const ready = refund ? refundCents(amount) : result;
  const canSave = current.period && current.period.end <= Date.parse(today);
  const unit = current.service === "gas" ? "Smc" : "kWh";
  function save(remove = false) {
    setError("");
    start(async () => {
      try {
        const r = await fetch("/api/savings", {
          method: "PATCH",
          headers: { "Content-Type": "application/json", "x-checklist-account": userId },
          body: JSON.stringify({
            id: current.id,
            revision: current.revision,
            mode: remove ? "remove" : refund ? "refund" : "plan",
            baseline: base?.id,
            reference: base?.stamp,
            confirmed: checked,
            amount,
          }),
          signal: AbortSignal.timeout(20000),
        });
        if (!r.ok) {
          setError(
            r.status === 409
              ? "Esiste già una verifica per questo periodo o il documento è cambiato. Ricarica e controlla lo storico."
              : "Impossibile salvare. Ricontrolla i documenti e la sessione.",
          );
          return;
        }
        router.refresh();
        onFinish();
      } catch {
        setError("Salvataggio non confermato. Ricarica lo storico prima di riprovare.");
      }
    });
  }
  return (
    <fieldset disabled={busy} className="min-w-0 space-y-3">
      <Link href={url(current)} className={link}>
        Rivedi questa bolletta
      </Link>
      {canSave ? (
        <>
          <div className="flex gap-1 rounded-xl bg-page p-1">
            {["Cambio tariffa", "Rimborso ricevuto"].map((label, i) => (
              <button
                type="button"
                className="min-h-12 grow rounded-lg px-2 font-semibold aria-pressed:bg-ink aria-pressed:text-white"
                key={label}
                aria-pressed={refund === !!i}
                onClick={() => {
                  setRefund(!!i);
                  setChecked(false);
                  setError("");
                }}
              >
                {label}
              </button>
            ))}
          </div>
          {refund ? (
            <label className="block font-semibold">
              Importo già accreditato (€)
              <input
                className={field}
                inputMode="decimal"
                placeholder="0,00"
                value={amount}
                maxLength={11}
                onChange={(e) => {
                  setAmount(e.target.value);
                  setChecked(false);
                }}
              />
              {amount && !ready && (
                <span className="text-amber-900">Inserisci un importo positivo con al massimo due decimali.</span>
              )}
            </label>
          ) : !current.reading ? (
            <p>
              Confronto sospeso. Controlla periodo, consumi, prezzo e quote di vendita. Servono importi stampati
              che ricostruiscano la spesa al centesimo.
            </p>
          ) : !options.length ? (
            <p>
              Serve una bolletta precedente dello stesso profilo e servizio, con voci di vendita coerenti e durata
              confrontabile. Può essere di un altro fornitore.
            </p>
          ) : (
            <>
              <label className="block font-semibold">
                Bolletta del vecchio piano
                <select
                  value={base?.id ?? ""}
                  onChange={(e) => {
                    setBaseline(e.target.value);
                    setChecked(false);
                    setError("");
                  }}
                  className={field}
                >
                  <option value="">Scegli il riferimento</option>
                  {options.map((b) => (
                    <option key={b.id} value={b.id}>
                      {describe(b)}
                    </option>
                  ))}
                </select>
              </label>
              {base && result && current.reading && base.reading && (
                <div className="rounded-xl bg-page p-3">
                  <strong>
                    {current.reading.units.toLocaleString("it-IT")} {unit} · {current.reading.days} giorni
                  </strong>
                  <p className="mt-2">
                    Vecchio prezzo {base.reading.price.toLocaleString("it-IT", { maximumFractionDigits: 8 })} €/
                    {unit} × consumo attuale + {money(result.fixed)} fissi
                  </p>
                  <p className="font-bold">Con il vecchio piano · {money(result.previous)}</p>
                  <p>
                    Vendita fatturata · {money(result.actual)} (di cui {money(current.reading.fee)} fissi)
                  </p>
                  <p className="mt-2 text-lg font-bold">{difference(result.delta)}</p>
                  <Link href={url(base)} className={link}>
                    Rivedi il vecchio piano
                  </Link>
                </div>
              )}
            </>
          )}
          {!!ready && (
            <label className="flex gap-3 py-2">
              <input
                type="checkbox"
                className="mt-1 size-5 shrink-0"
                checked={checked}
                onChange={(e) => setChecked(e.target.checked)}
              />
              {refund
                ? "Confermo di aver ricevuto questo rimborso per la bolletta e di non averlo già conteggiato."
                : "Ho controllato gli importi. È la stessa utenza e i prezzi e le quote del vecchio piano sarebbero rimasti validi. Ho escluso bonus, ricalcoli e costi una tantum."}
            </label>
          )}
          {current.saved && <p className="text-amber-900">Salvando sostituirai la verifica di questa bolletta.</p>}
          {!!ready && (
            <button className={button} disabled={!checked} onClick={() => save()}>
              {busy ? "Salvataggio…" : "Salva verifica"}
            </button>
          )}
        </>
      ) : (
        <p>Verifica il periodo. Puoi registrare solo bollette relative a periodi conclusi.</p>
      )}
      {current.saved && (
        <details>
          <summary className="cursor-pointer py-3 font-semibold underline">Rimuovi dallo storico</summary>
          <p>La bolletta e i suoi promemoria restano nell’account.</p>
          <button className={link} onClick={() => save(true)}>
            Conferma rimozione
          </button>
        </details>
      )}
      {error && (
        <p role="alert" className="text-red-800">
          {error}
        </p>
      )}
    </fieldset>
  );
}

function Trend({ trend }: { trend: ReturnType<typeof history>["trend"] }) {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? trend : trend.slice(-6);
  const scale = visible.reduce((n, point) => Math.max(n, Math.abs(point.balance)), 1);
  const formatter = new Intl.DateTimeFormat("it-IT", { month: "short", year: "numeric", timeZone: "UTC" });
  return (
    <section
      aria-label="Andamento del saldo"
      className="space-y-3 rounded-2xl border border-line bg-white p-4 sm:p-6"
    >
      <h2 className="text-xl font-bold">Saldo nel tempo</h2>
      <p>Saldo cumulato nei mesi con verifiche, per fine periodo. Un aumento di spesa riduce il saldo.</p>
      <ol className="space-y-3">
        {visible.map(({ month, balance, change }) => (
          <li key={month}>
            <div className="flex flex-wrap justify-between gap-x-2 font-semibold">
              <time dateTime={month}>{formatter.format(new Date(month + "-01"))}</time>
              <span>{difference(balance)}</span>
            </div>
            <div aria-hidden="true" className="my-1 flex h-3 overflow-hidden rounded-full bg-page">
              <span className="flex w-1/2 justify-end border-r border-ink">
                {balance < 0 && (
                  <span className="bg-amber-600" style={{ width: (100 * Math.abs(balance)) / scale + "%" }} />
                )}
              </span>
              {balance > 0 && <span className="bg-pine" style={{ width: (50 * balance) / scale + "%" }} />}
            </div>
            <p className="text-xs text-muted">Nel mese · {difference(change)}</p>
          </li>
        ))}
      </ol>
      {trend.length > 6 && (
        <button className={link} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? "Mostra gli ultimi 6 mesi con verifiche" : "Mostra tutti i mesi con verifiche"}
        </button>
      )}
    </section>
  );
}

export default function SavingsHistory({
  bills,
  userId,
  initialDay,
  initial,
}: {
  bills: Bill[];
  userId: string;
  initialDay: string;
  initial?: string;
}) {
  const today = useRomeDay(initialDay);
  const [selected, setSelected] = useState(initial ?? "");
  const [profile, setProfile] = useState("");
  const [service, setService] = useState("");
  const [year, setYear] = useState("");
  const [notice, setNotice] = useState("");
  const current = bills.find((b) => b.id === selected);
  const filtered = bills.filter(
    (b) => (!profile || b.profileId === profile) && (!service || b.service === service),
  );
  const { entries, count, net, refunds, suspended, trend } = history(filtered, today, year);
  const comparisons = entries.filter((e) => e.valid && !e.conflict && e.match);
  const scale = Math.max(1, ...comparisons.map((e) => Math.abs(e.match!.delta)));
  const profiles = new Map(bills.map((b) => [b.profileId, b.profile]));
  const years = Array.from(
    new Set(bills.flatMap((b) => (b.period ? [new Date(b.period.end).getUTCFullYear()] : []))),
  );
  return (
    <div className="space-y-4 text-sm leading-6 wrap-anywhere">
      {!!bills.length && (
        <div className="grid grid-cols-2 items-end gap-2 sm:grid-cols-3">
          {profiles.size > 1 && (
            <label className="col-span-2 min-w-0 font-semibold sm:col-span-1">
              Profilo
              <select className={field} value={profile} onChange={(e) => setProfile(e.target.value)}>
                <option value="">Tutti</option>
                {[...profiles].map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="min-w-0 font-semibold">
            Servizio
            <select className={field} value={service} onChange={(e) => setService(e.target.value)}>
              <option value="">Luce e gas</option>
              <option value="luce">Luce</option>
              <option value="gas">Gas</option>
            </select>
          </label>
          <label className="min-w-0 font-semibold">
            Anno di fine periodo
            <select className={field} value={year} onChange={(e) => setYear(e.target.value)}>
              <option value="">Tutti</option>
              {years.map((y) => (
                <option key={y}>{y}</option>
              ))}
            </select>
          </label>
        </div>
      )}
      <section className="vd-hero rounded-3xl border border-line p-4 sm:p-6">
        <h2 className="font-semibold">
          Saldo sulla vendita · {count} {count === 1 ? "periodo" : "periodi"}
        </h2>
        <p className="my-2 text-2xl font-bold tracking-tight">
          {count ? difference(net) : "Nessun confronto confermato"}
        </p>
        <p>
          Stessi consumi e stessa durata con le condizioni precedenti confermate da te. Il saldo include anche i
          rincari.
        </p>
        <p className="mt-3 border-t border-brand/20 pt-3 font-semibold">
          Rimborsi ricevuti dichiarati · {money(refunds)}
        </p>
        <p>Separati dal saldo tariffario.</p>
        {entries.length > 0 && (
          <a href="#storico" className={link + " mr-4"}>
            Vedi lo storico ↓
          </a>
        )}
        {suspended > 0 && (
          <a href="#storico" className={link}>
            {suspended} {suspended === 1 ? "verifica sospesa" : "verifiche sospese"}
          </a>
        )}
      </section>
      {trend.length > 1 && <Trend trend={trend} />}
      <section id="verifica" className="scroll-mt-24 space-y-3 rounded-2xl border border-line bg-white p-4 sm:p-6">
        <h2 className="text-xl font-bold">Verifica una bolletta</h2>
        <p>
          Registra un confronto o un rimborso per periodo, profilo e servizio. Le offerte di mercato restano fuori
          dal saldo.
        </p>
        <p aria-live="polite" className="font-semibold text-pine">
          {notice}
        </p>
        {!!bills.length && (
          <label className="block font-semibold">
            Bolletta da verificare
            <select
              className={field}
              value={current?.id ?? ""}
              onChange={(e) => {
                setSelected(e.target.value);
                setNotice("");
              }}
            >
              <option value="">Seleziona una bolletta</option>
              {bills.map((b) => (
                <option key={b.id} value={b.id}>
                  {describe(b)}
                  {b.saved ? " · salvata" : ""}
                </option>
              ))}
            </select>
          </label>
        )}
        {current && (
          <Compare
            key={current.id + current.revision}
            current={current}
            bills={bills}
            today={today}
            userId={userId}
            onFinish={() => {
              setSelected("");
              setProfile("");
              setService("");
              setYear("");
              setNotice("Storico aggiornato.");
            }}
          />
        )}
        <Link className={link} href="/analyze">
          Analizza un’altra bolletta →
        </Link>
        <details>
          <summary className="cursor-pointer py-3 font-semibold">Come calcoliamo il saldo</summary>
          <p>
            Confrontiamo il costo variabile e fisso di vendita fatturato con il prezzo precedente applicato ai
            consumi effettivi. Per mesi interi riproporzioniamo la quota fissa in base al numero di mesi.
            Altrimenti serve la stessa durata in giorni o una vecchia quota fissa nulla. Escludiamo rete, imposte e
            altri addebiti.
          </p>
          <p className="mt-2">
            Usa il confronto solo se conosci le vecchie condizioni valide nel periodo. Una tariffa indicizzata può
            cambiare. Il confronto non certifica un accredito. Le verifiche sovrapposte o con dati cambiati restano
            fuori dai totali.
          </p>
        </details>
      </section>
      <section id="storico" className="scroll-mt-24 space-y-3">
        <h2 className="text-xl font-bold">Storico per periodo</h2>
        {!entries.length && <p>Non ci sono verifiche per questa selezione.</p>}
        {entries
          .slice()
          .reverse()
          .map(({ bill, base, valid, conflict, match, refund }) => (
            <article key={bill.id} className="rounded-2xl border border-line bg-white p-4">
              <h3 className="font-bold">{describe(bill)}</h3>
              {!valid || conflict ? (
                <p className="font-semibold text-amber-900">
                  {conflict
                    ? "Periodi sovrapposti. Rimuovi il duplicato."
                    : "Dati cambiati o riferimento non disponibile. Ripeti la verifica."}
                </p>
              ) : refund ? (
                <p>Rimborso dichiarato · {money(refund)}</p>
              ) : (
                match && (
                  <>
                    <p className="text-xl font-bold">{difference(match.delta)}</p>
                    <div aria-hidden className="my-2 flex h-3 overflow-hidden rounded-full bg-page">
                      <span className="flex w-1/2 justify-end border-r border-ink">
                        {match.delta < 0 && (
                          <span
                            className="bg-amber-600"
                            style={{ width: (100 * Math.abs(match.delta)) / scale + "%" }}
                          />
                        )}
                      </span>
                      {match.delta > 0 && (
                        <span className="bg-pine" style={{ width: (50 * match.delta) / scale + "%" }} />
                      )}
                    </div>
                    <p>
                      Fatturato {money(match.actual)} · Vecchio piano {money(match.previous)}
                    </p>
                    <p>Riferimento · {base?.period?.label}</p>
                  </>
                )
              )}
              <p className="text-muted">Conferma del {calendarDate(bill.saved!.confirmed)}</p>
              <a
                className={link}
                href="#verifica"
                onClick={() => {
                  setNotice("");
                  setSelected(bill.id);
                }}
              >
                Rivedi verifica
              </a>
            </article>
          ))}
      </section>
    </div>
  );
}
