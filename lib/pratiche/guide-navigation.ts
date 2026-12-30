import { normalize, spendingIntent } from "./search-intent.ts";
import { permitSources } from "./permit-sources.ts";
import { familyTopicPath } from "./family-navigation.ts";

export const immigrationTopicPath = "/guide/temi/permessi-e-cittadinanza";

export const guideTopics = [
  { id: "immigrazione", title: "Permessi e cittadinanza", description: "Rilascio, rinnovo, ricongiungimento e stato della pratica.", href: immigrationTopicPath },
  { id: "casa", title: "Casa e residenza", description: "Residenza, certificati, TARI e scelta del medico.", href: "/guide#casa" },
  { id: "utenze", title: "Bollette e utenze", description: "Leggi la bolletta, cambia intestatario o controlla il bonus sociale.", href: "/guide#utenze" },
  { id: "lavoro", title: "Lavoro e reddito", description: "Disoccupazione, SIISL e lettura della busta paga.", href: "/guide#lavoro" },
  { id: "famiglia", title: "ISEE, famiglia e bonus", description: "DSU, ISEE corrente e contributi per le famiglie.", href: familyTopicPath },
] as const;

type TopicId = (typeof guideTopics)[number]["id"];

export const guideNavigation: Readonly<Record<string, { topic: TopicId; audience: string; keywords: string }>> = {
  "tari-trasloco": { topic: "casa", audience: "Chi entra o lascia un’abitazione, anche nello stesso Comune.", keywords: "tari tassa rifiuti trasloco affitto disdetta chiusura occupazione cessazione cambio casa" },
  "cambio-medico": { topic: "casa", audience: "Chi cambia zona sanitaria o vive temporaneamente fuori sede.", keywords: "cambiare medico base famiglia domicilio sanitario scelta revoca asl trasloco" },
  "dichiarazione-nascita": { topic: "famiglia", audience: "Chi deve registrare una nascita avvenuta in Italia.", keywords: "nascita neonato figlio registrare denuncia riconoscimento comune ospedale" },
  "primo-pediatra": { topic: "famiglia", audience: "Chi deve iscrivere il neonato al servizio sanitario.", keywords: "neonato pediatra scelta asl codice fiscale tessera sanitaria iscrizione bambino" },
  naspi: { topic: "lavoro", audience: "Chi ha perso un lavoro dipendente e vuole verificare la tutela applicabile.", keywords: "naspi disoccupazione licenziamento scadenza dimissioni requisiti contributi indennità domanda" },
  "dis-coll": { topic: "lavoro", audience: "Collaboratori, assegnisti e dottorandi con borsa.", keywords: "discoll dis coll cococo collaborazione gestione separata disoccupazione contratto contributi" },
  "siisl-pad": { topic: "lavoro", audience: "Chi riceve NASpI o DIS-COLL e deve attivarsi sulla piattaforma.", keywords: "siisl pad patto digitale did cv curriculum centro impiego accesso" },
  "permesso-soggiorno-lavoro": { topic: "immigrazione", audience: "Lavoratori extra UE dipendenti o autonomi con ingresso autorizzato o titolo da rinnovare.", keywords: "primo rilascio rinnovo permesso lavoro dipendente subordinato autonomo partita iva documenti kit busta paga codice 15 16" },
  "permesso-soggiorno-studio": { topic: "immigrazione", audience: "Studenti extra UE con visto nazionale o permesso per studio.", keywords: "università universita studenti studente studio rinnovo documenti esami visto assicurazione kit codice 24" },
  "permesso-ue-lungo-periodo": { topic: "immigrazione", audience: "Chi chiede per la prima volta il permesso UE di lungo periodo.", keywords: "carta soggiorno soggiornanti lungo periodo illimitato permanente documenti reddito test italiano a2 codice 09" },
  "coesione-familiare": { topic: "immigrazione", audience: "Familiari extra UE già in Italia con referente extra UE.", keywords: "coesione famiglia familiare coniuge moglie marito figlio genitore già italia documenti" },
  "conversione-permesso-soggiorno": { topic: "immigrazione", audience: "Chi passa da studio a lavoro o da stagionale a non stagionale.", keywords: "convertire cambio motivo conversione titolo studio lavoro subordinato autonomo stagionale ali va v2 vb z z2" },
  "permesso-soggiorno-motivi-familiari": { topic: "immigrazione", audience: "Chi è entrato con un visto per ricongiungimento o deve rinnovare il permesso per motivi familiari, codice 13.", keywords: "famiglia familiari kit posta rinnovo rilascio documenti carta soggiorno convivenza" },
  "ricongiungimento-familiare": { topic: "immigrazione", audience: "Chi soggiorna regolarmente in Italia con un titolo idoneo e vuole farsi raggiungere da un familiare che vive all’estero.", keywords: "famiglia familiari nulla osta visto ingresso sportello unico" },
  "controllare-permesso-di-soggiorno": { topic: "immigrazione", audience: "Chi ha già presentato una domanda di rilascio o rinnovo del permesso di soggiorno elettronico.", keywords: "permesso pronto stato pratica ricevuta ritiro controllare verificare assicurata questura" },
  "cittadinanza-italiana-per-residenza": { topic: "immigrazione", audience: "Chi risiede in Italia e vuole chiedere la cittadinanza per residenza ai sensi dell’articolo 9 della legge 91/1992.", keywords: "cittadinanza residenza naturalizzazione documenti requisiti domanda b1 reddito" },
  "cambio-residenza": { topic: "casa", audience: "Chi si trasferisce e vuole aggiornare la residenza anagrafica.", keywords: "trasloco cambio indirizzo anagrafe comune" },
  "certificati-anagrafici": { topic: "casa", audience: "Chi deve scaricare un certificato anagrafico, per esempio di residenza o stato di famiglia.", keywords: "anagrafe stato famiglia certificato residenza anpr" },
  "preparazione-dsu-isee": { topic: "famiglia", audience: "Chi deve presentare la DSU per ottenere l’ISEE.", keywords: "documenti isee caf attestazione redditi" },
  "assegno-unico": { topic: "famiglia", audience: "Chi vuole chiedere o aggiornare l’Assegno unico per i figli.", keywords: "figli inps prestazioni genitori" },
  "bonus-asilo-nido": { topic: "famiglia", audience: "Chi sostiene le spese per l’asilo nido e vuole chiedere il contributo INPS.", keywords: "rette fatture rimborso bambino" },
  "bonus-sociale-luce-gas-acqua": { topic: "utenze", audience: "Chi vuole capire come ricevere lo sconto legato all’ISEE o perché non compare.", keywords: "sconto bollette energia isee" },
  "come-leggere-bolletta-luce-gas": { topic: "utenze", audience: "Chi vuole controllare consumi, costi e condizioni della propria bolletta.", keywords: "prezzo kwh consumi scontrino costo energia" },
  "voltura-o-subentro-luce-gas": { topic: "utenze", audience: "Chi trasloca e deve cambiare intestatario o riattivare luce e gas.", keywords: "cambio intestatario bolletta trasloco riattivare contatore pod pdr" },
  "isee-corrente": { topic: "famiglia", audience: "Chi ha già un ISEE ordinario e ha avuto una variazione di lavoro, reddito o patrimonio.", keywords: "aggiornare rifare isee perdita lavoro reddito patrimonio" },
  "bonus-nuovi-nati-2026": { topic: "famiglia", audience: "Chi vuole chiedere il bonus per una nascita, un’adozione o un affido preadottivo nel 2026.", keywords: "neonati 1000 euro nascita genitori inps" },
};

