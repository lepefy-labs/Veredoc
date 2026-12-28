import { createHash } from "node:crypto";
import { resolve4 } from "node:dns/promises";
import { request } from "node:https";
import { isIPv4 } from "node:net";
import { load } from "cheerio";

// Approved public origins only. Editorial permissions alone cannot extend this list.
const hosts = new Set([
  "aclimilano.it",
  "aclitorino.it",
  "innovazione.gov.it",
  "integrazionemigranti.gov.it",
  "italiana.esteri.it",
  "libertaciviliimmigrazione.dlci.interno.gov.it",
  "portaleservizi.dlci.interno.it",
  "prefettura.interno.gov.it",
  "public-anpr.github.io",
  "questure.poliziadistato.it",
  "salute.regione.emilia-romagna.it",
  "sc.anpr.interno.it",
  "servizi2.inps.it",
  "siisl.lavoro.gov.it",
  "www.agenziaentrate.gov.it",
  "www.anagrafenazionale.interno.it",
  "www.arera.it",
  "www.ausl.bologna.it",
  "www.caafemiliaromagna.it",
  "www.cafcisl.it",
  "www.cgiltreviso.it",
  "www.comune.milano.it",
  "www.comune.roma.it",
  "www.comune.torino.it",
  "www.funzionepubblica.gov.it",
  "www.gazzettaufficiale.it",
  "www.inca.it",
  "www.inps.it",
  "www.interno.gov.it",
  "www.italgas.it",
  "www.lavoro.gov.it",
  "www.normattiva.it",
  "www.portaleimmigrazione.it",
  "www.poste.it",
  "www.unibo.it",
  "www.unipd.it",
]);
const limit = 6 * 1024 * 1024;
type Format = "pdf" | "html";
export type Probe = {
  excerpt?: string;
  status: number | null;
  digest: string | null;
  format: Format | null;
  error: string | null;
};
export function approved(link: string) {
  try {
    const u = new URL(link);
    if (
      u.protocol !== "https:" ||
      u.port ||
      u.username ||
      u.password ||
      !hosts.has(u.hostname) ||
      link.length > 2500
    )
      return;
    u.hash = "";
    return u;
  } catch {
    return;
  }
}
export function publicAddress(ip: string) {
  if (!isIPv4(ip)) return false;
  const [a, b, c] = ip.split(".").map(Number);
  return !(
    a === 0 ||
    a === 10 ||
    a === 127 ||
    a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && (b === 168 || b === 0 || (b === 88 && c === 99))) ||
    (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
    (a === 203 && b === 0 && c === 113)
  );
}
function fail(error: string, status: number | null = null): Probe {
  return { error, status, digest: null, format: null };
}
export function fingerprint(body: Buffer, type: string): Probe {
  if (body.length > limit) return fail("size", 200);
  let normalized: string | Buffer;
  let format: Format;
  if (body.subarray(0, 5).toString() === "%PDF-") {
    if (!body.subarray(-2048).includes("%%EOF")) return fail("incomplete", 200);
    format = "pdf";
    normalized = body;
  } else if (/^text\/html\b|^application\/xhtml\+xml\b/i.test(type)) {
    const $ = load(body.toString("utf8"));
    $(
      "script,style,noscript,svg,nav,footer,aside,form,iframe,body > header,[hidden],[aria-hidden=true]",
    ).remove();
    const main = $("main, [role=main]").first();
    const root = main.length ? main : $("body");
    const text = root.text().normalize("NFC").replace(/\s+/gu, " ").trim();
    if (
      text.length < 80 ||
      /just a moment|access denied|verifica di essere umano|checking your browser/i.test($("title").text())
    )
      return fail("unreadable", 200);
    const files = root
      .find("a[href]")
      .toArray()
      .map((el) => $(el).attr("href"))
      .filter((h) => h && /\.pdf\b/i.test(h));
    normalized = [text, ...files].join("\n");
    format = "html";
  } else return fail("format", 200);
  return {
    excerpt: typeof normalized === "string" ? excerpt(normalized) : undefined,
    digest: createHash("sha256").update(normalized).digest("hex"),
    format,
    error: null,
    status: 200,
  };
}
function excerpt(text: string) {
  return Array.from(text.replaceAll("\0", "")).slice(0, 48000).join("");
}

