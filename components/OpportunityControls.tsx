"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  questions,
  topics,
  rules,
  choices,
  labels,
  status,
  type Answer,
  type Policy,
  type Results,
  type Suggestion,
  type Topic,
} from "@/lib/opportunities/engine";
import { calendarDate } from "@/lib/pratiche/checklist-schedule";
import type { FamilyProfile } from "@/lib/pratiche/checklist-state";

const primary =
  "inline-flex min-h-12 items-center justify-center rounded-xl bg-brand px-4 py-2 font-semibold text-white hover:bg-brand-dark disabled:opacity-50";
const secondary =
  "inline-flex min-h-11 items-center justify-center font-semibold text-brand hover:underline disabled:opacity-50";
const select = "min-h-12 w-full min-w-0 rounded-xl border border-line bg-white px-2 text-base text-ink";
export function useChange(userId: string, revision: string | null) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [refreshing, start] = useTransition();
  const [message, setMessage] = useState("");
  const busy = loading || refreshing;
  async function save(change: object) {
    if (busy) return;
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch("/api/opportunities", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-checklist-account": userId },
        body: JSON.stringify({ ...change, revision }),
      });
      if (response.ok) start(() => router.refresh());
      else
        setMessage(
          response.status === 409
            ? "Dati cambiati. Ricarica la pagina prima di riprovare."
            : "Salvataggio non riuscito. Controlla il profilo e riprova.",
        );
    } catch {
      setMessage("Connessione interrotta. Ricarica per verificare il salvataggio.");
    } finally {
      setLoading(false);
    }
  }
  return {
    save,
    busy,
    feedback: (
      <div aria-live="polite" className="text-sm font-semibold">
        {busy
          ? "Salvataggio…"
          : message && (
              <p role="alert" className="rounded-xl bg-red-50 p-3 text-danger-dark">
                {message}{" "}
                <button type="button" className={secondary} onClick={() => location.reload()}>
                  Ricarica
                </button>
              </p>
            )}
      </div>
    ),
  };
}