export const immigrationSections = [
  { id: "rilascio", title: "Devo chiedere o rinnovare un permesso" },
  { id: "cambio", title: "Voglio cambiare titolo o fare la coesione" },
  { id: "famiglia", title: "Voglio far venire un familiare in Italia" },
  { id: "stato", title: "Ho già fatto domanda per il permesso" },
  { id: "cittadinanza", title: "Voglio chiedere la cittadinanza italiana" },
] as const;

type ImmigrationResource = {
  section: (typeof immigrationSections)[number]["id"];
  title: string;
  description: string;
  authority: string;
  href: string;
  keywords: string;
  guideSlug?: string;
};

const immigrationResources: readonly ImmigrationResource[] = [
  {
    section: "rilascio",
    title: "Permesso di soggiorno per famiglia",
    guideSlug: "permesso-soggiorno-motivi-familiari",
    description: "Documenti indicati dal Portale Immigrazione per il permesso per motivi familiari.",
    authority: "Portale Immigrazione",
    href: "https://www.portaleimmigrazione.it/ITA/soggFamiglia.html",
    keywords: "rinnovo primo rilascio familiari carta soggiorno",
  },
  {
    section: "rilascio",
    title: "Permesso di soggiorno per lavoro",
    guideSlug: "permesso-soggiorno-lavoro",
    description: "Istruzioni per il permesso per lavoro subordinato.",
    authority: "Portale Immigrazione",
    href: "https://www.portaleimmigrazione.it/ITA/lavoroSubordinato.html",
    keywords: "rinnovo primo rilascio documenti lavoro dipendente contratto carta soggiorno",
  },
  {
    section: "rilascio",
    title: "Permesso di soggiorno per studio",
    guideSlug: "permesso-soggiorno-studio",
    description: "Documenti e istruzioni per primo rilascio e rinnovo del permesso per studio.",
    authority: "Portale Immigrazione",
    href: "https://www.portaleimmigrazione.it/ITA/soggMotiviStudio39.html",
    keywords: "rinnovo primo rilascio documenti studenti università carta soggiorno",
  },
  {
    section: "rilascio",
    title: "Permesso UE di lungo periodo",
    guideSlug: "permesso-ue-lungo-periodo",
    description: "Prima domanda per l’ex carta di soggiorno.",
    authority: permitSources.lungo[0], href: permitSources.lungo[1],
    keywords: "carta soggiorno lungo periodo soggiornanti cinque anni test A2",
  },
  {
    section: "cambio", title: "Coesione familiare",
    guideSlug: "coesione-familiare",
    description: "Verifica con la Questura il caso di un familiare già in Italia.",
    authority: permitSources.coesione[0], href: permitSources.coesione[1],
    keywords: "coesione famiglia coniuge figli in Italia",
  },
  {
    section: "cambio", title: "Conversione del permesso di soggiorno",
    guideSlug: "conversione-permesso-soggiorno",
    description: "Controlla il titolo di partenza e i modelli da usare.",
    authority: permitSources.conversioni[0], href: permitSources.conversioni[1],
    keywords: "convertire studio lavoro stagionale autonomo subordinato",
  },
  {
    section: "rilascio",
    title: "Kit postale o Questura",
    description: "Controlla quali richieste si possono presentare a uno Sportello Amico e quali si presentano in Questura.",
    authority: "Portale Immigrazione",
    href: "https://www.portaleimmigrazione.it/ITA/nuovaProcedura.html",
    keywords: "kit invio rinnovo primo rilascio permesso soggiorno poste sportello amico",
  },
  {
    section: "famiglia",
    title: "Ricongiungimento familiare",
    guideSlug: "ricongiungimento-familiare",
    description: "Consulta il percorso dello Sportello unico per chi vuole far venire un familiare in Italia.",
    authority: "Ministero dell’Interno",
    href: "https://www.interno.gov.it/it/temi/immigrazione-e-asilo/modalita-dingresso/sportello-unico-limmigrazione",
    keywords: "famiglia permesso nulla osta visto ingresso",
  },
  {
    section: "stato",
    title: "Controlla se il permesso di soggiorno è pronto",
    guideSlug: "controllare-permesso-di-soggiorno",
    description: "Apri il servizio della Polizia di Stato e tieni a portata il numero della pratica o dell’assicurata.",
    authority: "Polizia di Stato",
    href: "https://questure.poliziadistato.it/stranieri/",
    keywords: "stato pratica ricevuta ritiro controllare verificare permesso pronto assicurata",
  },
  {
    section: "cittadinanza",
    title: "Cittadinanza italiana per residenza",
    guideSlug: "cittadinanza-italiana-per-residenza",
    description: "Apri le istruzioni del Ministero per inviare o consultare una domanda di cittadinanza.",
    authority: "Ministero dell’Interno",
    href: "https://www.interno.gov.it/it/temi/cittadinanza-e-altri-diritti-civili/cittadinanza/cittadinanza-invia-tua-domanda",
    keywords: "documenti requisiti cittadinanza residenza naturalizzazione",
  },
  {
    section: "cittadinanza",
    title: "Cittadinanza italiana per matrimonio",
    description: "Apri le istruzioni del Ministero per la domanda di cittadinanza per matrimonio.",
    authority: "Ministero dell’Interno",
    href: "https://www.interno.gov.it/it/temi/cittadinanza-e-altri-diritti-civili/cittadinanza/cittadinanza-invia-tua-domanda",
    keywords: "documenti requisiti coniuge nozze cittadinanza matrimoniale",
  },
];

