import { createHash } from "node:crypto";
import pdfLib from "pdf-lib";
import { validateDocumentBuffer } from "../../lib/documents/upload-validation.ts";
import type { AnalyzeDocumentParams, AnalyzeDocumentResult } from "../../lib/ai/types.ts";
import { checkReference, object, score, type Reference, type Outcome } from "./score.ts";

const { PDFDocument, PDFName } = pdfLib;

type Item = Reference & { sha256: string; pages: number };
type Batch = { items: Item[]; approvedForModel: boolean };
type Read = (item: Item) => Promise<Buffer>;
type Analyze = (params: AnalyzeDocumentParams) => Promise<AnalyzeDocumentResult>;

// These checks supplement independent inspection. Neither the file format nor
// a manifest assertion can establish that a document is anonymous.
export function parseBatch(input: unknown): Batch {
  if (!object(input) || input.independentReview !== true || input.realDocuments !== true ||
      input.anonymizationReviewed !== true || input.completeDocuments !== true ||
      !Array.isArray(input.items) || !input.items.length)
    throw new Error("Controllo preliminare incompleto.");
  const seen = new Set<string>();
  const items: Item[] = input.items.map((row: unknown) => {
    if (!object(row) || typeof row.sha256 !== "string" || !/^[a-f0-9]{64}$/.test(row.sha256) ||
        seen.has(row.sha256) || typeof row.pages !== "number" || !Number.isInteger(row.pages) || row.pages < 1)
      throw new Error("Campione duplicato o incompleto.");
    const { sha256, pages, cameraOriginal } = row;
    seen.add(sha256);
    checkReference(row);
    if (row.format === "photo" && (pages !== 1 || cameraOriginal !== true))
      throw new Error("Serve una fotografia completa di un documento di una pagina.");
    return { type: row.type, format: row.format, expected: row.expected, sha256, pages };
  });
  return { items, approvedForModel: input.approvedForModel === true };
}

export async function inspect(item: Item, bytes: Buffer) {
  const mimeType = validateDocumentBuffer(bytes);
  if (createHash("sha256").update(bytes).digest("hex") !== item.sha256 ||
      (mimeType === "application/pdf") !== (item.format === "pdf"))
    throw new Error("Il file non corrisponde al riferimento.");
  if (mimeType === "application/pdf") {
    const pdf = await PDFDocument.load(bytes, { updateMetadata: false, throwOnInvalidObject: true });
    if (pdf.getPageCount() !== item.pages || pdf.getAuthor() || pdf.getTitle() ||
        pdf.getSubject() || pdf.getKeywords() ||
        ["Metadata", "Names", "AcroForm", "OpenAction", "AA", "AF"].some((key) => pdf.catalog.has(PDFName.of(key))) ||
        pdf.getPages().some((p) => p.node.has(PDFName.of("Annots")) || p.node.has(PDFName.of("Metadata"))))
      throw new Error("Pagine o contenuti del PDF da verificare.");
  } else if (mimeType === "image/jpeg") {
    if (bytes.readUInt16BE(bytes.length - 2) !== 0xffd9 || !bytes.includes(Buffer.from([0xff, 0xda])) ||
        /Exif|http:\/\/ns\.adobe\.com|Photoshop 3\.0|\xff\xfe/.test(bytes.toString("latin1")))
      throw new Error("JPEG incompleto o con metadati.");
  } else if (bytes.subarray(-8, -4).toString("ascii") !== "IEND" ||
      !bytes.includes("IDAT") || /eXIf|tEXt|iTXt|zTXt/.test(bytes.toString("latin1"))) {
    throw new Error("PNG incompleto o con metadati.");
  }
  if (mimeType !== "application/pdf") {
    const decoder = await PDFDocument.create();
    const image = mimeType === "image/jpeg" ? await decoder.embedJpg(Uint8Array.from(bytes)) : await decoder.embedPng(bytes);
    if (!image.width || !image.height) throw new Error("Immagine non valida.");
  }
  return mimeType;
}

export async function preflight(batch: Batch, read: Read) {
  for (const [i, item] of batch.items.entries()) {
    try { await inspect(item, await read(item)); }
    catch { throw new Error("Controllo file fallito alla posizione " + (i + 1)); }
  }
}

export async function evaluate(batch: Batch, read: Read, analyze: Analyze) {
  if (!batch.approvedForModel) throw new Error("Invio non autorizzato.");
  await preflight(batch, read);
  const rows: { reference: Reference; outcome: Outcome }[] = [];
  for (const item of batch.items) {
    // Recheck the exact bytes that are sent. Keep one document in memory at a time.
    const bytes = await read(item);
    const mimeType = await inspect(item, bytes);
    try {
      const { raw } = await analyze({
        fileBase64: bytes.toString("base64"), mimeType, documentType: item.type,
      });
      rows.push({ reference: item, outcome: { raw } });
    } catch {
      rows.push({ reference: item, outcome: { failed: true } });
    }
  }
  return score(rows);
}
