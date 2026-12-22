"use client";

import { Suspense, useCallback, useState, useRef } from "react";
import { useSession } from "next-auth/react";
import { useSearchParams, useRouter } from "next/navigation";
import FileUploader from "@/components/FileUploader";
import AnalysisResult, { type DocMeta } from "@/components/AnalysisResult";
import DocumentRedactor from "@/components/DocumentRedactor";
import DocumentPreview from "@/components/DocumentPreview";
import ProfileSelector from "@/components/ProfileSelector";
import Card from "@/components/ui/Card";
import Link from "next/link";
import AnalysisPrivacy from "@/components/AnalysisPrivacy";
import { resolveEntitlements } from "@/lib/account/entitlements";
import { MAX_FILE_SIZE_BYTES } from "@/lib/config/constants";

type Draft = { file: File; pdf?: { base64: string; areas: number } };
type Issue = { message: string; uncertain?: boolean; expired?: boolean };

function AnalyzeFlow({ initialDocumentId, profileId }: { initialDocumentId: string | null; profileId: string | null }) {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [profile, setProfile] = useState<{ id: string; label: string } | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [previewReady, setPreviewReady] = useState(false);
  const [issue, setIssue] = useState<Issue | null>(null);
  const [sending, setSending] = useState(false);
  const [checkedArchive, setCheckedArchive] = useState(false);
  const busy = useRef(false);
  const [docMeta, setDocMeta] = useState<DocMeta | null>(null);
  const { plan, monthlyAnalyses } = resolveEntitlements(session?.user?.plan);
  const isPro = plan === "PRO";
  const editing = isPro && draft && !draft.pdf;
  const heading = useRef<HTMLHeadingElement>(null);

  const selectProfile = useCallback((id: string, label: string) => setProfile({ id, label }), []);

  function changeDraft(next: Draft | null) {
    setPreviewReady(false);
    setIssue(null);
    setCheckedArchive(false);
    setDraft(next);
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    });
  }

  async function send() {
    if (!draft || !profile || !previewReady || oversize || busy.current || editing || (issue?.uncertain && !checkedArchive)) return;
    busy.current = true;
    setSending(true);
    setCheckedArchive(false);
    setIssue(null);
    let received = false;
    try {
      const { file, pdf } = draft;
      const options: RequestInit = { method: "POST", signal: AbortSignal.timeout(90000) };
      if (pdf) {
        options.headers = { "Content-Type": "application/json" };
        options.body = JSON.stringify({ fileBase64: pdf.base64, mimeType: "application/pdf", fileName: file.name, profileId: profile.id });
      } else {
        const form = new FormData();
        form.append("file", file);
        form.append("profileId", profile.id);
        options.body = form;
      }
      const res = await fetch("/api/documents/upload", options);
      const data = await res.json().catch(() => null);
      if (res.status >= 400 && res.status < 500 && res.status !== 408) {
        const message = res.status === 401 ? "Sessione scaduta. Accedi di nuovo e riseleziona il file."
          : res.status === 413 ? "Il file supera il limite di invio. Prova con un PDF più leggero."
          : res.status === 429 ? data?.message ?? "Limite raggiunto. Controlla il tuo piano in Account."
          : data?.error ?? "File non accettato. Verifica il documento e il profilo.";
        setIssue({ message, expired: res.status === 401 });
        return;
      }
      if (!res.ok || typeof data?.id !== "string" || !data.id) throw new Error("unconfirmed");
      router.replace("/analyze?id=" + encodeURIComponent(data.id));
      received = true;
    } catch {
      setIssue({ uncertain: true, message: "Ricezione da verificare. Controlla se il file è già in Documenti prima di riprovare, per evitare una seconda analisi." });
    } finally {
      if (!received) {
        busy.current = false;
        setSending(false);
      }
    }
  }

  if (status === "loading") return <main className="p-8 text-center" role="status">Caricamento…</main>;
  if (!session) return <main className="p-8 text-center"><Link className="text-brand underline" href={"/login?callbackUrl=" + encodeURIComponent(initialDocumentId ? "/analyze?id=" + encodeURIComponent(initialDocumentId) : "/analyze")}>Accedi per continuare</Link></main>;

  const bytes = draft?.pdf ? Math.floor(draft.pdf.base64.replace(/=+$/, "").length * 3 / 4) : draft?.file.size ?? 0;
  const oversize = bytes > MAX_FILE_SIZE_BYTES;
  const step = !draft ? 1 : editing ? 2 : isPro ? 3 : 2;
  const title = initialDocumentId ? docMeta?.title ?? "La tua analisi" : !draft ? "Scegli il documento" : editing ? "Oscura i dati personali" : "Controlla prima di inviare";

  return (
    <main className="min-h-screen px-4 pb-28 pt-6 sm:py-10">
      <div className="mx-auto max-w-2xl space-y-5 text-ink">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold text-brand">
          <span>{initialDocumentId ? "Analisi documento" : `Passaggio ${step} di ${isPro ? 3 : 2}`}</span>
          <Link className="inline-flex min-h-11 items-center underline" href="/dashboard/documenti">I miei documenti</Link>
        </div>
        <div>
          <h1 ref={heading} tabIndex={-1} className="text-2xl font-bold outline-none">{title}</h1>
          {docMeta?.subtitle && <p className="mt-1 wrap-anywhere text-sm text-muted">{docMeta.subtitle}</p>}
          {!initialDocumentId && <p className="mt-2 text-sm">Piano {isPro ? "PRO" : "gratuito"} · fino a {monthlyAnalyses} analisi al mese · <Link href="/account" target="_blank" rel="noopener" className="text-brand underline">Controlla utilizzo ↗</Link></p>}
        </div>
        {initialDocumentId ? (
          <AnalysisResult documentId={initialDocumentId} onReset={() => router.replace("/analyze")} onDocLoaded={setDocMeta} />
        ) : !draft ? (
          <Card>
            <div className="space-y-4">
              <ProfileSelector initialProfileId={profile?.id ?? profileId} selectedProfileId={profile?.id ?? null} onSelect={selectProfile} />
              <div className="text-sm leading-6">
                <p>Il file resta sul dispositivo fino alla conferma. {isPro ? "Nel prossimo passaggio puoi coprire i dati personali." : "Se vuoi coprire dati personali, prepara una copia oscurata prima di sceglierla."}</p>
                <p className="mt-2">Se hai già un documento dello stesso tipo, con lo stesso fornitore o datore di lavoro, confronteremo i periodi in questo profilo. Usa profili distinti per persone o utenze diverse.</p>
                <AnalysisPrivacy />
              </div>
              {profile && <FileUploader onUpload={(file) => changeDraft({ file })} loading={false} />}
              <Link className="inline-flex min-h-11 items-center font-semibold text-brand underline" href="/analisi">Guarda gli esempi gratuiti</Link>
            </div>
          </Card>
        ) : (
          <>
            {isPro && <div hidden={!editing}><Card>
              <p className="mb-4 text-sm leading-6">Trascina sui dati da coprire. Lascia leggibili importi, date e voci. Controlla tutte le pagine prima di proseguire.</p>
              <DocumentRedactor file={draft.file} onReady={(base64, areas) => changeDraft({ file: draft.file, pdf: { base64, areas } })} onCancel={() => changeDraft(null)} />
            </Card></div>}
            {!editing && <Card>
              <div className="space-y-4 text-sm leading-6">
                <dl className="grid gap-3 rounded-xl bg-brand-soft p-4">
                  <div><dt>Profilo</dt><dd className="wrap-anywhere font-semibold">{profile?.label}</dd></div>
                  <div><dt>Nome del file da inviare</dt><dd className="wrap-anywhere font-semibold">{draft.file.name}</dd></div>
                  <div><dt>Contenuto · {Math.ceil(bytes / 1024).toLocaleString("it-IT")} KB</dt>
                    <dd className="font-semibold">{draft.pdf ? "Copia PDF · " + (draft.pdf.areas ? "aree coperte manualmente " + draft.pdf.areas : "nessuna area oscurata") : "File originale, senza modifiche di Veredoc"}</dd></div>
                </dl>
                {!oversize && <DocumentPreview file={draft.file} copy={draft.pdf?.base64} ready={previewReady} disabled={sending} onReady={setPreviewReady} />}
                <p>Con «Invia e analizza» invierai il file e il suo nome. Potrai eliminarlo da Documenti.</p>
                <AnalysisPrivacy />
                {oversize && <p role="alert" className="font-semibold text-danger">La copia supera 10 MB. Scegli un file più leggero.</p>}
                {issue && <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-950">
                  <p role="alert">{issue.message}</p>
                  {issue.expired && <Link className="font-semibold underline" href="/login?callbackUrl=%2Fanalyze">Accedi di nuovo</Link>}
                  {issue.uncertain && <>
                    <Link href="/dashboard/documenti" target="_blank" rel="noopener" className="inline-flex min-h-11 items-center font-semibold underline">Apri Documenti ↗</Link>
                    <label className="flex min-h-11 items-center gap-2"><input type="checkbox" className="size-5 shrink-0 accent-brand" checked={checkedArchive} onChange={(e) => setCheckedArchive(e.target.checked)} />Ho verificato che il file manca</label>
                  </>}
                </div>}
                {sending && <p role="status">Invio in corso. Tieni aperta questa pagina.</p>}
                <button type="button" disabled={!previewReady || sending || oversize || issue?.expired || (issue?.uncertain && !checkedArchive)}
                  className="min-h-12 w-full rounded-lg bg-brand px-4 font-semibold text-white hover:bg-brand-dark disabled:opacity-50" onClick={send}>Invia e analizza</button>
                <div className="flex flex-wrap justify-between gap-2">
                  <button disabled={sending} className="min-h-11 font-semibold text-brand underline" onClick={() => changeDraft(null)}>Cambia file o profilo</button>
                  {draft.pdf && <button disabled={sending} className="min-h-11 font-semibold text-brand underline" onClick={() => changeDraft({ file: draft.file })}>Rivedi oscuramenti</button>}
                </div>
              </div>
            </Card>}
          </>
        )}
      </div>
    </main>
  );
}

function AnalyzeContent() {
  const searchParams = useSearchParams();
  const urlId = searchParams.get("id");
  const profileId = searchParams.get("profile");

  return <AnalyzeFlow key={urlId ? "result:" + urlId : "new:" + (profileId ?? "")} initialDocumentId={urlId} profileId={profileId} />;
}

export default function AnalyzePage() {
  return (
    <Suspense fallback={<main className="min-h-screen flex items-center justify-center px-4"><p className="text-sm text-muted">Caricamento...</p></main>}>
      <AnalyzeContent />
    </Suspense>
  );
}
