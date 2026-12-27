import type { ChecklistKey, ChecklistProgress, ChecklistState } from "./checklist-state.ts";

export const sources = {
  "naspi": {
    "label": "INPS · NASpI",
    "url": "https://www.inps.it/it/it/dettaglio-scheda.it.schede-servizio-strumento.schede-servizi.50593.naspi-indennit-mensile-di-disoccupazione.html"
  },
  "discoll": {
    "label": "INPS · DIS-COLL",
    "url": "https://www.inps.it/it/it/dettaglio-scheda.it.schede-servizio-strumento.schede-servizi.dis-coll-indennit-mensile-di-disoccupazione-50183.dis-coll-indennit-mensile-di-disoccupazione.html"
  },
  "bonus": {
    "label": "INPS · Bonus nuovi nati",
    "url": "https://www.inps.it/it/it/dettaglio-scheda.it.schede-servizio-strumento.schede-servizi.bonus-nuovi-nati.html"
  },
  "assegno": {
    "label": "INPS · Assegno unico",
    "url": "https://www.inps.it/it/it/dettaglio-scheda.it.schede-servizio-strumento.schede-servizi.assegno-unico-e-universale-per-i-figli-a-carico-55984.assegno-unico-e-universale-per-i-figli-a-carico.html"
  },
  "nascita": {
    "label": "Comune di Torino · Nascita",
    "url": "https://www.comune.torino.it/servizi/dichiarare-nascita-un-figlio"
  },
  "comune": {
    "label": "Comune di Milano · Trasferimento e TARI",
    "url": "https://www.comune.milano.it/servizi/anagrafe/cambio-di-residenza"
  },
  "energia": {
    "label": "ARERA · Fornitura elettrica",
    "url": "https://www.arera.it/single-digital-gateway-elettricita"
  },
  "isee": {
    "label": "INPS · Portale ISEE",
    "url": "https://www.inps.it/it/it/dettaglio-scheda.it.schede-servizio-strumento.schede-servizi.Portale-unico-ISEE.html"
  },
  "siisl": {
    "label": "Ministero del Lavoro · SIISL",
    "url": "https://www.lavoro.gov.it/notizie/pagine/indicazioni-operative-siisl-beneficiari-naspi-discoll"
  },
  "salute": {
    "label": "Regione Lombardia · Scelta del medico",
    "url": "https://www.regione.lombardia.it/sanita/prenotazioni-e-tempi-d-attesa/cambio-medico"
  },
  "nido": {
    "label": "INPS · Bonus asilo nido",
    "url": "https://www.inps.it/it/it/dettaglio-scheda.it.schede-servizio-strumento.schede-servizi.bonus-asilo-nido-e-forme-di-supporto-presso-la-propria-abitazione-51105.bonus-asilo-nido-e-forme-di-supporto-presso-la-propria-abitazione.html"
  }
} as const;

type Task = {
  id: string;
  title: string;
  detail: string;
  source: keyof typeof sources;
  guide?: string;
  documents: string[];
};

export type LifePlan = {
  slug: string;
  title: string;
  summary: string;
  topic: "casa" | "famiglia" | "lavoro";
  match: RegExp;
  questions: [string, ...string[]][];
  tasks: (answers: number[]) => Task[];
};

const identity = "Documento di identità e codice fiscale";
const child = "Codice fiscale del bambino, appena disponibile";
const family = "Dati del nucleo, redditi e patrimoni per la DSU";
const address = "Indirizzo completo, data di ingresso e titolo di occupazione";
const work = "Contratto e comunicazione di cessazione con data e motivo";

