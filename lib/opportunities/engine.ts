import { benefits, isBenefit, reviewBy, type Validity } from "./benefits.ts";
import { todayInRome, validDay } from "../pratiche/checklist-schedule.ts";
import { checklistUrl, type ChecklistKey, type ChecklistProgress } from "../pratiche/checklist-state.ts";

export const questions = [
  {
    title: "Casa e famiglia",
    options: {
      move: "Sto cambiando casa",
      birth: "È in arrivo o è nato un figlio",
      children: "Ho figli a carico",
      nursery: "Un figlio frequenta il nido",
      caf: "Devo preparare l’ISEE al CAF",
    },
  },
  {
    title: "Bonus da seguire",
    options: {
      newborn: "Bonus nuovi nati",
      electricity: "Bonus sociale elettrico",
      heating: "Bonus sociale gas",
      water: "Bonus sociale idrico",
      waste: "Bonus sociale rifiuti",
    },
  },
  { title: "Lavoro", options: { job: "Ho perso il lavoro", pay: "Voglio controllare la busta paga" } },
  {
    title: "Bollette",
    options: {
      light: "Voglio controllare la luce",
      gas: "Voglio controllare il gas",
      switched: "Ho cambiato offerta luce o gas",
    },
  },
] as const;
export type Answer = (typeof questions)[number] extends infer Q
  ? Q extends { options: infer O }
    ? keyof O
    : never
  : never;
const options = questions.flatMap((q) => Object.keys(q.options)) as Answer[];
export function parseAnswers(value: unknown): Answer[] | null {
  if (!Array.isArray(value) || !value.length || value.length > options.length) return null;
  const chosen = options.filter((key) => value.includes(key));
  return chosen.length === value.length ? chosen : null;
}

