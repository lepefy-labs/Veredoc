import { createHash } from "node:crypto";
import { approved } from "./monitor/probe.ts";

export const hash = (v: string) => createHash("sha256").update(v).digest("hex");
export type Check = {
  id: string;
  href: string;
  label: string;
  level: "ok" | "manual" | "blocked";
  reason: string;
  status: number | null;
  checked: string | null;
};
export type Report = { token: string; checks: Check[]; blocked: boolean; manual: number };
export type Reading = {
  id: string;
  digest: string | null;
  firstDigest: string | null;
  status: number | null;
  error: string | null;
  checkedAt: Date | null;
  successAt: Date | null;
};
export function references(content: unknown) {
  const links = new Map<string, { href: string; label: string; url: string }>();
  function walk(value: unknown) {
    if (!value || typeof value !== "object") return;
    if ("href" in value && typeof value.href === "string") {
      const href = value.href.trim(),
        url = href.split("#")[0];
      const id = hash(url);
      if (!links.has(id))
        links.set(id, {
          href,
          url,
          label: "label" in value && typeof value.label === "string" ? value.label : href,
        });
    }
    Object.values(value).forEach(walk);
  }
  walk(content);
  return links;
}

export function sourceReport(
  content: unknown,
  readings: Map<string, Reading>,
  baselines: Map<string, string | null>,
  now = Date.now(),
): Report {
  const evidence: (string | null)[][] = [];
  const checks: Check[] = [];
  for (const [id, { href, label }] of [...references(content)].sort(([a], [b]) => a.localeCompare(b))) {
    const r = readings.get(id);
    const base = baselines.get(id) ?? r?.firstDigest ?? null;
    const changed = baselines.has(id) && !!r?.digest && r.digest !== base;
    let level: Check["level"] = "manual",
      reason = "In attesa del primo controllo";
    if (!approved(href) || r?.error === "blocked" || r?.error === "address") {
      level = "blocked";
      reason = "Indirizzo non autorizzato";
    } else if (r?.status === 404 || r?.status === 410) {
      level = "blocked";
      reason = "Pagina non trovata o rimossa";
    } else if (r?.error) {
      reason =
        r.status === 403 ? "Accesso automatico rifiutato" : "Il monitor non ha potuto leggere la fonte";
    } else if (changed) reason = "Testo o documento cambiato";
    else if (r?.successAt && r.digest) {
      if (now - r.successAt.getTime() > 48 * 3600000) reason = "Ultima lettura oltre 48 ore fa";
      else {
        level = "ok";
        reason = "Raggiungibile";
      }
    }
    evidence.push([id, base, r?.digest ?? null, r?.error ?? null, String(r?.status ?? ""), level, reason]);
    checks.push({
      id,
      href,
      label,
      level,
      reason,
      status: r?.status ?? null,
      checked: r?.checkedAt?.toISOString() ?? null,
    });
  }
  return {
    checks,
    token: hash(JSON.stringify(evidence)),
    blocked: !checks.length || checks.some((s) => s.level === "blocked"),
    manual: checks.filter((s) => s.level === "manual").length,
  };
}