function isee(current: boolean): Task {
  return current
    ? { id: "corrente", title: "Valuta l’ISEE corrente", source: "isee", guide: "isee-corrente",
        detail: "Con un ISEE ordinario valido verifica al CAF se la variazione lavorativa o reddituale soddisfa i requisiti. Porta anche le prove dei redditi recenti.",
        documents: ["ISEE ordinario valido", work, "Prospetti dei redditi recenti e dei trattamenti percepiti"] }
    : { id: "dsu", title: "Prepara la DSU per l’ISEE", source: "isee", guide: "preparazione-dsu-isee",
        detail: "Verifica con il CAF il nucleo da dichiarare e il tipo di ISEE adatto alla prestazione. Dopo la DSU controlla l’attestazione.",
        documents: [identity, family] };
}

export const plans: LifePlan[] = [
  {
    slug: "percorso-cambio-casa", title: "Cambio casa", topic: "casa",
    summary: "Residenza, bollette, tassa rifiuti e medico.",
    match: /trasloc|cambi\w* (?:di )?(?:casa|abitazione|residenza)|trasferisc|trasferito|trasferita|\btari\b/,
    questions: [
      ["La nuova casa sarà la tua dimora abituale in Italia?", "Sì, devo aggiornare la residenza", "Ho già inviato la dichiarazione", "No, è un soggiorno temporaneo"],
      ["A che punto sono luce e gas?", "Attivi a nome di un’altra persona", "Contatori presenti ma forniture cessate", "Situazioni diverse o da verificare", "Già sistemati"],
      ["Cambi zona di assistenza sanitaria?", "Sì o non lo so", "No"],
    ],
    tasks: ([move, energy, health]) => {
      const tasks: Task[] = [];
      if (move !== 2) tasks.push(move === 0
        ? { id: "residenza", title: "Dichiara la nuova residenza", source: "comune", guide: "cambio-residenza",
            detail: "Per un trasloco in Italia comunica il cambio entro 20 giorni dal trasferimento. Verifica gli allegati su ANPR o con il Comune di arrivo.",
            documents: [identity, address, "Dati delle persone che si trasferiscono"] }
        : { id: "esito", title: "Verifica l’esito della dichiarazione", source: "comune", guide: "cambio-residenza",
            detail: "Controlla lo stato della pratica e le eventuali richieste di integrazione del Comune.", documents: ["Ricevuta della dichiarazione di residenza"] });
      if (energy !== 3) tasks.push({
        id: ["voltura", "subentro", "utenze"][energy],
        title: ["Chiedi la voltura", "Chiedi il subentro", "Verifica ogni fornitura"][energy],
        detail: [
          "Se la fornitura è attiva, chiedi al venditore di cambiare l’intestatario. Concorda la lettura di consegna.",
          "Con contratto cessato e contatore già usato, chiedi la riattivazione al venditore. Per un contatore mai attivato chiedi la prima attivazione.",
          "Controlla luce e gas separatamente. Distingui la voltura di un contratto attivo dal subentro dopo cessazione. Per un contatore assente verifica l’allacciamento.",
        ][energy],
        source: "energia", guide: "voltura-o-subentro-luce-gas", documents: [identity, address, "POD luce e PDR gas, se presenti, e letture alla consegna"],
      });
      tasks.push({ id: "tari", guide: "tari-trasloco", title: "Controlla la TARI nelle due abitazioni", source: "comune",
        detail: "Chiedi agli uffici tributi dei Comuni coinvolti chi deve dichiarare ingresso, variazione o cessazione e con quali termini. Verifica anche per un soggiorno breve.",
        documents: [address, "Superficie e dati catastali, eventuale codice utenza precedente"] });
      if (health === 0) tasks.push({ id: "medico", guide: "cambio-medico", title: "Verifica se puoi mantenere il medico", source: "salute",
        detail: "Contatta l’ASL di destinazione per la scelta del medico o del pediatra. Per un soggiorno temporaneo chiedi se puoi richiedere assistenza a termine.",
        documents: [identity, "Tessera sanitaria"] });
      return tasks;
    },
  },
  {
    slug: "percorso-nascita", title: "Nascita di un figlio", topic: "famiglia",
    summary: "Registrazione, pediatra, assegno unico e bonus.",
    match: /nascit|\bnat[oa]\b|neonat|avut[oa] (?:un |una )?(?:figli|bimb)|partorit/,
    questions: [
      ["Hai dichiarato la nascita in Italia?", "Devo ancora farlo", "Sì, la nascita è registrata"],
      ["Hai una domanda di Assegno unico attiva per altri figli?", "Sì", "No o non lo so"],
      ["Hai un ISEE aggiornato che include il bambino?", "Sì", "No o non lo so"],
      ["Vuoi valutare anche il nido?", "Sì", "Non adesso"],
    ],
    tasks: ([registered, benefit, updated, nursery]) => {
      const tasks: Task[] = [];
      if (!registered) tasks.push({ id: "nascita", guide: "dichiarazione-nascita", title: "Dichiara la nascita", source: "nascita",
        detail: "Per una nascita in Italia scegli una sola via. Entro 3 giorni presso la direzione sanitaria del centro di nascita oppure entro 10 giorni presso il Comune competente. Se il termine è passato contatta subito lo stato civile.",
        documents: [identity, "Attestazione di nascita rilasciata dalla struttura o da chi ha assistito al parto"] });
      tasks.push({ id: "pediatra", guide: "primo-pediatra", title: "Verifica il codice fiscale e scegli il pediatra", source: "salute",
        detail: "Dopo la registrazione verifica il codice fiscale del bambino. Chiedi all’ASL come iscriverlo al servizio sanitario e scegliere il pediatra.",
        documents: [identity, child] });
      if (updated) tasks.push(isee(false));
      tasks.push({ id: benefit ? "richiesta" : "aggiornamento", title: benefit ? "Verifica la domanda di Assegno unico" : "Aggiungi il figlio alla domanda attiva",
        detail: benefit ? "Controlla sul portale INPS se esiste già una domanda. Se manca, verifica i requisiti e presenta la richiesta anche senza attendere l’ISEE." : "Comunica la nascita nella domanda esistente e verifica i dati di pagamento. La nuova DSU da sola non aggiorna la domanda.",
        source: "assegno", guide: "assegno-unico", documents: [child, "Dati dell’altro genitore, se applicabili, e modalità di pagamento"] });
      tasks.push({ id: "bonus", title: "Controlla subito il Bonus nuovi nati", source: "bonus", guide: "bonus-nuovi-nati-2026",
        detail: "Verifica anno, requisiti e ISEE applicabile. Per il 2026 il termine ordinario è di 120 giorni dalla nascita. Per nascite precedenti all’apertura del servizio 2026 il termine era il 12 agosto 2026.",
        documents: [child, "Attestazione ISEE che include il bambino"] });
      if (!nursery) tasks.push({ id: "nido", title: "Valuta il bonus asilo nido", source: "nido", guide: "bonus-asilo-nido",
        detail: "Prima di pagare controlla le regole INPS per l’anno di frequenza e chi deve sostenere la spesa. Conserva le prove dei pagamenti.",
        documents: [child, "Dati del nido, fatture e quietanze delle rette"] });
      return tasks;
    },
  },
  {
    slug: "percorso-perdita-lavoro", title: "Perdita del lavoro", topic: "lavoro",
    summary: "Indennità di disoccupazione, SIISL e ISEE corrente.",
    match: /naspi|dis[ -]?coll|disoccup|licenzi|(?:perso|perdita|perdo) (?:il |del )?lavoro|contratto scaduto/,
    questions: [
      ["Quale rapporto è terminato?", "Lavoro dipendente", "Collaborazione coordinata e continuativa", "Altro o non lo so"],
      ["Come è terminato?", "Licenziamento o scadenza del contratto", "Dimissioni o accordo", "Non so come classificarlo"],
      ["Hai un ISEE ordinario valido?", "Sì", "No o non lo so"],
    ],
    tasks: ([kind, reason, hasIsee]) => {
      const tasks: Task[] = [];
      const collab = kind === 1;
      if (kind === 2 || reason !== 0) tasks.push({ id: "verifica-" + kind + "-" + reason, title: "Fai verificare la causa di cessazione",
        detail: "Contatta subito INPS o un patronato con il contratto. Dimissioni e accordi richiedono una verifica delle eccezioni, come la giusta causa. Per lavoro agricolo o autonomo chiedi quale tutela e quale termine si applicano.",
        source: collab ? "discoll" : "naspi", documents: [identity, work, "Eventuali prove del motivo della cessazione"] });
      if (kind !== 2) {
        tasks.push({ id: collab ? "discoll" : "naspi", guide: collab ? "dis-coll" : "naspi", title: collab ? "Verifica la DIS-COLL" : "Verifica la NASpI",
          detail: (collab ? "Verifica iscrizione esclusiva alla Gestione Separata, contributi e perdita involontaria del lavoro." : "Verifica categoria assicurata, contributi e disoccupazione involontaria.") +
            " Di norma hai 68 giorni dalla cessazione per la domanda. Controlla subito decorrenza, eccezioni e sospensioni con INPS prima di calcolare la scadenza.",
          source: collab ? "discoll" : "naspi", documents: [identity, work, "Estratto contributivo e dati per l’accredito"] });
        tasks.push({ id: "siisl", guide: "siisl-pad", title: "Se ricevi l’indennità, accedi al SIISL", source: "siisl",
          detail: "Entro 15 giorni dall’inizio della fruizione di NASpI o DIS-COLL accedi alla piattaforma, completa il curriculum e sottoscrivi il Patto di attivazione digitale. Segui le indicazioni del Centro per l’impiego.",
          documents: ["Comunicazione INPS con decorrenza e curriculum aggiornato"] });
      }
      if (hasIsee) tasks.push(isee(false));
      tasks.push(isee(true));
      return tasks;
    },
  },
];

