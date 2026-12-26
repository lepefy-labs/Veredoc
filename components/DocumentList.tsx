"use client";

import { fetchArchive, type ArchiveQuery } from "@/lib/dashboard/search";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Badge from "@/components/ui/Badge";
import Card from "@/components/ui/Card";
import { DOCUMENTO_LABEL } from "@/lib/config/constants";
import { AnalysisStatus, ProfileKind } from "@prisma/client";
import { DASHBOARD_DOCUMENT_PAGE_SIZE, type DashboardDocumentPage, type ReviewFilter } from "@/lib/dashboard/summary";

export interface ProfileOption {
  id: string;
  label: string;
  kind: ProfileKind;
  isDefault: boolean;
}

interface DocumentListProps {
  initialPage: DashboardDocumentPage;
  documentCount: number;
  profiles: ProfileOption[];
  currentProfileId?: string;
  search?: ArchiveQuery;
  onChanged?: () => void;
  filter: ReviewFilter | null;
}

function ConfirmDialog({ onConfirm, onCancel, loading }: { onConfirm: () => void; onCancel: () => void; loading: boolean }) {
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 p-4 sm:items-center" onClick={onCancel}>
      <div role="dialog" aria-modal="true" aria-labelledby="confirm-delete-title" onClick={(e) => e.stopPropagation()} className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-5 shadow-lg sm:p-6">
        <p id="confirm-delete-title" className="text-sm leading-6 text-ink">Sei sicuro di voler eliminare questo documento? I dati analizzati verranno rimossi definitivamente.</p>
        <div className="grid grid-cols-2 gap-3 sm:flex sm:justify-end">
          <button onClick={onCancel} disabled={loading} autoFocus className="min-h-11 rounded-xl border border-line px-4 text-sm text-muted hover:bg-page disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-brand">Annulla</button>
          <button onClick={onConfirm} disabled={loading} className="min-h-11 rounded-xl bg-danger px-4 text-sm text-white hover:bg-red-600 disabled:opacity-60">{loading ? "Eliminazione…" : "Elimina"}</button>
        </div>
      </div>
    </div>
  );
}

