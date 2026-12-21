// Inclusive UTC dates. A missing year, a special payslip or a malformed range
// must never silently become the date of upload.
export type Period = { start: number; end: number; label: string };
const months = "gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre".split(" ");
const dayMs = 86400000;

function endpoint(s: string) {
  const iso = /^((?:19|20)\d{2})[-/.](\d{1,2})(?:[-/.](\d{1,2}))?$/.exec(s);
  const local = /^(?:(\d{1,2})[-/.])?(\d{1,2})[-/.]((?:19|20)\d{2})$/.exec(s);
  if (!iso && !local) return null;
  const year = Number(iso?.[1] ?? local?.[3]);
  const month = Number(iso?.[2] ?? local?.[2]);
  const day = Number(iso?.[3] ?? local?.[1] ?? 1);
  const start = Date.UTC(year, month - 1, day);
  if (month < 1 || month > 12 || day < 1 || new Date(start).getUTCMonth() !== month - 1) return null;
  const exact = !!(iso?.[3] ?? local?.[1]);
  return { start, end: exact ? start : Date.UTC(year, month, 0), exact };
}

const shortDate = new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const monthYear = new Intl.DateTimeFormat("it-IT", { month: "long", year: "numeric", timeZone: "UTC" });

export function parsePeriod(value: unknown, payroll = false): Period | null {
  if (typeof value !== "string" || value.length > 120) return null;
  let s = value.toLowerCase().trim().replace(/[–—−]/g, "-")
    .replace(/^(?:periodo(?: di fatturazione)?|mese(?: di competenza)?|competenza)\s*:?\s*/, "")
    .replace(/^dal\s+/, "").replace(/\s+(?:al|a)\s+/g, " - ")
    .replace(/\b([a-z]+)\b\.?/g, (word, name: string) => {
      const index = months.findIndex((m) => name === m || name === m.slice(0, 3) || (name === "sett" && m === "settembre"));
      return index < 0 ? word : String(index + 1);
    }).replace(/(\d)\s+(?=\d)/g, "$1/").replace(/\s*-\s*/g, "-");

  // Gennaio-febbraio 2026 or dicembre-gennaio 2026.
  const pair = /^(\d{1,2})-(\d{1,2})\/((?:19|20)\d{2})$/.exec(s);
  if (pair) {
    const year = Number(pair[3]) - Number(Number(pair[1]) > Number(pair[2]));
    s = pair[1] + "/" + year + "-" + pair[2] + "/" + pair[3];
  }
  const single = endpoint(s);
  if (single) {
    if (single.exact) return null;
    return { start: single.start, end: single.end, label: monthYear.format(single.start) };
  }
  if (payroll) return null;
  for (let i = 1; i < s.length; i++) {
    if (s[i] !== "-") continue;
    const a = endpoint(s.slice(0, i));
    const b = endpoint(s.slice(i + 1));
    if (!a || !b || a.exact !== b.exact || a.start > b.start) continue;
    const format = a.exact ? shortDate : monthYear;
    return { start: a.start, end: b.end, label: format.format(a.start) + " – " + format.format(b.end) };
  }
  return null;
}

export function gapBetween(current: Period, before: Period) {
  return current.start - before.end > dayMs;
}