export function ProfileOpportunities({
  userId,
  profile,
  revision,
  answers,
  results,
  items,
  expanded,
}: {
  userId: string;
  profile: FamilyProfile;
  revision: string | null;
  answers: Answer[];
  results: Results;
  items: Suggestion[];
  expanded: boolean;
}) {
  const { save, busy, feedback } = useChange(userId, revision);
  const [editing, setEditing] = useState(!revision && expanded);
  const [selected, setSelected] = useState(answers);
  const profileId = profile.id;
  const recorded = topics.filter((t) => results[t]);
  const closed = recorded.filter((t) => status(results[t]?.value) === "closed").length;
  const detail = "text-sm leading-6 text-muted";
  function record(topic: Topic) {
    return (
      <form
        className="space-y-2 py-2"
        onSubmit={(event) => {
          event.preventDefault();
          const value = new FormData(event.currentTarget).get("value");
          void save({ action: "outcome", profileId, topic, value });
        }}
      >
        <label className="block text-sm font-semibold">
          Come è andata?
          <select name="value" className={select + " mt-1"} required defaultValue="">
            <option value="" disabled>
              Scegli un esito
            </option>
            {choices(topic)
              .filter((value) => !(results[topic]?.value === "integration" && value === "ready"))
              .map((value) => (
                <option key={value} value={value}>
                  {labels[value]}
                </option>
              ))}
          </select>
        </label>
        {choices(topic).includes("changed") && (
          <p className={detail}>
            Se hai cambiato offerta, aggiungiamo il controllo della nuova bolletta al check-up.
          </p>
        )}
        <button className={primary + " w-full"} disabled={busy}>
          Salva esito
        </button>
      </form>
    );
  }
  return (
    <section
      aria-label={"Opportunità di " + profile.label}
      className="min-w-0 space-y-3 rounded-2xl border border-line bg-white p-4 wrap-anywhere sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <h2 className="text-xl font-bold">{profile.label}</h2>
        {!editing && (
          <button type="button" className={revision ? secondary : primary} onClick={() => setEditing(true)}>
            {revision ? "Modifica check-up" : "Inizia il check-up"}
          </button>
        )}
      </div>
      {!editing && (
        <Link className={secondary} href={"/bonus?profilo=" + encodeURIComponent(profileId)}>
          Esplora bonus e agevolazioni →
        </Link>
      )}
      {feedback}
      {editing ? (
        <form
          className="space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            const discard = recorded.some((t) => !selected.includes(t));
            if (discard && !confirm("Eliminare anche gli esiti delle voci che hai tolto dal check-up?")) return;
            void save({ action: "save", profileId, answers: selected, discard });
          }}
        >
          <p className={detail}>
            Seleziona ciò che riguarda questo profilo. Puoi saltare qualsiasi sezione. Per una spesa condivisa
            scegli un solo profilo di casa.
          </p>
          {questions.map((q) => (
            <fieldset key={q.title} className="min-w-0">
              <legend className="mb-2 font-bold">{q.title}</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {Object.entries(q.options).map(([key, text]) => {
                  const topic = key as Answer;
                  const active = selected.includes(topic);
                  return (
                    <label
                      key={topic}
                      className={
                        "flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 text-sm font-medium " +
                        (active ? "border-brand bg-brand-soft text-brand-dark" : "border-line")
                      }
                    >
                      <input
                        type="checkbox"
                        className="size-5 shrink-0 accent-brand"
                        checked={active}
                        onChange={() =>
                          setSelected(active ? selected.filter((a) => a !== topic) : [...selected, topic])
                        }
                      />
                      {text}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ))}
          <p className={detail}>
            Salvi le scelte nell’account. Per personalizzare i prossimi passi usiamo anche le checklist e le
            analisi di questo profilo. Puoi cancellare il check-up in ogni momento.
          </p>
          <button className={primary + " w-full"} disabled={busy || !selected.length}>
            Salva e mostra le opportunità
          </button>
          {!selected.length && <p className={detail}>Scegli almeno una voce per iniziare.</p>}
          <div className="flex flex-wrap justify-between gap-2">
            {(revision || !expanded) && (
              <button
                type="button"
                disabled={busy}
                className={secondary}
                onClick={() => {
                  setSelected(answers);
                  setEditing(false);
                }}
              >
                Annulla
              </button>
            )}
            {revision && (
              <button
                type="button"
                className="min-h-11 text-sm font-semibold text-danger-dark"
                disabled={busy}
                onClick={() => {
                  if (
                    confirm(
                      "Cancellare scelte ed esiti del check-up di " +
                        profile.label +
                        "? I documenti e le liste resteranno disponibili.",
                    )
                  )
                    void save({ action: "reset", profileId });
                }}
              >
                Cancella check-up ed esiti
              </button>
            )}
          </div>
        </form>
      ) : revision ? (
        <>
          <div className="flex flex-wrap gap-2 text-sm font-semibold">
            <span className="rounded-full bg-brand-soft px-3 py-1 text-brand-dark">{items.length} da vedere</span>
            <span className="rounded-full bg-teal-50 px-3 py-1 text-teal-900">{closed} esiti conclusivi</span>
          </div>
          {!items.length && (
            <p className={detail}>
              Nessun suggerimento aperto per le scelte attuali. Aggiorna il check-up se cambia qualcosa.
            </p>
          )}
          {items.map((item) => (
            <article key={item.topic} className="space-y-2 rounded-xl border border-line p-3 sm:p-4">
              {item.rank === 0 && (
                <p className="text-xs font-bold uppercase tracking-wide text-amber-900">Da controllare prima</p>
              )}
              <h3 className="text-lg font-bold">{item.title}</h3>
              <p className={detail}>{item.why}</p>
              {results[item.topic] && (
                <p className="text-sm font-semibold">Ultimo esito · {labels[results[item.topic]!.value]}</p>
              )}
              <Link className={primary + " w-full sm:w-auto"} href={item.href} prefetch={false}>
                {item.action} →
              </Link>
              <details>
                <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-brand">
                  Registra esito o nascondi
                </summary>
                {record(item.topic)}
              </details>
            </article>
          ))}
          {!!recorded.length && (
            <details>
              <summary className="min-h-11 cursor-pointer py-3 font-semibold text-brand">
                I miei esiti ({recorded.length})
              </summary>
              <p className={detail}>
                Ultima risposta per tema. Un esito qui non modifica liste, scadenze o risparmi registrati.
              </p>
              <ul className="divide-y divide-line">
                {recorded.map((t) => {
                  const result = results[t]!;
                  return (
                    <li key={t} className="py-3">
                      <strong>{rules[t].title}</strong>
                      <p className={detail}>
                        {labels[result.value]} · {calendarDate(result.day)}
                      </p>
                      <button
                        type="button"
                        className={secondary}
                        disabled={busy}
                        onClick={() => void save({ profileId, action: "outcome", topic: t, value: null })}
                      >
                        Rimuovi esito
                      </button>
                    </li>
                  );
                })}
              </ul>
            </details>
          )}
        </>
      ) : (
        <p className={detail}>Scegli cosa vuoi seguire per questo profilo.</p>
      )}
    </section>
  );
}

export function PolicyForm({
  userId,
  revision,
  rules: policy,
}: {
  userId: string;
  revision: string | null;
  rules: Policy;
}) {
  const { save, busy, feedback } = useChange(userId, revision);
  const [values, setValues] = useState(policy);
  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        void save({ action: "policy", rules: values });
      }}
    >
      {topics.map((topic) => (
        <label
          key={topic}
          className="grid items-center gap-2 border-b border-line pb-3 font-medium sm:grid-cols-[1fr_12rem]"
        >
          {rules[topic].title}
          <select
            className={select}
            value={values[topic]}
            onChange={(event) => setValues({ ...values, [topic]: Number(event.target.value) })}
          >
            {["Sospesa", "Alta", "Normale", "Bassa"].map((label, i) => (
              <option value={i} key={label}>
                {label}
              </option>
            ))}
          </select>
        </label>
      ))}
      {feedback}
      <button disabled={busy || topics.every((t) => values[t] === policy[t])} className={primary}>
        Salva priorità
      </button>
    </form>
  );
}
