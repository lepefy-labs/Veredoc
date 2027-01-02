// Editorial review: keep source URLs and the review window together. No financial answers leave the page.
export const checked = "2027-01-01";
export const reviewBy = "2027-03-31";
const inps = "https://www.inps.it/it/it/dettaglio-scheda.it.schede-servizio-strumento.schede-servizi.";
const arera = "https://www.arera.it/consumatori/bonus-sociale/bonus-sociale-per-disagio-economico/";
const requirements = arera + "quali-sono-i-requisiti";
const limits =
  "https://www.arera.it/comunicati-stampa/dettaglio/bonus-sociali-arera-alza-a-9796-euro-la-soglia-isee-per-laccesso-alle-agevolazioni-per-acqua-luce-gas-e-rifiuti";
export const benefits = {
  newborn: {
    name: "Bonus nuovi nati",
    tag: "Nascita o adozione",
    reason: "È in programma o è avvenuto l’ingresso di un figlio in famiglia.",
    detail:
      "Contributo una tantum di 1.000 € per nascita, adozione o affidamento preadottivo dal 2025. Serve l’ISEE per prestazioni familiari e inclusione applicabile al minore, senza gli importi dell’Assegno unico, fino a 40.000 € inclusi.",
    steps: [
      "Verifica con INPS residenza, cittadinanza o titolo di soggiorno e quale genitore può fare domanda.",
      "Controlla subito la finestra per l’anno dell’evento. Il termine ordinario è 120 giorni dalla nascita o dall’ingresso in famiglia. Per il 2027 controlla l’apertura del servizio e le eventuali eccezioni.",
    ],
    source: inps + "bonus-nuovi-nati.html",
    guide: "percorso-nascita",
  },
  children: {
    name: "Assegno unico e universale",
    tag: "Figli a carico",
    reason: "Hai indicato figli a carico o una nascita.",
    detail:
      "Per i figli minorenni a carico, con decorrenza dal settimo mese di gravidanza per i nuovi nati. Dai 18 anni fino al compimento dei 21 servono condizioni aggiuntive. Per i figli a carico con disabilità non c’è limite di età.",
    steps: [
      "Controlla i requisiti del richiedente e, per i maggiorenni, reddito, studio, lavoro, disoccupazione registrata o servizio civile.",
      "Anche senza ISEE è previsto l’importo minimo se hai i requisiti. Controlla su INPS eventuali domande già attive e aggiorna le variazioni.",
    ],
    source:
      inps +
      "assegno-unico-e-universale-per-i-figli-a-carico-55984.assegno-unico-e-universale-per-i-figli-a-carico.html",
    guide: "assegno-unico",
  },
  nursery: {
    name: "Bonus asilo nido",
    tag: "Prima infanzia",
    reason: "Hai indicato la frequenza del nido.",
    detail:
      "Contributo per le rette di strutture abilitate per bambini sotto i tre anni. Per le domande dal 2026 la validità arriva ad agosto dell’anno del terzo compleanno. L’importo dipende anche dalla data di nascita e dall’ISEE specifico del minore.",
    steps: [
      "Verifica la struttura e il genitore che paga. Seleziona le mensilità per l’anno richiesto e conserva fatture o ricevute e prove di pagamento tracciabile.",
      "Per le rette del 2026 verifica il caricamento dei documenti entro il 30 aprile 2027. Per il supporto domiciliare consulta il percorso dedicato nella scheda INPS.",
    ],
    source:
      inps +
      "bonus-asilo-nido-e-forme-di-supporto-presso-la-propria-abitazione-51105.bonus-asilo-nido-e-forme-di-supporto-presso-la-propria-abitazione.html",
    guide: "bonus-asilo-nido",
  },
  electricity: {
    name: "Bonus sociale elettrico",
    tag: "Luce",
    reason: "Vuoi controllare la spesa per la luce.",
    detail:
      "Sconto per disagio economico. La fornitura deve essere domestica e intestata a un componente del nucleo ISEE. Può essere attiva o temporaneamente sospesa per morosità.",
    steps: [
      "Controlla l’intestatario in bolletta. Un contratto intestato al proprietario fuori dal nucleo non soddisfa questo requisito.",
      "Presenta la DSU annuale e verifica lo sconto in bolletta dopo i controlli automatici.",
    ],
    source: requirements,
    guide: "bonus-sociale-luce-gas-acqua",
  },
  heating: {
    name: "Bonus sociale gas",
    tag: "Gas naturale",
    reason: "Vuoi verificare i costi del gas.",
    detail:
      "Per il gas naturale domestico diretto verifica intestatario nel nucleo ISEE, uso per cucina, acqua calda o riscaldamento e contatore fino a G6. La fornitura deve essere attiva o sospesa per morosità.",
    steps: [
      "Presenta la DSU annuale per avviare i controlli automatici.",
      "Se usi una fornitura condominiale attiva, verifica le istruzioni ARERA e recupera il codice PDR dall’amministratore se richiesto.",
    ],
    source: requirements,
    guide: "bonus-sociale-luce-gas-acqua",
  },
  water: {
    name: "Bonus sociale idrico",
    tag: "Acqua",
    reason: "Vuoi controllare le agevolazioni per l’acqua.",
    detail:
      "Per il contratto diretto serve un’utenza domestica residente intestata al nucleo ISEE, attiva o temporaneamente sospesa per morosità.",
    steps: [
      "Presenta la DSU annuale e controlla con il gestore idrico il riconoscimento automatico.",
      "Per acqua condominiale attiva verifica anche la presenza di una fornitura elettrica domestica attiva intestata al nucleo.",
    ],
    source: requirements,
    guide: "bonus-sociale-luce-gas-acqua",
  },
  waste: {
    name: "Bonus sociale rifiuti",
    tag: "TARI",
    reason: "Vuoi controllare la tassa sui rifiuti.",
    detail:
      "Riduzione automatica del 25% della TARI o tariffa corrispettiva dovuta per l’anno della DSU. Si applica l’anno successivo. Per lo sconto del 2027 verifica l’ISEE del 2026.",
    steps: [
      "Verifica che l’utenza domestica sia intestata a un componente del nucleo ISEE.",
      "Confronta l’avviso con la DSU dell’anno precedente. Se lo sconto manca, chiedi al gestore che emette l’avviso.",
    ],
    source: arera + "bonus-sociale-rifiuti-2-1",
    guide: "preparazione-dsu-isee",
  },
} as const;
export type Benefit = keyof typeof benefits;
export const ids = Object.keys(benefits) as Benefit[];
export function isBenefit(key: unknown): key is Benefit {
  return typeof key === "string" && Object.hasOwn(benefits, key);
}
export function isUtility(id: Benefit) {
  return ["heating", "electricity", "water", "waste"].includes(id);
}
export function sources(id: Benefit) {
  const social = isUtility(id);
  const links = [{ label: social ? "Requisiti ARERA" : "Scheda INPS", url: benefits[id].source }];
  if (social) links.push({ label: "Soglie ARERA", url: limits });
  if (id === "nursery")
    links.push({
      label: "Termini INPS",
      url: "https://www.inps.it/it/it/inps-comunica/notizie/dettaglio-news-page.news.2026.03.bonus-asilo-nido-2026-attivo-il-servizio-per-la-domanda.html",
    });
  return links;
}
export function suggestedBenefits(answers: readonly string[]) {
  return ids.filter(
    (id) =>
      answers.includes(id) ||
      (answers.includes("birth") && (id === "newborn" || id === "children")) ||
      (id === "electricity" && answers.includes("light")) ||
      (id === "heating" && answers.includes("gas")),
  );
}
export type Band = "" | "low" | "middle" | "high";
export type Filters = {
  utilities: Band;
  previous: Band;
  large: "" | "yes" | "no";
  previousLarge: "" | "yes" | "no";
  minor: "" | "within" | "over";
  age: "" | "minor" | "adult" | "older";
  nido: "" | "young" | "third" | "older";
};
export const blank: Filters = {
  utilities: "",
  previous: "",
  large: "",
  previousLarge: "",
  minor: "",
  age: "",
  nido: "",
};
export type Validity = Partial<Record<Benefit,{reviewedOn:string;deadline:string}>>;
export function assess(id: Benefit, f: Filters, today: string, validity:Validity={}) {
  const result = (kind: "review" | "possible" | "outside" | "stale", text: string) => ({ kind, text });
  if (today > (validity[id]?.deadline ?? reviewBy))
    return result(
      "stale",
      "È prevista una nuova verifica delle regole. Consulta la fonte ufficiale prima di procedere.",
    );
  if (isUtility(id)) {
    const waste = id === "waste";
    const band = waste ? f.previous : f.utilities;
    const large = waste ? f.previousLarge : f.large;
    const year = waste ? "2026" : "2027";
    if (!band)
      return result(
        "review",
        "Controlla l’ISEE " + year + ". La soglia è 9.796 €, oppure 20.000 € con almeno quattro figli a carico.",
      );
    if (band === "middle" && !large)
      return result(
        "review",
        "In questa fascia verifica se nel nucleo ISEE " + year + " ci sono almeno quattro figli a carico.",
      );
    if (band === "high" || (band === "middle" && large === "no"))
      return result(
        "outside",
        "La fascia indicata supera la soglia economica per questa misura. Ricontrolla anno e composizione del nucleo.",
      );
    return result(
      "possible",
      "La fascia ISEE " +
        year +
        " rientra nella soglia indicata da ARERA. Restano da verificare i requisiti dell’utenza.",
    );
  }
  if (id === "newborn") {
    if (!f.minor) return result("review", "Verifica l’ISEE specifico per il minore e la data dell’evento.");
    return f.minor === "within"
      ? result(
          "possible",
          "La fascia indicata rispetta il limite economico. Verifica evento, termini e requisiti del genitore.",
        )
      : result(
          "outside",
          "La fascia supera il limite. Verifica di aver usato l’indicatore specifico al netto dell’Assegno unico.",
        );
  }
  if (id === "children") {
    if (f.age === "older")
      return result("review", "Dai 21 anni verifica l’eccezione per i figli a carico con disabilità.");
    if (f.age === "adult")
      return result("review", "Tra 18 e 20 anni verifica anche reddito e attività del figlio.");
    if (f.age === "minor")
      return result("possible", "La fascia d’età è compatibile. Controlla i requisiti del richiedente.");
    return result("review", "Controlla la fascia d’età del figlio. Puoi procedere anche senza ISEE.");
  }
  if (f.nido === "older")
    return result(
      "outside",
      "L’età indicata supera il periodo ordinario. Per eventuali rette precedenti verifica le scadenze INPS.",
    );
  if (f.nido === "third")
    return result(
      "review",
      "Verifica quali mensilità fino ad agosto rientrano nella domanda e quando è stata presentata.",
    );
  return f.nido === "young"
    ? result("possible", "L’età è compatibile. Verifica struttura, rette e pagamenti.")
    : result("review", "Verifica età e anno delle rette prima di iniziare.");
}