type GuideSummary = { slug: string; title: string; description: string; versionId?: string; navigation?: { keywords: string } };

export function supportsCaf(guide: GuideSummary) {
  return guide.slug === "preparazione-dsu-isee" && guide.versionId === "pv_isee_1";
}

export function immigrationDirectory(guides: readonly GuideSummary[]) {
  return immigrationResources.map((entry) => {
    const guide = entry.guideSlug ? guides.find(({ slug }) => slug === entry.guideSlug) : undefined;
    return guide
      ? { ...entry, title: guide.title, description: guide.description, href: `/guide/${guide.slug}`, authority: undefined }
      : entry;
  });
}

type DirectoryEntry = {
  href: string;
  title: string;
  description: string;
  keywords: string;
  authority?: string;
  choice?: boolean;
};

const stopWords = new Set([
  "a", "ad", "al", "alla", "chiedere", "come", "con", "da", "de", "del", "della", "devo", "di", "e", "fare",
  "gli", "ho", "i", "il", "in", "l", "la", "le", "lo", "mi", "mia", "mio", "o", "per",
  "ottenere", "quale", "quali", "richiedere", "se", "sto", "un", "una", "voglio", "vorrei",
]);

const aliases: Readonly<Record<string, string>> = {
  bollette: "bolletta",
  cambiare: "cambio",
  cedolini: "cedolino",
  documenti: "documento",
  paghe: "paga",
  permessi: "permesso",
  rinnovare: "rinnovo",
  rinnovi: "rinnovo",
  scaduto: "rinnovo",
  scaduta: "rinnovo",
  stipendi: "stipendio",
};

