"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PeriodComparison from "./PeriodComparison";
import {FollowUp} from "./ReportActions";
import {splitAgenda} from "@/lib/insights/outcome";
import ReviewExtraction from "@/components/ReviewExtraction";
import ResultHeadline from "@/components/ResultHeadline";
import { reportReview } from "@/lib/ai/report-review";
import BollettaReport from "@/components/BollettaReport";
import BustaPagaReport from "@/components/BustaPagaReport";
import type { Comparison } from "@/lib/insights/compare";
import { BollettaAnalysis } from "@/types/bolletta";
import { BustaPagaData } from "@/types/bustapaga";

export interface DocMeta {
  title: string;
  subtitle: string;
}

export interface DocumentData {
  updatedAt?: string;
  agenda?: unknown;
  rawExtracted?: Record<string, unknown> | null;
  profileId?: string;
  comparison?: Comparison;
  id: string;
  type: string;
  status: "PENDING" | "PROCESSING" | "AWAITING_CONFIRMATION" | "DONE" | "ERROR";
  analysis: unknown;
  fileName: string;
  anonymizedText?: string | null;
  anonymizedMap?: Record<string, string> | null;
  typeCorrected?: boolean;
  typeSelectedByUser?: string | null;
  processing?: {
    attempts: number;
    maxAttempts: number;
    errorCode: string | null;
    canRetry: boolean;
  };
  // true quando il server invierà un'email al termine dell'analisi.
  emailNotification?: boolean;
}

interface AnalysisResultProps {
  documentId: string;
  onReset?: () => void;
  onDocLoaded?: (meta: DocMeta) => void;
}

// Polling con backoff: frequente nei primi 2 minuti, poi rallenta e si ferma dopo 10 minuti.
const FAST_POLL_MS = 3000;
const SLOW_POLL_MS = 10000;
const FAST_POLL_WINDOW_MS = 2 * 60 * 1000;
const SLOW_THRESHOLD_MS = 90 * 1000;
const MAX_WAIT_MS = 10 * 60 * 1000;

function LoadingSpinner({ title, note }: { title?: string; note?: string }) {
  return (
    <div role="status" className="flex flex-col items-center gap-4 py-12 text-center">
      <div className="w-10 h-10 border-4 border-brand border-t-transparent rounded-full animate-spin" />
      <p className="text-sm font-medium text-ink transition-all">{title ?? "Analisi in corso…"}</p>
      <p className="max-w-sm text-xs text-muted">{note ?? "La pagina si aggiorna automaticamente."}</p>
    </div>
  );
}

function ReceivedNotice({ emailNotification }: { emailNotification: boolean }) {
  return (
    <div className="rounded-xl border border-[#86EFAC] bg-[#F0FDF4] px-4 py-4 sm:px-5" role="status" aria-live="polite">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-success text-sm font-bold text-white">✓</span>
        <div className="min-w-0 space-y-1">
          <p className="text-base font-semibold text-[#166534]">Documento ricevuto!</p>
          <p className="text-sm text-[#166534]">Stiamo elaborando la tua analisi.</p>
          <p className="text-sm text-[#166534]/90">
            {emailNotification
              ? "Puoi lasciare questa pagina: riceverai un'email quando il risultato sarà disponibile."
              : "Puoi lasciare questa pagina: ritroverai il risultato in Documenti appena sarà pronto."}
          </p>
        </div>
      </div>
    </div>
  );
}

const BOLLETTA_TIPO_LABEL: Record<string, string> = {
  luce: "Bolletta Luce",
  gas: "Bolletta Gas",
  internet: "Bolletta Internet",
  telefonia: "Bolletta Telefonia",
};

function resolveDocMeta(doc: DocumentData): DocMeta {
  if (doc.type === "BUSTA_PAGA") {
    const data = doc.analysis as BustaPagaData;
    return {
      title: "Busta Paga",
      subtitle: data?.datore_lavoro ?? "",
    };
  }
  const data = doc.analysis as BollettaAnalysis;
  return {
    title: BOLLETTA_TIPO_LABEL[data?.tipo] ?? "Bolletta",
    subtitle: data?.fornitore ?? "",
  };
}

