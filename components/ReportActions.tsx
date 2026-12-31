"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { outcomes, type Outcome } from "@/lib/insights/outcome";

export function Question({ message, payroll }: { message: string; payroll: boolean }) {
  const [notice, setNotice] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(message);
      setNotice("Domanda copiata. Puoi incollarla nel tuo messaggio.");
    } catch {
      setNotice("Seleziona il testo qui sopra e copialo manualmente.");
    }
  }
  return (
    <div className="rounded-2xl bg-page p-4">
      <h3 className="font-bold">{payroll ? "Chiedi all’ufficio paghe" : "Chiedi al fornitore"}</h3>
      <p className="my-2 select-all">{message}</p>
      <button
        type="button"
        className="min-h-11 w-full rounded-xl bg-brand px-4 font-bold text-white hover:bg-brand-dark sm:w-auto"
        onClick={copy}
      >
        Copia la domanda
      </button>
      <p aria-live="polite" className="text-pine">
        {notice}
      </p>
    </div>
  );
}

export function FollowUp({
  id,
  updatedAt,
  initial,
  payroll,
}: {
  id?: string;
  updatedAt?: string;
  initial?: Outcome | null;
  payroll: boolean;
}) {
  const router = useRouter();
  const [saved, setSaved] = useState(initial ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save(next: Outcome | null) {
    if (!id) {
      setSaved(next);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/documents/" + encodeURIComponent(id), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ updatedAt, outcome: next, previous: saved }),
        signal: AbortSignal.timeout(15000),
      });
      if (!r.ok || !(await r.json()).saved) throw Error();
      setSaved(next);
      router.refresh();
    } catch {
      setError("Salvataggio non confermato. Ricarica il documento e ricontrolla l’esito.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section aria-label="Esito della verifica" className="border-t border-line p-4 text-sm leading-6 sm:p-6">
      <h3 className="text-lg font-bold">Hai chiarito il dubbio?</h3>
      <p>
        {id
          ? "Scegli per salvare il tuo esito nell’account. I promemoria restano invariati."
          : "Prova con l’esempio. La scelta dura fino al cambio di pagina."}
      </p>
      <div className="my-3 flex flex-wrap gap-2">
        {(Object.keys(outcomes) as Outcome[]).map((k) => (
          <button
            type="button"
            key={k}
            aria-pressed={saved === k}
            disabled={busy}
            onClick={() => save(saved === k ? null : k)}
            className="min-h-11 grow rounded-xl border border-line px-3 font-semibold aria-pressed:bg-pine aria-pressed:text-white"
          >
            {outcomes[k]}
          </button>
        ))}
      </div>
      <p aria-live="polite" className="text-pine">
        {busy
          ? "Salvataggio…"
          : saved && (
              <>
                {id && "Salvato. "}
                {saved === "pending"
                  ? "Conserva la domanda e verifica la risposta."
                  : saved === "clear"
                    ? "Conserva la spiegazione ricevuta."
                    : "Controlla che la rettifica compaia sul prossimo documento."}{" "}
                Seleziona di nuovo per rimuovere.
              </>
            )}
      </p>
      {error && <p role="alert">{error}</p>}
      {id && (
        <a
          className="inline-flex min-h-11 items-center font-semibold text-brand underline"
          href={"/dashboard#documento-" + encodeURIComponent(id)}
        >
          Imposta un promemoria per {payroll ? "il prossimo cedolino" : "la prossima bolletta"}
        </a>
      )}
    </section>
  );
}