const documentAnalysis: DirectoryEntry = {
  href: "/analisi?tipo=busta-paga",
  title: "Analizza una busta paga",
  description: "Esplora un esempio di cedolino con netto e trattenute. Accedi solo se vuoi caricare il tuo.",
  keywords: "stipendio cedolino",
};

const billAnalysis: DirectoryEntry = {
  href: "/analisi?tipo=bolletta",
  title: "Analizza la tua bolletta",
  description: "Esplora un esempio di costi e consumi. Accedi solo se vuoi caricare il tuo documento.",
  keywords: "luce gas energia",
};

function terms(value: string) {
  return [...new Set(normalize(value).split(" ").filter((word) => word && !stopWords.has(word)).map((word) => Object.hasOwn(aliases, word) ? aliases[word] : word))];
}

function isWithinOneEdit(word: string, term: string) {
  if (word.length < 5 || term.length < 4 || Math.abs(word.length - term.length) > 1) return false;
  if (word.length === term.length) {
    const mismatches = [...word].flatMap((letter, index) => letter === term[index] ? [] : [index]);
    if (mismatches.length === 1) return true;
    if (mismatches.length !== 2) return false;
    const [first, second] = mismatches;
    return second === first + 1 && word[first] === term[second] && word[second] === term[first];
  }
  const [shorter, longer] = word.length < term.length ? [word, term] : [term, word];
  const index = [...shorter].findIndex((letter, position) => letter !== longer[position]);
  return index < 0 || shorter.slice(index) === longer.slice(index + 1);
}