export function matchingPlans(query: string) {
  const clean = query.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/\s+/g, " ");
  if (/\bnon ho perso (?:il )?lavoro\b/.test(clean)) return [];
  return plans.filter(p => p.match.test(clean));
}

export function planKey(plan: LifePlan): ChecklistKey {
  return { slug: plan.slug, mode: "guide", edition: plan.slug + "-v1" };
}

export function savedPlan(key: ChecklistKey) {
  return plans.find(p => p.slug === key.slug && key.mode === "guide" && planKey(p).edition === key.edition);
}

export function planRows(plan: LifePlan, answers: number[]) {
  const tasks = plan.tasks(answers);
  const documents = [...new Set(tasks.flatMap(t => t.documents))];
  return { tasks, documents, ids: [...tasks.map(t => t.id), ...documents] };
}

export function parsePlan(value: unknown, plan: LifePlan): ChecklistState | null {
  if (!value || typeof value !== "object" || Object.keys(value).length !== 4) return null;
  const { answers, items, choice, showAll } = value as ChecklistState;
  if (choice !== "pending" || showAll !== false || !Array.isArray(answers) || answers.length !== plan.questions.length ||
      !answers.every((n, i) => Number.isInteger(n) && n >= 0 && n < plan.questions[i].length - 1) ||
      !Array.isArray(items) || new Set(items).size !== items.length) return null;
  const { ids } = planRows(plan, answers);
  return items.every(id => ids.includes(id)) ? { answers, items, choice, showAll } : null;
}

export function planProgress(plan: LifePlan, state: ChecklistState): ChecklistProgress {
  const { tasks, documents, ids } = planRows(plan, state.answers);
  const checked = new Set(state.items as string[]);
  const pending = tasks.filter(task => !checked.has(task.id));
  const missing = documents.filter(doc => !checked.has(doc));
  const groups = [
    { label: "Attività da completare", titles: pending.map(t => t.title) },
    { label: "Da preparare", titles: missing },
  ].filter(g => g.titles.length);
  return { total: ids.length, ready: checked.size, groups, target: "#documenti",
    next: pending[0]?.title ?? missing[0] ?? "Hai completato il piano. Conserva le ricevute degli invii." };
}
