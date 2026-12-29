// Companion to the published pv_isee_1 guide. No answers, amounts or files.
export const cafItems = [
  { id: "family", title: "Codici fiscali del nucleo", detail: "Porta il tuo documento d’identità valido e il codice fiscale di ogni componente del nucleo alla data della DSU.", question: "Chi devo includere nel mio nucleo?" },
  { id: "income", title: "Documenti sui redditi", detail: "Recupera CU o dichiarazione dei redditi dell’anno richiesto per ogni componente. Segnala al CAF anche redditi esteri o esenti, borse di studio e assegni di mantenimento.", question: "Quali documenti sui redditi devo portare?" },
  { id: "balance", title: "Saldo al 31 dicembre", detail: "Controlla il saldo per ciascun rapporto, comprese le carte con IBAN. Segnala conti esteri o chiusi nell’anno con le date di apertura e chiusura.", question: "Per quali conti e per quale anno serve il saldo?" },
  { id: "average", title: "Giacenza media", detail: "Chiedi la certificazione ISEE all’intermediario anche per i conti chiusi durante l’anno. Controlla che riporti la media annua oltre al saldo.", question: "Dove trovo la giacenza media e per quale anno?" },
  { id: "lease", title: "Contratto di affitto e canone", detail: "Se vivi in affitto, recupera il contratto registrato e il canone.", question: "Quali dati del contratto di affitto servono?" },
  { id: "assets", title: "Immobili e altri beni", detail: "Verifica quote e valori degli immobili anche esteri e capitale residuo dei mutui per acquisto o costruzione al 31 dicembre dell’anno di riferimento. Per i veicoli intestati oggi servono le targhe delle auto e delle moto da 500 cm³ in su e gli estremi di navi e imbarcazioni da diporto.", question: "Quali dati devo portare per gli immobili e gli altri beni?" },
  { id: "extra", title: "Altre richieste della sede", detail: "Rileggi le istruzioni della sede. Se nel nucleo ci sono persone con disabilità, prepara ente, numero e data della certificazione. Chiedi quali allegati servono per la prestazione.", question: "Serve altro per la prestazione che voglio richiedere?" },
] as const;

export const cafChoices = {
  pending: "Da controllare",
  missing: "Da recuperare",
  ask: "Chiedi al CAF",
  ready: "Ce l’ho",
  skip: "Non mi riguarda",
};
export type CafChoice = keyof typeof cafChoices;
export type CafItem = (typeof cafItems)[number];
export type CafState = Partial<Record<CafItem["id"], CafChoice>>;

export function readCafState(value: string | null): CafState {
  const clean: CafState = {};
  if (!value) return clean;
  try {
    const data: unknown = JSON.parse(value);
    if (!data || typeof data !== "object" || Array.isArray(data)) return clean;
    for (const { id } of cafItems) {
      const choice = (data as Record<string, unknown>)[id];
      if (typeof choice === "string" && Object.hasOwn(cafChoices, choice) && choice !== "pending" && !(id === "family" && choice === "skip")) {
        clean[id] = choice as CafChoice;
      }
    }
  } catch {
    return clean;
  }
  return clean;
}

type CafRow = CafItem | { id: "path"; title: string; detail: string; question: string };

export function cafList(plan?: {
  title: string;
  detail: string;
  caf?: { first: CafItem["id"][]; question: string };
}): readonly CafRow[] {
  if (!plan?.caf) return cafItems;
  const { first, question } = plan.caf;
  return [
    { id: "path", title: plan.title, detail: plan.detail, question },
    ...cafItems.filter(({ id }) => first.includes(id)),
    ...cafItems.filter(({ id }) => !first.includes(id)),
  ];
}

export function cafGroups(state: CafState, items: readonly CafRow[] = cafItems, pathChoice: CafChoice = "pending") {
  const groups: Record<CafChoice, CafRow[]> = { missing: [], ask: [], pending: [], ready: [], skip: [] };
  for (const item of items) {
    const choice = item.id === "path" ? pathChoice : state[item.id] ?? "pending";
    groups[choice].push(item);
  }
  return groups;
}
