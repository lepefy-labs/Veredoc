"use client";

import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { openLocalPdf } from "@/lib/documents/local-pdf";

type Props = {
  file: File;
  copy?: string;
  ready: boolean;
  disabled: boolean;
  onReady: (ready: boolean) => void;
};

const maxSide = 1800;

export default function DocumentPreview({ file, copy, ready, disabled, onReady }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const source = useRef<PDFDocumentProxy | HTMLImageElement | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const isPdf = copy !== undefined || file.type === "application/pdf";

  useEffect(() => {
    let cancelled = false;
    let task: ReturnType<typeof openLocalPdf> | undefined;
    let url: string | undefined;
    async function open() {
      // The PRO copy is always a PDF, even when the input was a photo.
      if (isPdf) {
        const data = copy !== undefined
          ? Uint8Array.from(atob(copy), (c) => c.charCodeAt(0))
          : await file.arrayBuffer();
        if (cancelled) return;
        task = openLocalPdf(data);
        const pdf = await task.promise;
        if (cancelled) return;
        source.current = pdf;
        setTotal(pdf.numPages);
      } else {
        url = URL.createObjectURL(file);
        const photo = new Image();
        photo.src = url;
        await photo.decode();
        if (cancelled) return;
        source.current = photo;
        setTotal(1);
      }
    }
    void open().catch((err) => {
      if (!cancelled) setError(err?.name === "PasswordException"
        ? "Il PDF è protetto. Scegli una copia senza password."
        : "Anteprima non disponibile. Riprova o scegli un file leggibile.");
    });
    return () => {
      cancelled = true;
      source.current = null;
      if (url) URL.revokeObjectURL(url);
      void task?.destroy().catch(() => {});
    };
  }, [file, copy, isPdf, attempt]);

  useEffect(() => {
    const target = canvas.current;
    if (!total || !source.current || !target) return;
    let cancelled = false;
    let cancelRender: (() => void) | undefined;
    async function draw(doc: PDFDocumentProxy | HTMLImageElement, element: HTMLCanvasElement) {
      const ctx = element.getContext("2d");
      if (!ctx) throw new Error("canvas");
      if (doc instanceof HTMLImageElement) {
        const ratio = Math.min(1, maxSide / Math.max(doc.naturalWidth, doc.naturalHeight));
        element.width = Math.max(1, Math.round(doc.naturalWidth * ratio));
        element.height = Math.max(1, Math.round(doc.naturalHeight * ratio));
        ctx.drawImage(doc, 0, 0, element.width, element.height);
      } else {
        const sheet = await doc.getPage(page);
        if (cancelled) return;
        const { width, height } = sheet.getViewport({ scale: 1 });
        const viewport = sheet.getViewport({ scale: Math.min(2, maxSide / Math.max(width, height)) });
        element.width = Math.ceil(viewport.width);
        element.height = Math.ceil(viewport.height);
        const render = sheet.render({ canvasContext: ctx, viewport });
        cancelRender = () => render.cancel();
        await render.promise;
        sheet.cleanup();
      }
    }
    void draw(source.current, target).then(() => {
      if (cancelled) return;
      onReady(true);
    }).catch(() => {
      if (!cancelled) setError("Impossibile mostrare questa pagina. Riprova o cambia file.");
    });
    return () => {
      cancelled = true;
      cancelRender?.();
    };
  }, [total, page, onReady]);

  function navigate(next: number) {
    onReady(false);
    setPage(next);
  }

  const label = isPdf ? `Pagina ${page} di ${total}` : "Fotografia";
  const control = "min-h-11 min-w-11 rounded-lg border border-line px-2 font-semibold text-brand hover:bg-page disabled:opacity-40";
  return (
    <section aria-label="Anteprima del documento" className="space-y-2">
      <h2 className="font-semibold">Anteprima sul dispositivo</h2>
      {error ? (
        <div className="rounded-lg border border-line p-3">
          <p role="alert" className="text-danger">{error}</p>
          <button type="button" className="min-h-11 font-semibold text-brand underline" onClick={() => {
            setError(null);
            setTotal(0);
            setAttempt((n) => n + 1);
          }}>Riprova anteprima</button>
        </div>
      ) : (
        <>
          <p>{copy !== undefined
            ? "Controlla nella copia che i dati da nascondere siano coperti e gli importi restino leggibili."
            : "Controlla che il documento sia completo e che date e importi siano leggibili."}</p>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span role="status">{ready ? label : "Preparo l’anteprima…"}</span>
            <div className="flex gap-1">
              <button type="button" className={control} disabled={!ready || disabled}
                onClick={() => setZoom(!zoom)}>{zoom ? "Adatta" : "Ingrandisci"}</button>
              {total > 1 && <>
                <button type="button" className={control} aria-label="Pagina precedente"
                  disabled={!ready || disabled || page === 1} onClick={() => navigate(page - 1)}>‹</button>
                <button type="button" className={control} aria-label="Pagina successiva"
                  disabled={!ready || disabled || page === total} onClick={() => navigate(page + 1)}>›</button>
              </>}
            </div>
          </div>
          <div key={page} tabIndex={0} hidden={!ready} className="max-h-[55dvh] overflow-auto rounded-lg border border-line bg-page">
            <canvas ref={canvas} role="img" aria-label={label}
              className={zoom ? "block h-auto w-[200%] max-w-none" : "block h-auto w-full"} />
          </div>
        </>
      )}
    </section>
  );
}
