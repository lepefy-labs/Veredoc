import { copyFile } from "node:fs/promises";
import { createRequire } from "node:module";

// Keep the browser worker and the PDF.js client on the same installed version.
const resolve = createRequire(import.meta.url).resolve;
await copyFile(
  resolve("pdfjs-dist/build/pdf.worker.min.mjs"),
  new URL("../public/pdf.worker.min.mjs", import.meta.url),
);
