import { getDocument, GlobalWorkerOptions, version } from "pdfjs-dist";

GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs?v=" + version;

export function openLocalPdf(data: ArrayBuffer | Uint8Array) {
  return getDocument({ data, isEvalSupported: false });
}
