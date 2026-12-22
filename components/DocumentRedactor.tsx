"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { openLocalPdf } from "@/lib/documents/local-pdf";
import { PDFDocument } from "pdf-lib";

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface DocumentRedactorProps {
  file: File;
  onReady: (redactedPdfBase64: string, areas: number) => void;
  onCancel: () => void;
}

export default function DocumentRedactor({ file, onReady, onCancel }: DocumentRedactorProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [pages, setPages] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(0);
  const [rects, setRects] = useState<Rect[][]>([]);
  const [drawing, setDrawing] = useState(false);
  const [startPoint, setStartPoint] = useState<{ x: number; y: number } | null>(null);
  const [preview, setPreview] = useState<Rect | null>(null);
  const [loading, setLoading] = useState(true);
  const [composing, setComposing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Render document to pages[]
  useEffect(() => {
    let cancelled = false;
    let task: ReturnType<typeof openLocalPdf> | undefined;
    async function loadFile() {
      setLoading(true);

      if (file.type === "application/pdf") {
        const arrayBuffer = await file.arrayBuffer();
        if (cancelled) return;
        task = openLocalPdf(arrayBuffer);
        const pdf = await task.promise;
        const pageDataUrls: string[] = [];
        for (let i = 1; i <= pdf.numPages; i++) {
          if (cancelled) return;
          const page = await pdf.getPage(i);
          const viewport = page.getViewport({ scale: 1.5 });
          const canvas = document.createElement("canvas");
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          const ctx = canvas.getContext("2d")!;
          await page.render({ canvasContext: ctx, viewport }).promise;
          const image = canvas.toDataURL("image/png");
          page.cleanup();
          canvas.width = 0;
          if (image === "data:,") throw new Error("canvas");
          pageDataUrls.push(image);
        }
        if (!cancelled) {
          setPages(pageDataUrls);
          setRects(pageDataUrls.map(() => []));
        }
      } else {
        const url = URL.createObjectURL(file);
        try {
          const img = new Image();
          img.src = url;
          await img.decode();
          if (cancelled) return;
          const canvas = document.createElement("canvas");
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          canvas.getContext("2d")!.drawImage(img, 0, 0);
          const image = canvas.toDataURL("image/png");
          if (image === "data:,") throw new Error("canvas");
          setPages([image]);
          setRects([[]]);
        } finally {
          URL.revokeObjectURL(url);
        }
      }
      if (!cancelled) setLoading(false);
    }
    void loadFile().catch(() => {
      if (!cancelled) {
        setLoading(false);
        setError("Anteprima non disponibile. Verifica che il file sia leggibile e senza password, poi scegli di nuovo il documento.");
      }
    }).finally(() => {
      void task?.destroy().catch(() => {});
      task = undefined;
    });
    return () => {
      cancelled = true;
      void task?.destroy().catch(() => {});
      task = undefined;
    };
  }, [file]);

  // Draw current page + rects onto canvas
  useEffect(() => {
    if (!pages[currentPage] || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d")!;
    const img = new Image();
    img.onload = () => {
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      ctx.drawImage(img, 0, 0);
      (rects[currentPage] ?? []).forEach((r) => {
        ctx.fillStyle = "black";
        ctx.fillRect(r.x, r.y, r.width, r.height);
      });
      if (preview) {
        ctx.fillStyle = "rgba(220,0,0,0.4)";
        ctx.fillRect(preview.x, preview.y, preview.width, preview.height);
      }
    };
    img.src = pages[currentPage];
    return () => { img.onload = null; };
  }, [pages, currentPage, rects, preview]);

  function getCanvasCoords(e: React.MouseEvent | React.TouchEvent) {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    let clientX: number, clientY: number;
    if ("touches" in e) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  }

  function onMouseDown(e: React.MouseEvent) {
    const pt = getCanvasCoords(e);
    setDrawing(true);
    setStartPoint(pt);
    setPreview({ x: pt.x, y: pt.y, width: 0, height: 0 });
  }

  function onMouseMove(e: React.MouseEvent) {
    if (!drawing || !startPoint) return;
    const pt = getCanvasCoords(e);
    setPreview({
      x: Math.min(pt.x, startPoint.x),
      y: Math.min(pt.y, startPoint.y),
      width: Math.abs(pt.x - startPoint.x),
      height: Math.abs(pt.y - startPoint.y),
    });
  }

  function onMouseUp(e: React.MouseEvent) {
    if (!drawing || !startPoint) return;
    const pt = getCanvasCoords(e);
    const r: Rect = {
      x: Math.min(pt.x, startPoint.x),
      y: Math.min(pt.y, startPoint.y),
      width: Math.abs(pt.x - startPoint.x),
      height: Math.abs(pt.y - startPoint.y),
    };
    if (r.width > 4 && r.height > 4) {
      setRects((prev) => {
        const next = prev.map((arr) => [...arr]);
        next[currentPage] = [...(next[currentPage] ?? []), r];
        return next;
      });
    }
    setDrawing(false);
    setStartPoint(null);
    setPreview(null);
  }

  const touchCountRef = useRef(0);

  function onTouchStart(e: React.TouchEvent) {
    touchCountRef.current = e.touches.length;
    if (e.touches.length > 1) return; // pinch/zoom: let browser handle
    const pt = getCanvasCoords(e);
    setDrawing(true);
    setStartPoint(pt);
    setPreview({ x: pt.x, y: pt.y, width: 0, height: 0 });
  }

  function onTouchMove(e: React.TouchEvent) {
    if (e.touches.length > 1 || !drawing || !startPoint) return;
    const pt = getCanvasCoords(e);
    setPreview({
      x: Math.min(pt.x, startPoint.x),
      y: Math.min(pt.y, startPoint.y),
      width: Math.abs(pt.x - startPoint.x),
      height: Math.abs(pt.y - startPoint.y),
    });
  }

  function onTouchEnd(e: React.TouchEvent) {
    if (!drawing || !startPoint || touchCountRef.current > 1) {
      setDrawing(false);
      setStartPoint(null);
      setPreview(null);
      return;
    }
    const changedTouch = e.changedTouches[0];
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const pt = {
      x: (changedTouch.clientX - rect.left) * scaleX,
      y: (changedTouch.clientY - rect.top) * scaleY,
    };
    const r: Rect = {
      x: Math.min(pt.x, startPoint.x),
      y: Math.min(pt.y, startPoint.y),
      width: Math.abs(pt.x - startPoint.x),
      height: Math.abs(pt.y - startPoint.y),
    };
    if (r.width > 4 && r.height > 4) {
      setRects((prev) => {
        const next = prev.map((arr) => [...arr]);
        next[currentPage] = [...(next[currentPage] ?? []), r];
        return next;
      });
    }
    setDrawing(false);
    setStartPoint(null);
    setPreview(null);
  }

  function undoLast() {
    setRects((prev) => {
      const next = prev.map((arr) => [...arr]);
      next[currentPage] = next[currentPage].slice(0, -1);
      return next;
    });
  }

  const handleSubmit = useCallback(async () => {
    if (!pages.length || composing) return;
    setError(null);
    setComposing(true);
    try {
      const pdfDoc = await PDFDocument.create();
      for (let i = 0; i < pages.length; i++) {
        const offscreen = document.createElement("canvas");
        const img = new Image();
        img.src = pages[i];
        await img.decode();
        offscreen.width = img.naturalWidth;
        offscreen.height = img.naturalHeight;
        const ctx = offscreen.getContext("2d")!;
        ctx.drawImage(img, 0, 0);
        for (const r of rects[i] ?? []) {
          ctx.fillStyle = "black";
          ctx.fillRect(Math.floor(r.x), Math.floor(r.y), Math.ceil(r.width) + 1, Math.ceil(r.height) + 1);
        }
        const blob = await new Promise<Blob | null>((resolve) => offscreen.toBlob(resolve, "image/png"));
        if (!blob) throw new Error("canvas");
        const pngBytes = new Uint8Array(await blob.arrayBuffer());
        const pngImage = await pdfDoc.embedPng(pngBytes);
        const page = pdfDoc.addPage([pngImage.width, pngImage.height]);
        page.drawImage(pngImage, { x: 0, y: 0, width: pngImage.width, height: pngImage.height });
      }

      const pdfBytes = await pdfDoc.saveAsBase64();
      onReady(pdfBytes, rects.reduce((sum, page) => sum + page.length, 0));
    } catch {
      setError("Impossibile preparare la copia. Nessun file inviato. Riprova o scegli un file più leggero.");
    } finally {
      setComposing(false);
    }
  }, [pages, rects, onReady, composing]);

  if (loading || !pages.length) {
    return (
      <div className="text-center text-sm">
        {error ? <p role="alert">{error}</p> : <p role="status">Preparo l’anteprima…</p>}
        <button className="min-h-11 font-semibold text-brand underline" onClick={onCancel}>Torna alla scelta del file</button>
      </div>
    );
  }

  return (
    <fieldset disabled={composing} className="min-w-0 space-y-4">
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-ink">
          Pagina {currentPage + 1} di {pages.length}
        </span>
        <div className="flex gap-2">
          <button
            onClick={() => setCurrentPage((p) => Math.max(0, p - 1))}
            aria-label="Pagina precedente" disabled={currentPage === 0}
            className="min-h-11 min-w-11 rounded border border-line text-sm disabled:opacity-40 hover:bg-page"
          >
            ‹
          </button>
          <button
            onClick={() => setCurrentPage((p) => Math.min(pages.length - 1, p + 1))}
            aria-label="Pagina successiva" disabled={currentPage === pages.length - 1}
            className="min-h-11 min-w-11 rounded border border-line text-sm disabled:opacity-40 hover:bg-page"
          >
            ›
          </button>
        </div>
      </div>

      {/* Canvas */}
      <div className="relative w-full overflow-hidden rounded-lg border border-line bg-page">
        <canvas
          ref={canvasRef}
          className="w-full h-auto block"
          style={{ cursor: "crosshair", touchAction: "pinch-zoom", pointerEvents: composing ? "none" : "auto" }}
          onMouseDown={onMouseDown}
          onMouseMove={onMouseMove}
          onMouseUp={onMouseUp}
          onMouseLeave={() => { setDrawing(false); setPreview(null); }}
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
        />
      </div>

      <p className="text-xs text-muted">
        Trascina per oscurare le aree con dati personali (nome, codice fiscale, IBAN, ecc.)
      </p>

      {/* Actions */}
      <div className="flex flex-wrap gap-2 justify-between">
        <div className="flex gap-2">
          <button
            onClick={onCancel}
            className="px-4 py-2 rounded-lg border border-line text-sm text-muted hover:bg-page"
          >
            Annulla
          </button>
          <button
            onClick={undoLast}
            disabled={(rects[currentPage]?.length ?? 0) === 0}
            className="px-4 py-2 rounded-lg border border-line text-sm disabled:opacity-40 hover:bg-page"
          >
            Annulla ultimo
          </button>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleSubmit}
            disabled={composing}
            className="px-4 py-2 rounded-lg bg-brand text-white text-sm font-medium hover:bg-brand-dark disabled:opacity-50"
          >
            {composing ? "Preparazione..." : "Rivedi il documento"}
          </button>
        </div>
      </div>

    </fieldset>
  );
}
