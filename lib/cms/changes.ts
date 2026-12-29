// Compare values rather than serialized JSON. Object key order can change in PostgreSQL.
const labels: Record<string, string> = {
  title: "Titolo",
  description: "Descrizione",
  reviewedOn: "Data di verifica",
  navigation: "Ricerca",
  topic: "Tema",
  audience: "Destinatari",
  keywords: "Parole chiave",
  guide: "Guida",
  destination: "Dove presentare la richiesta",
  destinationHeading: "Intestazione destinazione",
  stepsHeading: "Intestazione passaggi",
  link: "Servizio",
  alternative: "Alternative",
  documents: "Documenti",
  steps: "Passaggi",
  source: "Fonte",
  supportingList: "Lista di supporto",
  references: "Riferimenti",
  example: "Esempio",
  detail: "Istruzioni",
  label: "Etichetta",
  href: "Indirizzo",
  rows: "Righe",
  calculation: "Calcolo",
  amount: "Importo",
  checks: "Prima di iniziare",
  path: "Percorso",
  options: "Opzioni",
  choice: "Risposta",
  question: "Domanda",
  next: "Passo successivo",
  mistake: "Errore",
  fields: "Campi",
  preparation: "Preparazione",
  first: "Priorità",
  other: "Altri casi",
  caf: "CAF",
  simulations: "Simulazioni",
  caseName: "Caso",
  context: "Contesto",
  field: "Campo",
  lab: "Laboratorio",
};
type Value = string | number | boolean;
export type Difference = { section: string; label: string; before?: string; after?: string };
export function differences(before: unknown, after: unknown) {
  const changes: Difference[] = [];
  function visit(a: unknown, b: unknown, path: string[]) {
    if (a === b) return;
    const object = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === "object";
    if (object(a) || object(b)) {
      const left = object(a) ? a : {},
        right = object(b) ? b : {};
      for (const k of new Set([...Object.keys(left), ...Object.keys(right)])) {
        const title = /^\d+$/.test(k) ? String(Number(k) + 1) : (labels[k] ?? k);
        visit(left[k], right[k], [...path, title]);
      }
      return;
    }
    const show = (v: Value | undefined) => (v === undefined ? undefined : String(v));
    const parts = path[0] === "Guida" ? path.slice(1) : path;
    const section = parts.length > 1 ? parts[0] : "Informazioni generali";
    changes.push({ section, label: parts.join(" › "), before: show(a as Value), after: show(b as Value) });
  }
  visit(before, after, []);
  return changes;
}
export function emphasis(before: string, after: string) {
  let start = 0,
    end = 0;
  const a = Array.from(before),
    b = Array.from(after);
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  while (end < Math.min(a.length, b.length) - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++;
  return (side: "before" | "after") => {
    const value = side === "before" ? a : b;
    return [
      value.slice(0, start).join(""),
      value.slice(start, value.length - end).join(""),
      value.slice(value.length - end).join(""),
    ];
  };
}