function queryTerms(query: string) {
  const normalized = normalize(query);
  const words = new Set(terms(normalized));
  if (/\b(?:busta paga|cedolino|stipendio)\b/.test(normalized) && /\b(?:capisco|capire|leggere|voce|spiega)\b/.test(normalized)) return ["busta", "paga"];
  if (words.has("permesso") && words.has("rinnovo") && !words.has("non")) {
    words.delete("soggiorno");
  }
  return [...words];
}

function matchDirectory(guides: readonly GuideSummary[], query: string) {
  const entries: DirectoryEntry[] = [
    ...guides.map(({ slug, title, description, navigation }) => ({
      title, description, href: `/guide/${slug}`, keywords: navigation?.keywords ?? guideNavigation[slug]?.keywords ?? "",
    })),
    ...immigrationDirectory(guides).filter((entry) => entry.authority),
    documentAnalysis,
    billAnalysis,
  ];

  const words = queryTerms(query);
  if (!words.length) return [];

  return entries.map((entry) => {
    const title = new Set(terms(entry.title));
    const indexed = new Set([...title, ...terms(`${entry.description} ${entry.keywords}`)]);
    let score = 0;
    let corrections = 0;
    for (const word of words) {
      if (title.has(word)) score += 4;
      else if (indexed.has(word)) score += 2;
      else if (corrections === 0 && [...indexed].some((term) => isWithinOneEdit(word, term))) {
        score++;
        corrections++;
      } else return { entry, score: 0 };
    }
    return { entry, score };
  }).filter(({ score }) => score > 0).sort((a, b) => b.score - a.score).map(({ entry }) => entry);
}

export const cafPath = "/guide/preparazione-dsu-isee?modalita=caf";

type SearchResponse = {
  results: DirectoryEntry[];
  prompt?: string;
  hint?: string;
  permitStatus?: DirectoryEntry;
};

function available(guides: readonly GuideSummary[], ...slugs: string[]): DirectoryEntry[] {
  return slugs.flatMap((slug) => {
    const guide = guides.find((item) => item.slug === slug);
    return guide ? [{ title: guide.title, description: guide.description, href: "/guide/" + slug, keywords: "" }] : [];
  });
}