export const rules = {
  job: {
    title: "Organizza i passi dopo la perdita del lavoro",
    why: "Hai indicato che hai perso il lavoro.",
    slug: "percorso-perdita-lavoro",
    priority: 1,
  },
  caf: {
    title: "Prepara l’appuntamento ISEE",
    why: "Hai in programma un incontro al CAF.",
    slug: "preparazione-dsu-isee",
    priority: 1,
  },
  move: {
    title: "Organizza il cambio casa",
    why: "Hai indicato un trasloco.",
    slug: "percorso-cambio-casa",
    priority: 2,
  },
  birth: {
    title: "Prepara le pratiche per la nascita",
    why: "Hai indicato una nascita in famiglia.",
    slug: "percorso-nascita",
    priority: 2,
  },
  children: {
    title: "Verifica i requisiti per l’Assegno unico",
    why: "Hai indicato figli a carico.",
    slug: "assegno-unico",
    priority: 3,
  },
  nursery: {
    title: "Controlla la guida al bonus nido",
    why: "Hai indicato la frequenza del nido.",
    slug: "bonus-asilo-nido",
    priority: 2,
  },
  pay: {
    title: "Controlla la busta paga",
    why: "Vuoi controllare le voci del cedolino.",
    type: "BUSTA_PAGA",
    priority: 2,
  },
  light: {
    title: "Controlla la bolletta della luce",
    why: "Vuoi capire la spesa per la luce.",
    type: "BOLLETTA_LUCE",
    priority: 3,
  },
  gas: {
    title: "Controlla la bolletta del gas",
    why: "Vuoi capire la spesa per il gas.",
    type: "BOLLETTA_GAS",
    priority: 3,
  },
  newborn: {
    title: benefits.newborn.name,
    why: "Segui il bonus per nascita o adozione.",
    benefit: true,
    priority: 1,
  },
  electricity: {
    title: benefits.electricity.name,
    why: "Segui l’agevolazione sulla luce.",
    benefit: true,
    priority: 2,
  },
  heating: { title: benefits.heating.name, why: "Segui l’agevolazione sul gas.", benefit: true, priority: 2 },
  water: { title: benefits.water.name, why: "Segui l’agevolazione sull’acqua.", benefit: true, priority: 2 },
  waste: { title: benefits.waste.name, why: "Segui l’agevolazione sulla TARI.", benefit: true, priority: 2 },
  switched: { title: "Verifica il cambio di offerta", why: "Hai cambiato offerta luce o gas.", priority: 2 },
} as const;
export type Topic = keyof typeof rules;
export const topics = Object.keys(rules) as Topic[];
export function isTopic(value: unknown): value is Topic {
  return typeof value === "string" && Object.hasOwn(rules, value);
}
export type Policy = Record<Topic, number>;
export const defaults = Object.fromEntries(topics.map((t) => [t, rules[t].priority])) as Policy;
function record(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}
export function parsePolicy(v: unknown): Policy | null {
  return record(v) &&
    Object.keys(v).length === topics.length &&
    topics.every((t) => [0, 1, 2, 3].some((n) => v[t] === n))
    ? (v as Policy)
    : null;
}
// Expand only the exact policy shape used before benefits, never a partial policy submitted by a client.
export function storedPolicy(input: unknown): Policy {
  const legacy = topics.filter((t) => !("benefit" in rules[t]));
  if (record(input) && Object.keys(input).length === legacy.length && legacy.every((t) => Object.hasOwn(input, t)))
    return parsePolicy({ ...defaults, ...input }) ?? defaults;
  return parsePolicy(input) ?? defaults;
}
export const labels = {
  submitted: "Domanda presentata, attendo l’esito",
  granted: "Agevolazione riconosciuta",
  denied: "Agevolazione non riconosciuta",
  ready: "Il CAF ha potuto procedere al primo incontro",
  integrated: "Pratica conclusa dopo l’integrazione",
  integration: "Il CAF ha chiesto altri documenti",
  done: "Pratica conclusa",
  clarified: "Verifica conclusa",
  corrected: "Rettifica confermata",
  stayed: "Ho mantenuto l’offerta",
  changed: "Ho cambiato offerta",
  pending: "Da approfondire",
  dismissed: "Non mi interessa",
};
export type Outcome = keyof typeof labels;
export type Results = Partial<Record<Topic, { value: Outcome; day: string }>>;
export function choices(topic: Topic): Outcome[] {
  if (isBenefit(topic))
    return [
      ...(topic === "children" || topic === "nursery" ? ["done" as const] : []),
      ...(["newborn", "children", "nursery"].includes(topic) ? ["submitted" as const] : []),
      "granted",
      "denied",
      "pending",
      "dismissed",
    ];
  const specific: Outcome[] =
    topic === "caf"
      ? ["ready", "integration", "integrated"]
      : "slug" in rules[topic]
        ? ["done"]
        : topic === "pay" || topic === "switched"
          ? ["clarified", "corrected"]
          : ["clarified", "corrected", "stayed", "changed"];
  return [...specific, "pending", "dismissed"];
}
export function parseResults(value: unknown): Results {
  const results: Results = {};
  if (record(value))
    for (const topic of topics) {
      const entry = value[topic];
      if (record(entry) && choices(topic).some((x) => x === entry.value) && validDay(entry.day))
        results[topic] = { value: entry.value as Outcome, day: entry.day };
    }
  return results;
}
export function status(value?: Outcome) {
  if (!value || value === "submitted" || value === "pending" || value === "integration") return "open";
  return value === "dismissed" ? "dismissed" : "closed";
}
export type Signal = { id: string; type: string; review: unknown; createdAt?: Date };
export type ListSignal = { key: ChecklistKey; progress: ChecklistProgress | null };
export type Suggestion = { topic: Topic; title: string; why: string; action: string; href: string; rank: number };
export function suggest(
  answers: Answer[],
  results: Results,
  policy: Policy,
  profileId: string,
  docs: Signal[],
  lists: ListSignal[],
  published: Set<string>,
  today = todayInRome(),
  validity: Validity = {},
) {
  const id = encodeURIComponent(profileId);
  const upload = "/analyze?profile=" + id;
  const items: Suggestion[] = [];
  for (const topic of topics) {
    if (!answers.includes(topic) || !policy[topic]) continue;
    const rule = rules[topic];
    const last = results[topic];
    const latest = "type" in rule ? docs.find((d) => d.type === rule.type) : undefined;
    // Keep an explicit dismissal until the person removes it. A later upload can call for a fresh check.
    const fresh =
      last && status(last.value) === "closed" && latest?.createdAt && todayInRome(latest.createdAt) > last.day;
    if (status(last?.value) !== "open" && !fresh) continue;
    const add = (detail: string, action: string, href: string, urgent = false) =>
      items.push({
        topic,
        title: rule.title,
        why: (fresh ? "Hai caricato un nuovo documento dopo l’ultima verifica." : rule.why) + " " + detail,
        action,
        href,
        rank: urgent ? 0 : policy[topic],
      });
    if (isBenefit(topic) && (today > (validity[topic]?.deadline ?? reviewBy) || "benefit" in rule || last?.value === "submitted")) {
      add(
        today > (validity[topic]?.deadline ?? reviewBy)
          ? "Ricontrolla le regole alla fonte."
          : last?.value === "submitted"
            ? "Verifica l’esito sul servizio ufficiale."
            : "Verifica i requisiti e i prossimi passi.",
        "Controlla il bonus",
        "/bonus?profilo=" + id + "&misura=" + topic + "#" + topic,
      );
      continue;
    }
    if ("slug" in rule) {
      if (!published.has(rule.slug)) continue;
      const caf = topic === "caf";
      const list = lists.find(
        (l) => l.key.slug === rule.slug && l.key.mode === (caf ? "caf" : "guide") && l.progress,
      );
      const p = list?.progress;
      if (p?.outcome === "done" && !caf) continue;
      const url = checklistUrl({ slug: rule.slug, edition: "", profileId, mode: caf ? "caf" : "guide" });
      if (results[topic]?.value === "integration")
        add(
          "Hai segnalato una richiesta di integrazione. Ricontrolla i documenti.",
          "Rivedi la lista",
          url + "#documenti",
          true,
        );
      else if (p) add(p.next, "Riprendi la lista", url + p.target, !!p.groups.length);
      else
        add(
          caf
            ? "Scegli l’anno e controlla i documenti da portare."
            : "Consulta i passaggi e verifica le condizioni nella guida.",
          caf ? "Prepara la lista" : "Apri il percorso",
          url,
        );
    } else if (topic === "switched") {
      const bills = docs.filter((d) => d.type === "BOLLETTA_LUCE" || d.type === "BOLLETTA_GAS");
      const pair = new Set(bills.map((b) => b.type)).size < bills.length;
      const uncertain = bills.find((b, i) => b.review && bills.findIndex((x) => x.type === b.type) === i);
      if (uncertain) {
        add(
          "Prima di confrontare le offerte, controlla i dati incerti della bolletta.",
          "Verifica i dati",
          "/analyze?id=" + encodeURIComponent(uncertain.id),
          true,
        );
        continue;
      }
      if (pair)
        add(
          "Confronta bollette della stessa utenza prima e dopo il cambio.",
          "Apri i risparmi",
          "/dashboard/risparmi?profilo=" + id,
        );
      else
        add(
          "Per il confronto servono bollette della stessa utenza prima e dopo il cambio.",
          "Aggiungi una bolletta",
          upload,
        );
    } else {
      const doc = latest;
      if (!doc) add("Non ci sono ancora analisi di questo tipo nel profilo.", "Analizza il documento", upload);
      else
        add(
          doc.review
            ? "L’ultima analisi caricata contiene dati da controllare."
            : "Riparti dall’ultima analisi caricata nel profilo.",
          doc.review ? "Verifica i dati" : "Apri l’analisi",
          "/analyze?id=" + encodeURIComponent(doc.id),
          !!doc.review,
        );
    }
  }
  const sorted = items.sort((a, b) => a.rank - b.rank);
  // A bill flagged by both the supply and the change-of-plan rule needs one review.
  return sorted.filter(
    (item, i) =>
      !item.href.startsWith("/analyze?id=") || sorted.findIndex((other) => other.href === item.href) === i,
  );
}