export default function DocumentList({ initialPage, documentCount, profiles, currentProfileId, filter, search, onChanged }: DocumentListProps) {
  const router = useRouter();
  const [hiddenIds, setHiddenIds] = useState<string[]>([]);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [movingId, setMovingId] = useState<string | null>(null);
  const [rowError, setRowError] = useState<Record<string, string>>({});
  const [extra, setExtra] = useState<DashboardDocumentPage>({ documents: [], nextCursor: initialPage.nextCursor });
  const [loadingPage, setLoadingPage] = useState(false);
  const [pageError, setPageError] = useState("");
  const allDocuments = [...initialPage.documents, ...extra.documents];
  const documents = allDocuments.filter((doc) => !hiddenIds.includes(doc.id));
  const remaining = Math.max(0, documentCount - allDocuments.length);

  async function loadMore() {
    if (!extra.nextCursor || loadingPage) return;
    setLoadingPage(true);
    setPageError("");
    try {
      let page: DashboardDocumentPage;
      if (search) page = await fetchArchive(search, extra.nextCursor);
      else {
        if (!currentProfileId) throw new Error("Profilo mancante");
        const query = new URLSearchParams({ cursor: extra.nextCursor });
        if (filter) query.set("filtro", filter);
        const response = await fetch(`/api/profiles/${encodeURIComponent(currentProfileId)}/documents?${query}`);
        if (!response.ok) throw new Error("Pagina non disponibile");
        page = await response.json();
      }
      const loadedIds = new Set(allDocuments.map((document) => document.id));
      setExtra((previous) => ({
        documents: [...previous.documents, ...page.documents.filter((document) => !loadedIds.has(document.id))],
        nextCursor: page.nextCursor,
      }));
    } catch {
      setPageError("Impossibile caricare altri documenti. Riprova.");
    } finally {
      setLoadingPage(false);
    }
  }

  async function handleDelete(id: string) {
    setDeleting(true);
    try {
      const res = await fetch(`/api/documents/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json() as { error?: string };
        setRowError((prev) => ({ ...prev, [id]: data.error ?? "Errore durante l'eliminazione." }));
      } else {
        setHiddenIds((prev) => [...prev, id]);
        onChanged?.();
        router.refresh();
      }
    } catch {
      setRowError((prev) => ({ ...prev, [id]: "Errore di rete." }));
    } finally {
      setDeleting(false);
      setConfirmDeleteId(null);
    }
  }

  async function handleMove(id: string, profileId: string) {
    if (profileId === documents.find(doc => doc.id === id)?.profileId) return;
    setMovingId(id);
    setRowError((prev) => ({ ...prev, [id]: "" }));
    try {
      const res = await fetch(`/api/documents/${id}/profile`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profileId }),
      });
      if (!res.ok) {
        const data = await res.json() as { error?: string };
        setRowError((prev) => ({ ...prev, [id]: data.error ?? "Impossibile spostare il documento." }));
        return;
      }
      setHiddenIds((prev) => [...prev, id]);
      onChanged?.();
      router.refresh();
    } catch {
      setRowError((prev) => ({ ...prev, [id]: "Errore di rete." }));
    } finally {
      setMovingId(null);
    }
  }

  if (documents.length === 0 && !extra.nextCursor) {
    return <p className="py-4 text-sm text-muted">Nessun documento in questo profilo.</p>;
  }

  return (
    <>
      {confirmDeleteId && <ConfirmDialog onConfirm={() => handleDelete(confirmDeleteId)} onCancel={() => setConfirmDeleteId(null)} loading={deleting} />}
      <div className="space-y-3">
        {documents.map((doc) => {
          const importo = doc.amount;
          const fornitore = doc.counterparty;

          return (
            <Card key={doc.id} padding="sm" className="space-y-3">
              <Link href={`/analyze?id=${encodeURIComponent(doc.id)}`} prefetch={false} className="block rounded-lg transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-ink">{DOCUMENTO_LABEL[doc.type] ?? doc.type}</p>
                  {doc.review ? <span className={"rounded-full px-2.5 py-1 text-xs font-semibold " +
                    (doc.review.kind === "verifica" ? "bg-amber-100 text-amber-950" : "bg-brand-soft text-brand")}>
                    {doc.review.kind === "verifica" ? "Da verificare" : "Dati incompleti"}
                  </span> : <Badge status={doc.status as AnalysisStatus} />}
                </div>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                  <div className="min-w-0">
                    {doc.period && <p className="mt-1 text-sm font-medium wrap-anywhere text-ink">{doc.period}</p>}
                    <p className="mt-0.5 truncate text-xs text-muted">{doc.fileName}</p>
                    {fornitore && <p className="mt-0.5 truncate text-xs text-muted">{fornitore}</p>}
                  </div>
                  <div className="max-w-32 text-right wrap-anywhere">
                    {importo !== null && <p className="font-mono text-sm font-bold text-ink">{importo.toLocaleString("it-IT", { style: "currency", currency: "EUR", useGrouping: "always" })}</p>}
                    <p className="mt-0.5 text-xs text-muted">Caricato il<br />{new Date(doc.createdAt).toLocaleDateString("it-IT", { timeZone: "Europe/Rome" })}</p>
                  </div>
                </div>
                {doc.review && <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 rounded-lg bg-page px-3 py-2 text-sm leading-5 text-ink">
                  <span className="min-w-0 flex-1 basis-44 wrap-anywhere">{doc.review.reason}</span>
                  <span className="py-1 font-semibold text-brand">Apri analisi →</span>
                </div>}
              </Link>

              <div className="border-t border-line pt-3">
                <div className="grid gap-2 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center">
                  <label className="text-xs font-medium text-muted" htmlFor={`move-${doc.id}`}>Profilo</label>
                  <select
                    id={`move-${doc.id}`}
                    value={doc.profileId}
                    disabled={movingId === doc.id}
                    onChange={(e) => handleMove(doc.id, e.target.value)}
                    className="min-h-11 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink disabled:opacity-50 sm:min-h-0 sm:w-auto sm:py-1.5 sm:text-xs"
                  >
                    {profiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.label}</option>)}
                  </select>
                  <button type="button" onClick={() => setConfirmDeleteId(doc.id)} className="min-h-11 justify-self-start rounded-lg px-1 text-sm font-medium text-danger hover:underline sm:min-h-0 sm:justify-self-end sm:text-xs">Elimina documento</button>
                </div>
              </div>
              {rowError[doc.id] && <p className="text-xs text-danger">{rowError[doc.id]}</p>}
            </Card>
          );
        })}
      </div>
      {pageError && <p role="alert" className="mt-3 text-sm text-danger">{pageError}</p>}
      {extra.nextCursor && (
        <button
          type="button"
          onClick={loadMore}
          disabled={loadingPage || deleting || movingId !== null}
          className="mt-3 min-h-11 w-full rounded-xl border border-line bg-white px-4 text-sm font-medium text-brand hover:bg-brand-soft"
        >
          {loadingPage ? "Caricamento…" : remaining > 0 ? `Mostra altri ${Math.min(remaining, DASHBOARD_DOCUMENT_PAGE_SIZE)} di ${remaining}` : "Mostra altri documenti"}
        </button>
      )}
    </>
  );
}