export function guideSearch(guides: readonly GuideSummary[], query: string): SearchResponse {
  const phrase = normalize(query);
  const exact = guides.filter(g=>g.versionId?.startsWith("cms_") && normalize(g.title)===phrase);
  if(phrase && exact.length)return {results:available(exact,...exact.map(g=>g.slug))};
  const intent = spendingIntent(phrase);
  const bonus = "bonus-sociale-luce-gas-acqua";
  const bill = "come-leggere-bolletta-luce-gas";
  if (intent === "difficulty") {
    return {
      prompt: "Hai difficoltà a pagare la bolletta?",
      hint: "Controlla la scadenza e gli eventuali avvisi ricevuti. Contatta il fornitore ai recapiti in bolletta e chiedi quali soluzioni di pagamento sono disponibili per il tuo caso.",
      results: [...available(guides, bonus, bill), {
        href: "https://www.sportelloperilconsumatore.it/", authority: "Sportello per il consumatore Energia e Ambiente",
        title: "Chiedi informazioni sulla fornitura", description: "Trova i contatti dello Sportello per chiarire un problema di luce o gas.", keywords: "",
      }],
    };
  }
  const negative = /\b(non|senza|mai)\b/.test(phrase);
  const jobLoss = /\b(non ho piu (un |il )?lavoro|sono senza lavoro)\b/.test(phrase) ||
    (!negative && /\b(perso|perdita|cessazione)\b.*\blavoro\b/.test(phrase));
  const isee = /\b(isee|dsu)\b/.test(phrase);
  const hasCaf = /\bcaf\b/.test(phrase);

  const change = /\b(convertire|conversione|converto|trasformare)\b/.test(phrase);
  if (!negative || /\bnon stagionale\b/.test(phrase)) {
    const slug = change && /\b(permesso|soggiorno|studio|stagionale)\b/.test(phrase) ? "conversione-permesso-soggiorno"
      : /\bcoesione\b/.test(phrase) ? "coesione-familiare"
      : /\b(carta di soggiorno|lungo periodo|soggiornanti di lungo|permesso illimitato)\b/.test(phrase) && !/\b(cittadino|italiano|coniuge|familiare ue)\b/.test(phrase) ? "permesso-ue-lungo-periodo"
      : undefined;
    if (slug) {
      const results = immigrationDirectory(guides).filter(item => item.guideSlug === slug);
      return { results };
    }
  }
  if (!negative || /\bnon (riesco|trovo|so)\b/.test(phrase)) {
    const specific = [
      [/\b(siisl|pad|patto di attivazione)\b/, "siisl-pad"],
      [/\bdis ?coll\b/, "dis-coll"],
      [/\bnaspi\b/, "naspi"],
      [/\b(tari|tassa (sui )?rifiuti)\b/, "tari-trasloco"],
      [/\bpediatra\b|codice fiscale.*(figli|neonat|bimb)/, "primo-pediatra"],
      [/\bmedico (di (base|famiglia)|curante)\b|cambi\w* (il )?medico\b/, "cambio-medico"],
      [/\b(dichiar\w*|registr\w*|denuncia) (la |di )?nascita\b/, "dichiarazione-nascita"],
    ] as const;
    const slugs = specific.filter(([pattern]) => pattern.test(phrase)).map(([, slug]) => slug);
    const results = available(guides, ...slugs);
    if (results.length) return { results };
  }
  if (jobLoss || (!negative && /\b(disoccupazione|licenziament[oi]|licenziat[oa])\b/.test(phrase))) {
    const benefits = available(guides, "naspi", "dis-coll");
    if (!isee && benefits.length) return { prompt: "Che tipo di rapporto è terminato?", results: [...benefits, ...available(guides, "isee-corrente")] };
    return {
      prompt: isee ? "Vuoi aggiornare l’ISEE?" : "Cerchi informazioni sull’ISEE dopo un cambio di lavoro?",
      hint: "Questa guida riguarda solo l’ISEE corrente. Per altri servizi cerca il nome della prestazione.",
      results: available(guides, "isee-corrente"),
    };
  }
  if (negative && !/\bnon (capisco|so leggere|so (cosa|che cosa|quali documenti) portare)\b/.test(phrase)) return { results: [] };

  if (/\bpermess[oi]\b/.test(phrase) && /\b(scadut[oa]|scadenza|scade|rinnov[oa]|rinnovare)\b/.test(phrase)
      && !/\b(parcheggio|edilizio|guida|lavorativo|ferie)\b/.test(phrase)) {
    const resources = immigrationDirectory(guides);
    const permitStatus = resources.find((item) => item.section === "stato");
    const specific = /\b(famiglia|familiari|studio|lavoro)\b/.exec(phrase)?.[1];
    const topic = specific === "familiari" ? "famiglia" : specific;
    const options = resources.filter((item) => item.section === "rilascio" &&
      (!topic || normalize(item.title + " " + item.keywords).includes(topic)));
    return {
      prompt: "Hai già presentato la domanda per il permesso di soggiorno?",
      hint: /\bscad/.test(phrase) ? "Per la scadenza verifica il tuo caso con la Questura. La guida non conferma termini o requisiti." : undefined,
      permitStatus,
      results: options,
    };
  }

  const cafVisit = hasCaf && (phrase === "caf" || /\b(appuntamento|portare|documenti)\b/.test(phrase));
  const prepareIsee = isee && (hasCaf || /^(isee|dsu)( 20[0-9]{2})?$/.test(phrase) ||
    /\b(appuntamento|portare|preparare|preparo|documenti|fare|richiedere|giacenza|saldo|serve|servono)\b/.test(phrase));
  const otherService = /\b(corrente|universit\w*|730|bonus|assegno|nido|disabil\w*|socio|minorenni|patente|pensione|naspi|invalidita|imu|redditi)\b/.test(phrase);
  if ((cafVisit || prepareIsee) && !otherService) {
    const [guide] = available(guides, "preparazione-dsu-isee");
    if (guide && guides.some(supportsCaf)) {
      const appointment = { ...guide, title: "Prepara l’appuntamento ISEE al CAF", href: cafPath,
        description: "Segna cosa hai, raccogli le domande per la sede e stampa il promemoria. Senza account." };
      return { prompt: "Come vuoi preparare l’ISEE?", results: hasCaf || phrase.includes("appuntamento") ? [appointment, guide] : [guide, appointment] };
    }
  }

  if (/\b(ho cambiato casa|cambio casa|trasloc[oa]|ho traslocato|mi sono trasferit[oa]|nuova casa)\b/.test(phrase)) {
    const utilities = /\b(utenze|gas|luce|bollett[ae]|voltura|subentro)\b/.test(phrase);
    const address = /\bresidenza\b/.test(phrase);
    const slugs = ["cambio-residenza", "voltura-o-subentro-luce-gas", "tari-trasloco", "cambio-medico"];
    return { prompt: "Che cosa devi aggiornare?", results: available(guides, ...(utilities === address ? slugs : [slugs[utilities ? 1 : 0]])) };
  }

  if (intent === "saving" || intent === "utilities") {
    const saving = intent === "saving";
    const choices = [
      { title: "Capire quanto spendo per luce e gas", description: "Controlla consumi, prezzo e ricalcoli con una bolletta di esempio.", href: billAnalysis.href, keywords: "" },
      { title: "Confrontare le tariffe", description: "Verifica le condizioni dell’offerta prima di cambiare fornitore.", href: "/guide?q=cambio+fornitore", keywords: "", choice: true },
    ];
    return {
      prompt: saving ? "Su cosa vuoi risparmiare?" : "Cosa vuoi fare con le utenze?",
      hint: saving ? "Parti dalle spese di casa o verifica le agevolazioni disponibili." : "Cambiare intestatario e scegliere un altro fornitore sono operazioni diverse.",
      results: [...choices, ...available(guides, ...(!saving ? ["voltura-o-subentro-luce-gas"] : []), bonus)],
    };
  }
  if (intent === "switch") return {
    prompt: "Vuoi cambiare fornitore di luce o gas?",
    hint: "Recupera i consumi annui e le condizioni attuali dalla bolletta. Confronta la spesa annua stimata per gli stessi consumi, comprese le quote fisse.",
    results: [{
      href: "https://www.ilportaleofferte.it/portaleOfferte/", authority: "Portale Offerte",
      title: "Confronta le offerte di luce e gas", description: "Consulta il comparatore pubblico. Il confronto non avvia un cambio di fornitore.", keywords: "",
    }, ...available(guides, bill)],
  };
  if (intent === "payslip") return {
    prompt: "Quale voce dello stipendio vuoi verificare?",
    hint: "Confronta il netto e le trattenute. Se una voce non torna, prepara una domanda per l’ufficio paghe.",
    results: [documentAnalysis],
  };
  if (intent === "expense") return {
    prompt: "Dove puoi intervenire sulla bolletta?",
    hint: "Prima di valutare un’altra tariffa, confronta i giorni fatturati, i consumi e gli eventuali ricalcoli.",
    results: [billAnalysis, ...available(guides, bill, bonus)],
  };

  const results = matchDirectory(guides, query);
  if (results.length) return { results };
  if (/\b(nat[oa] (mi[oa] |un |una )?(figli[oa]|bimb[oa]|bambin[oa])|ho avuto (un|una) (figli[oa]|bimb[oa]|bambin[oa])|nuov[oa] nat[oa])\b/.test(phrase)) {
    return { prompt: "Quale aiuto per la famiglia vuoi conoscere?", hint: "Controlla nella guida le date e i requisiti per il tuo caso.",
      results: available(guides, "dichiarazione-nascita", "primo-pediatra", "assegno-unico", "bonus-nuovi-nati-2026", "preparazione-dsu-isee") };
  }
  if (/\b(stipendio|cedolino|busta paga)\b/.test(phrase) && /\b(bass[oa]|meno|calat[oa]|ridott[oa]|diminuit[oa]|trattenut[ae]|nett[oa])\b/.test(phrase)) {
    return { prompt: "Vuoi controllare le voci del cedolino?", results: [documentAnalysis] };
  }
  return { results: [] };
}

export function searchGuideDirectory(guides: readonly GuideSummary[], query: string) {
  return guideSearch(guides, query).results;
}