// Only extract text. Never follow PDF links, render images or retain binary files.
async function pdfExcerpt(body: Buffer, signal: AbortSignal) {
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  signal.throwIfAborted();
  const task = getDocument({
    data: new Uint8Array(body),
    isEvalSupported: false,
    useSystemFonts: false,
    disableFontFace: true,
    verbosity: 0,
  });
  const stop = () => void task.destroy().catch(() => {});
  signal.addEventListener("abort", stop, { once: true });
  try {
    const doc = await task.promise;
    let text = "";
    for (let i = 1; i <= Math.min(doc.numPages, 20) && text.length < 48000; i++) {
      signal.throwIfAborted();
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      text += " " + content.items.map((item) => ("str" in item ? item.str : "")).join(" ");
      page.cleanup();
    }
    text = text.normalize("NFC").replace(/\s+/gu, " ").trim();
    return text.length >= 80 ? excerpt(text) : undefined;
  } finally {
    signal.removeEventListener("abort", stop);
    stop();
  }
}
type Response = { status: number; location?: string; body?: Buffer; type?: string };
async function download(url: URL, signal: AbortSignal): Promise<Response> {
  const ips = await resolve4(url.hostname);
  if (!ips.length || !ips.every(publicAddress)) throw Error("address");
  signal.throwIfAborted();
  // Pin the validated address. TLS and Host still use the approved origin.
  return new Promise((resolve, reject) => {
    const req = request(
      url,
      {
        agent: false,
        signal,
        family: 4,
        lookup: (_host, _opts, cb) => cb(null, ips[0], 4),
        headers: {
          "User-Agent": "Veredoc/1.0 (+https://www.veredoc.it)",
          Accept: "text/html, application/pdf, application/xhtml+xml",
          "Accept-Encoding": "identity",
        },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        if (status !== 200) {
          resolve({ status, location: res.headers.location });
          res.destroy();
          return;
        }
        const chunks: Buffer[] = [];
        let size = 0;
        res.on("error", reject);
        res.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > limit) {
            reject(Error("size"));
            res.destroy();
            return;
          }
          chunks.push(chunk);
        });
        res.on("end", () =>
          resolve({ status, type: res.headers["content-type"], body: Buffer.concat(chunks) }),
        );
      },
    );
    req.on("error", reject);
    req.end();
  });
}

export async function inspectSource(link: string, read = download): Promise<Probe> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  const timedOut = new Promise<never>((_, reject) =>
    controller.signal.addEventListener("abort", () => reject(Error("timeout")), { once: true }),
  );
  try {
    for (let i = 0; i < 4; i++) {
      const url = approved(link);
      if (!url) return fail("blocked");
      const r = await Promise.race([read(url, controller.signal), timedOut]);
      if ([301, 302, 303, 307, 308].includes(r.status) && r.location) {
        link = new URL(r.location, url).href;
        continue;
      }
      if (r.status !== 200 || !r.body) return fail("http", r.status);
      const result = fingerprint(r.body, r.type ?? "");
      if (result.format === "html" && /\.pdf(?:[?#]|$)/i.test(url.href)) return fail("format", 200);
      if (result.format === "pdf")
        result.excerpt = await Promise.race([pdfExcerpt(r.body, controller.signal), timedOut]).catch(
          () => undefined,
        );
      return result;
    }
    return fail("redirect");
  } catch (e) {
    return fail(
      e instanceof Error && ["address", "timeout", "size"].includes(e.message) ? e.message : "network",
    );
  } finally {
    clearTimeout(timer);
  }
}
