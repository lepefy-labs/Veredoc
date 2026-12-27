import type { PracticalGuide } from "./guide-content.ts";
import type { GuideCheck } from "./guide-checks.ts";
import type { AssistantInstruction } from "./guide-assistant.ts";

type Source = PracticalGuide["source"];
export type Evidence = AssistantInstruction & {
  section: "documenti" | "passaggi" | "prima" | "dove";
  source: Source;
};

export function guideEvidence(guide: PracticalGuide, checks: readonly GuideCheck[] = []): Evidence[] {
  return [
    ...checks.map(({ title, detail, href, label }) => ({ title, detail, source: { href, label }, section: "prima" as const })),
    ...guide.documents.map(row => ({ ...row, source: guide.source, section: "documenti" as const })),
    ...guide.steps.map(row => ({ ...row, source: guide.source, section: "passaggi" as const })),
    { title: guide.link.label, detail: guide.destination, section: "dove" as const, source: guide.source },
    { title: "Alternative e assistenza", detail: guide.alternative, section: "dove" as const, source: guide.source },
  ].filter(row => row.title.trim() && row.detail.trim() && row.source.label.trim() && /^https:\/\//.test(row.source.href));
}

// Both sides build the same vocabulary from the published edition. No free text
// or checklist values cross the network. The server never trusts client excerpts.
const ignored = new Set(("alla alle allo agli della delle dello degli dall dalla dalle dell nella nelle nello negli per con una uno che del dei dai dal sui sul tra fra anche prima dopo cosa come dove quali quale quando quanto quanti entro giorni devo posso serve servono fare faccio avere vorrei sapere sono questo questa mio mia miei puoi non senza solo bisogno possibile informazioni indicazioni grazie guida dati caso domanda richiesta inps presentare inviare presento invio verificare controllare seguire necessari portare ufficiale servizio sito trovo trovare occorre occorrono richiedere quale anno").split(" "));
function normalized(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-z]+/g, " ").trim();
}

function words(text: string) {
  return [...new Set(normalized(text).split(" ").filter(w => w.length >= 3 && !ignored.has(w)))];
}

function vocabulary(rows: Evidence[]) {
  return [...new Set(rows.flatMap(r => words(r.title + " " + r.detail)))].sort();
}

const intents = {
  termini: "Quali sono i termini o le date da verificare?",
  documenti: "Quali documenti devo preparare?",
  accesso: "Dove e come accedo al servizio?",
  requisiti: "Quali condizioni devo verificare?",
  passaggi: "Quali passaggi devo seguire?",
  dettaglio: "Quali istruzioni riguardano questi argomenti?",
};
type Intent = keyof typeof intents;
export type Lookup = { intent: Intent; terms: number[] };

function detect(text: string): Intent {
  if (/\b(scad\w*|entro|termine|termini|quando|quanti giorni|quale anno|che anno|decorrenza|ritardo)\b/.test(text)) return "termini";
  if (/\b(document\w*|alleg\w*|portare|prepar\w*|certificat\w*)\b/.test(text)) return "documenti";
  if (/\b(requisit\w*|condizioni|diritto|spetta|esclusion\w*)\b/.test(text)) return "requisiti";
  if (/\b(dove|online|accesso|acced\w*|portale|sportello|assistenza)\b/.test(text)) return "accesso";
  if (/\b(passaggi|procedura|procedere|iniziare|comincio|come fare|come faccio)\b/.test(text)) return "passaggi";
  return "dettaglio";
}

export function localLookup(text: string, rows: Evidence[], guideTitle = ""): Lookup | null {
  const clean = normalized(text);
  const intent = detect(clean);
  const vocab = vocabulary(rows);
  const subject = words(guideTitle);
  const selected = words(clean).filter(w => {
    if (intent === "dettaglio") return true;
    if (subject.includes(w)) return false;
    return !/^(?:scadenz[ae]|termin[ei]|scade|document[oi]|prepar\w*|allegati|accesso|acced\w*|online|requisiti|condizioni|diritto|spetta|passaggi|procedura|procedere|iniziare|comincio)$/.test(w);
  });
  const terms = selected.map(word => vocab.indexOf(word)).filter(index => index >= 0);
  // A generic intent alone must not match unrelated questions like "quando scade il passaporto?".
  if (!terms.length && (selected.length || intent === "dettaglio")) return null;
  return { intent, terms: terms.slice(0, 6).sort((a, b) => a - b) };
}

function bonus(row: Evidence, intent: Intent) {
  const text = normalized(row.title + " " + row.detail);
  if (intent === "termini") {
    if (/\b(entro|giorni|scadenz[ae]|decorrenza|termine|termini)\b/.test(text)) return 6;
    if (/\b(anno|gennaio|dicembre|mesi)\b/.test(text)) return 2;
  }
  if (intent === "requisiti" && /\b(requisit\w*|condizion\w*|esclus\w*|esclud\w*|occorre|diritto|ammes\w*|eccezioni|necessar\w*)\b/.test(text)) return 4;
  if (intent === "accesso" && row.section === "dove") return 4;
  return row.section === intent ? 4 : 0;
}

export function resolveLookup(input: unknown, rows: Evidence[]) {
  if (!input || typeof input !== "object" || Object.keys(input).length !== 2) return null;
  const { intent, terms } = input as Lookup;
  const vocab = vocabulary(rows);
  if (typeof intent !== "string" || !Object.hasOwn(intents, intent) || !Array.isArray(terms) ||
      terms.length > 6 || (intent === "dettaglio" && !terms.length) ||
      !terms.every((n, i) => Number.isSafeInteger(n) && n >= 0 && n < vocab.length && (!i || n > terms[i - 1]))) return null;
  const keys = terms.map(n => vocab[n]);
  const ranked = rows.map(row => {
    const title = words(row.title);
    const detail = words(row.detail);
    const hits = keys.filter(w => title.includes(w) || detail.includes(w));
    const extra = bonus(row, intent);
    const score = hits.length * 5 + hits.filter(w => title.includes(w)).length * 2 + extra;
    return { row, hits, extra, score };
  });
  const candidates = ranked.filter(({ hits, extra }) => {
    if (!keys.length) return extra > 0;
    if (intent === "termini" || intent === "requisiti") return extra > 0 && hits.length > 0;
    return hits.length > 0;
  }).sort((a, b) => b.score - a.score).map(r => r.row);
  return { question: [intents[intent], ...keys].join(" "), candidates };
}