export default function AnalysisResult({ documentId, onReset, onDocLoaded }: AnalysisResultProps) {
  const router = useRouter();
  const [doc, setDoc] = useState<DocumentData | null>(null);
  useEffect(()=>{
    if(doc?.status==="DONE" && window.location.hash==="#risparmio"){
      document.getElementById("risparmio")?.focus();
    }
  },[doc?.id,doc?.status]);
  const [loadError, setLoadError] = useState(false);
  const [polls, setPolls] = useState(0);
  const [waitStartedAt, setWaitStartedAt] = useState(() => Date.now());
  const [elapsedMs, setElapsedMs] = useState(0);
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);

  function applyDoc(data: DocumentData, startedAt = waitStartedAt) {
    setLoadError(false);
    setDoc(data);
    setPolls((p) => p + 1);
    setElapsedMs(Date.now() - startedAt);
    if (data.status === "DONE" && onDocLoaded) {
      onDocLoaded(resolveDocMeta(data));
    }
  }

  function fetchDoc(startedAt = waitStartedAt) {
    return fetch(`/api/documents/${documentId}`, { cache: "no-store", signal: AbortSignal.timeout(20000) })
      .then((r) => r.ok ? r.json() : null)
      .then((data) => {
        if (!["PENDING", "PROCESSING", "AWAITING_CONFIRMATION", "DONE", "ERROR"].includes(data?.status) || (data.status === "DONE" && !data.analysis)) throw new Error("unavailable");
        applyDoc(data as DocumentData, startedAt);
      })
      .catch(() => setLoadError(true));
  }

  useEffect(() => {
    if (!documentId) return;
    fetchDoc();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documentId]);

  const waitingForWorker = doc?.status === "PENDING" || doc?.status === "PROCESSING";
  const waitExpired = elapsedMs >= MAX_WAIT_MS;

  useEffect(() => {
    if (!doc || !waitingForWorker || waitExpired) return;

    const delay = elapsedMs < FAST_POLL_WINDOW_MS ? FAST_POLL_MS : SLOW_POLL_MS;
    const timer = setTimeout(() => fetchDoc(), delay);
    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc, polls, documentId, waitingForWorker, waitExpired]);

  function resumeWaiting() {
    const now = Date.now();
    setWaitStartedAt(now);
    setElapsedMs(0);
    fetchDoc(now);
  }

  async function retryAnalysis() {
    setRetrying(true);
    setRetryError(null);
    try {
      const response = await fetch(`/api/documents/${documentId}/retry`, { method: "POST" });
      if (!response.ok) {
        const body = await response.json().catch(() => null) as { error?: string } | null;
        setRetryError(body?.error ?? "Non è stato possibile riavviare l'analisi.");
        return;
      }
      resumeWaiting();
    } catch {
      setRetryError("Non è stato possibile riavviare l'analisi. Controlla la connessione e riprova.");
    } finally {
      setRetrying(false);
    }
  }

  if (loadError) return (
    <div className="space-y-3 rounded-xl border border-line bg-white p-5 text-sm">
      <p role="alert">Non riesco ad aprire il risultato. Controlla la connessione o verifica che il documento sia ancora nel tuo account.</p>
      <button className="min-h-11 font-semibold text-brand underline" onClick={() => {
        setLoadError(false);
        setDoc(null);
        resumeWaiting();
      }}>Ricarica il risultato</button>
    </div>
  );
  if (!doc) return <p role="status">Controllo lo stato del documento…</p>;

  if (doc.status === "AWAITING_CONFIRMATION") {
    return (
      <div className="rounded-xl border border-line bg-white p-6 text-center space-y-4">
        <p className="text-sm font-medium text-ink">
          Questo documento è stato caricato con una versione precedente di Veredoc e non può essere completato.
        </p>
        <p className="text-sm text-muted">Carica di nuovo il file per ottenere l&apos;analisi aggiornata.</p>
        {onReset && (
          <button
            onClick={onReset}
            className="inline-flex items-center justify-center px-4 py-2 bg-brand text-white rounded-lg text-sm font-medium hover:bg-brand-dark transition-colors"
          >
            Nuova analisi
          </button>
        )}
      </div>
    );
  }

  if (waitingForWorker) {
    if (waitExpired) {
      return (
        <div className="rounded-xl border border-line bg-white p-6 text-center space-y-4">
          <p className="text-sm font-medium text-ink">
            L&apos;analisi sta impiegando molto più tempo del previsto.
          </p>
          <p className="text-sm text-muted">
            {doc.emailNotification
              ? "Il documento resta in coda e il sistema lo riprende automaticamente: ti invieremo un'email quando il risultato sarà pronto."
              : "Il documento resta in coda e il sistema lo riprende automaticamente: puoi ritrovarlo più tardi in Documenti."}
          </p>
          <div className="flex flex-wrap gap-3 justify-center">
            <button
              onClick={resumeWaiting}
              className="inline-flex items-center justify-center px-4 py-2 bg-brand text-white rounded-lg text-sm font-medium hover:bg-brand-dark transition-colors"
            >
              Controlla di nuovo
            </button>
            <a
              href="/dashboard/documenti"
              className="inline-flex items-center justify-center px-4 py-2 bg-white text-ink border border-line rounded-lg text-sm font-medium hover:bg-page transition-colors"
            >
              Vai a Documenti
            </a>
          </div>
        </div>
      );
    }

    const attempts = doc.processing?.attempts ?? 0;
    const maxAttempts = doc.processing?.maxAttempts ?? 3;
    const isRetry = (doc.status === "PENDING" && attempts > 0) || (doc.status === "PROCESSING" && attempts > 1);
    const slow = elapsedMs >= SLOW_THRESHOLD_MS;

    let title: string | undefined;
    if (isRetry) {
      const next = doc.status === "PENDING" ? attempts + 1 : attempts;
      title = `Nuovo tentativo automatico in corso (${Math.min(next, maxAttempts)} di ${maxAttempts})`;
    } else if (doc.status === "PENDING") {
      title = "Documento in coda per l'analisi...";
    }
    const emailNotification = doc.emailNotification === true;
    const note = slow
      ? emailNotification
        ? "Sta impiegando più del previsto. Puoi chiudere questa pagina: ti invieremo un'email quando il risultato sarà pronto."
        : "Sta impiegando più del previsto. Puoi chiudere questa pagina: ritroverai il risultato in Documenti."
      : undefined;

    return (
      <div className="space-y-4">
        <ReceivedNotice emailNotification={emailNotification} />
        <LoadingSpinner title={title} note={note} />
      </div>
    );
  }

  if (doc.status === "ERROR") {
    const analysis = doc.analysis as Record<string, string> | null;
    const isUnsupported = analysis?.error === "documento_non_supportato";
    const errorMsg = isUnsupported
      ? analysis?.message
      : "Non siamo riusciti a completare l'analisi di questo documento, nemmeno con i tentativi automatici.";
    const canRetry = !isUnsupported && doc.processing?.canRetry === true;
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center space-y-4">
        <p className="text-sm font-medium text-red-700">{errorMsg}</p>
        {!isUnsupported && (
          <p className="text-sm text-red-700/80">
            {canRetry
              ? "Puoi riprovare l'analisi dello stesso file senza consumare un'altra analisi del tuo piano, oppure caricare un file più leggibile."
              : "Prova a caricare un file più leggibile (PDF originale o foto nitida)."}
          </p>
        )}
        {retryError && <p className="text-sm text-red-700">{retryError}</p>}
        <div className="flex flex-wrap gap-3 justify-center">
          {canRetry && (
            <button
              onClick={retryAnalysis}
              disabled={retrying}
              className="inline-flex items-center justify-center px-4 py-2 bg-brand text-white rounded-lg text-sm font-medium hover:bg-brand-dark transition-colors disabled:opacity-50"
            >
              {retrying ? "Riavvio..." : "Riprova l'analisi"}
            </button>
          )}
          {onReset && (
            <button
              onClick={onReset}
              className="inline-flex items-center justify-center px-4 py-2 bg-white text-ink border border-line rounded-lg text-sm font-medium hover:bg-page transition-colors"
            >
              Nuova analisi
            </button>
          )}
        </div>
      </div>
    );
  }

  const isBustaPaga = doc.type === "BUSTA_PAGA";

  const history = { periodHistory: doc.comparison, profileId: doc.profileId };
  const data = doc.analysis as Record<string, unknown>;
  const review = reportReview(doc.type, data);
  return <>
    <section aria-label="Riepilogo del risultato" className="rounded-2xl border border-line bg-white wrap-anywhere [&>header]:rounded-t-2xl">
      <ResultHeadline data={data} review={review} />
      <nav id="azioni-report" aria-label="Vai al risultato" className="flex flex-wrap gap-x-4 px-4 text-sm font-bold text-brand">
        <a className="inline-flex min-h-11 items-center" href="#controllo-dati">Controlla i dati</a>
        {review.uncertain && (data.tipo==="luce"||data.tipo==="gas") && <a className="inline-flex min-h-11 items-center" href="#risparmio">Aiuto e risparmio</a>}
        <a className="inline-flex min-h-11 items-center" href="#esito-report">Esito e promemoria</a>
      </nav>
      <PeriodComparison key={doc.id+doc.updatedAt} {...history} payroll={isBustaPaga}
        uncertain={!!(review.uncertain || review.mismatch)} warning={review.otherWarnings[0]?.title}
        energy={data.tipo==="luce" || data.tipo==="gas"} />
      <ReviewExtraction key={doc.id + doc.updatedAt} review={review}
        id={doc.id} updatedAt={doc.updatedAt} type={doc.type} data={data}
        original={doc.rawExtracted} onSaved={async () => {
          // Invalidate the previous dashboard and archive when navigating back.
          router.refresh();
          await fetchDoc();
          requestAnimationFrame(() => document.getElementById("controllo-dati")?.focus());
        }} />
    </section>
    <section id="esito-report" className="scroll-mt-24 rounded-2xl border border-line bg-white">
      <FollowUp key={doc.id} id={doc.id} initial={splitAgenda(doc.agenda).outcome} updatedAt={doc.updatedAt} payroll={isBustaPaga}/>
    </section>
    {isBustaPaga ? <BustaPagaReport data={doc.analysis as BustaPagaData} issues={review.issues} /> :
      <BollettaReport data={doc.analysis as BollettaAnalysis} documentId={doc.id} issues={review.issues} />}
  </>;
}
