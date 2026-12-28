import type { PracticalGuide } from "./guide-content.ts";
import type { GuidePath, GuideOutcome } from "./guide-paths.ts";
import type { GuideCheck } from "./guide-checks.ts";
import { permitEntries } from "./permit-entries.ts";
import { practiceSources } from "./event-sources.ts";

type Pair = [title: string, detail: string, sourceKey?: keyof typeof practiceSources];
type Note = [key: keyof typeof practiceSources, ...Pair];
type Scenario = [choice: string, check: 0 | 1, situation: string, action: string, mistake: string, preparation: string, wrongAnswer: string];
export type Entry = {
  supportingList?: PracticalGuide["supportingList"];
  slug: string; title: string; description: string; category: string; audience: string;
  notes: [Note, Note]; destination: string; alternative: string;
  documents: [...Pair, variant?: 0 | 1 | 2][]; steps: Pair[];
  questions: [question: string, branch: string, followUp: string];
  scenarios: [Scenario, Scenario, Scenario];
};

export const reviewedOn = "2026-12-27";
export const permitsReviewedOn = "2026-12-28";

function build(entry: Entry, reviewDate = reviewedOn) {
  const { slug, title, description, category, audience, destination, alternative, questions, scenarios } = entry;
  function note([key, title, detail]: Note): GuideCheck {
    const [authority, href] = practiceSources[key];
    return { label: authority + " · " + title, href, title, detail };
  }
  const checks: [GuideCheck, GuideCheck] = [note(entry.notes[0]), note(entry.notes[1])];
  const row = ([title, detail, sourceKey]: [...Pair, variant?: 0 | 1 | 2]) => ({
    title, detail, ...(sourceKey && { source: { label: practiceSources[sourceKey][0] + " · " + title, href: practiceSources[sourceKey][1] } }),
  });
  const guide: PracticalGuide = {
    destination, alternative, supportingList: entry.supportingList, source: { label: checks[0].label, href: checks[0].href },
    link: slug === "conversione-permesso-soggiorno" ? { label: "Apri il portale ALI del Ministero dell’Interno", href: "https://portaleservizi.dlci.interno.it/AliSportello/ali/home.htm" }
      : slug === "siisl-pad" ? { label: "Apri SIISL", href: "https://siisl.lavoro.gov.it/" }
      : { label: "Consulta le istruzioni · " + practiceSources[entry.notes[0][0]][0], href: checks[0].href },
    documents: entry.documents.map(row), steps: entry.steps.map(row),
    ...(slug === "tari-trasloco" && { references: [{
      label: "Gazzetta Ufficiale · Art. 28 del d.lgs. 147/2026, lettere g e h",
      href: "https://www.gazzettaufficiale.it/atto/serie_generale/caricaArticolo?art.codiceRedazionale=26G00168&art.dataPubblicazioneGazzetta=2026-08-11&art.flagTipoArticolo=0&art.idArticolo=28&art.idGruppo=7&art.idSottoArticolo=1&art.idSottoArticolo1=10&art.progressivo=0&art.versione=1",
    }] }),
  };
  function outcome([choice, source, situation, next, mistake, title]: Scenario): GuideOutcome {
    const index = scenarios.findIndex(item => item[0] === choice);
    const other = entry.documents.filter(doc => doc[3] !== undefined && doc[3] !== index).map(doc => doc[0]);
    return { choice, source, title, next, mistake,
      fields: [["Situazione", situation], ["Prossima azione", next]],
      preparation: { title, detail: next, ...(other.length > 0 && { other }) } };
  }
  const path: GuidePath = { question: questions[0], options: [
    outcome(scenarios[0]),
    { choice: questions[1], question: questions[2], options: [outcome(scenarios[1]), outcome(scenarios[2])] },
  ] };
  const prompts = scenarios.map(([choice, , situation, , , title, alternative]): [string,string,string,string,string] =>
    [choice, title, situation + " Come procedi?", "Prossima azione", alternative]);
  return { slug, title, description, audience, category, reviewedOn: reviewDate,
    versionId: "pv_" + slug.replaceAll("-", "_") + (slug === "permesso-soggiorno-lavoro" ? "_2" : "_1"),
    guide, path, checks, prompts };
}

export const eventGuides = [
  build({
    slug: "tari-trasloco", title: "TARI dopo il trasloco", category: "Casa",
    audience: "Chi entra in un immobile, cambia indirizzo o lascia una casa in affitto.",
    description: "Distingui nuova occupazione, variazione e cessazione. Controlla chi presenta la dichiarazione e come evitare due posizioni aperte.",
    notes: [
      ["rifiuti", "Termini del servizio rifiuti", "Gli articoli 6 e 10 del TQRIF prevedono 90 giorni solari dall’inizio del possesso o della detenzione oppure dalla variazione o cessazione. Dal 12 agosto 2026 anche per la dichiarazione TARI di inizio o variazione il termine è di 90 giorni. Per eventi precedenti verifica il regime applicabile con il Comune."],
      ["tari", "Casa rimasta vuota", "A Torino, per chi mantiene a disposizione un alloggio vuoto, contano anche arredi e allacciamenti. Verifica condizioni, prove e moduli del tuo Comune prima di considerare chiusa la posizione."],
    ],
    destination: "Cerca «TARI utenze domestiche» sul sito del Comune dell’immobile. Individua il gestore delle tariffe, distinto da chi ritira i rifiuti. Il PDF ARERA descrive le regole del servizio.",
    alternative: "Se il portale non riconosce l’immobile, contatta l’ufficio tributi e chiedi il canale alternativo. Per permanenze brevi o casa condivisa verifica prima chi è tenuto a dichiarare.",
    documents: [
      ["Dati dell’intestatario", "Codice fiscale, recapiti, documento se richiesto e dati degli occupanti secondo il modulo locale."],
      ["Immobile e superfici", "Indirizzo, interno, riferimenti catastali e superficie richiesta. Controlla separatamente box e pertinenze. Per la vecchia casa verifica se il Comune chiede un verbale di riconsegna o altra prova della cessazione."],
      ["Date e titolo di disponibilità", "Ricava le date da contratto, rogito o verbale di riconsegna. Recupera il codice utenza dal vecchio avviso, se presente."],
    ],
    steps: [
      ["Ricostruisci i due indirizzi", "Annota quando hai iniziato a disporre della nuova casa e quando hai lasciato la precedente. Le date possono differire da quella anagrafica."],
      ["Individua le dichiarazioni", "Nello stesso Comune chiedi se basta la variazione. Fra Comuni diversi verifica separatamente la chiusura e l’apertura. Se sei in ritardo chiedi come regolarizzare subito."],
      ["Invia e controlla", "Usa il canale indicato dal gestore. Conserva protocolli e allegati. Al primo avviso confronta periodo, superficie e occupanti e chiedi la rettifica di eventuali duplicazioni."],
    ],
    questions: ["Stai solo lasciando un immobile?", "Entro in una nuova casa", "Hai già un’utenza nello stesso Comune?"],
    scenarios: [
      ["Sì, riconsegno le chiavi", 0, "Contratto concluso e alloggio restituito.", "Presenta la cessazione con la data documentata di rilascio.", "Confondere la disdetta della luce con quella della TARI.", "Prova di riconsegna", "Aspetta la prima bolletta della nuova casa."],
      ["Sì", 1, "Cambio di via nello stesso Comune con utenza attiva.", "Chiedi se la variazione collega il vecchio codice al nuovo indirizzo.", "Aprire due posizioni senza controllare la precedente.", "Codice della vecchia utenza", "Lascia entrambe le posizioni invariate."],
      ["No o non lo so", 0, "Primo affitto in un altro Comune.", "Verifica l’intestatario e la richiesta di attivazione per la nuova casa.", "Attendere l’avviso prima di dichiarare.", "Verifica dell’utenza in ingresso", "Invia solo il cambio di residenza."],
    ],
  }),
  build({
    slug: "cambio-medico", title: "Cambiare medico di base", category: "Casa",
    audience: "Chi trasloca, vuole cambiare medico o vive temporaneamente lontano dalla residenza.",
    description: "Verifica l’ambito sanitario, la disponibilità e le possibilità di scelta temporanea o in deroga.",
    notes: [
      ["bologna", "Domicilio sanitario", "A Bologna la scelta per domicilio sanitario va da tre mesi a un anno ed è prorogabile se restano i motivi. Verifica durata, condizioni e documenti con la ASL di destinazione."],
      ["regione", "Scelta fuori zona", "Fuori dall’ambito ordinario può servire una deroga. Chiedi quali motivazioni sono ammesse e se occorre l’accettazione del medico."],
    ],
    destination: "Usa il servizio regionale di scelta e revoca o lo sportello dell’ASL del nuovo indirizzo. I collegamenti mostrano esempi dell’Emilia-Romagna.",
    alternative: "Se non trovi posti, chiedi all’ASL l’elenco aggiornato e come mantenere la copertura durante il passaggio.",
    documents: [
      ["Dati dell’assistito", "Documento di identità, tessera sanitaria e codice fiscale."],
      ["Indirizzo e recapiti", "Distingui residenza da domicilio effettivo e annota da quando risiedi o soggiorni nel nuovo territorio."],
      ["Situazione attuale", "Nome del medico e ASL di provenienza. Se agisci per altri verifica il modulo di delega e le copie dei documenti di delegante e delegato. Per un domicilio temporaneo chiedi come provare il motivo del soggiorno e la revoca del medico precedente."],
    ],
    steps: [
      ["Controlla l’ambito", "Chiedi all’ASL se il medico attuale può continuare a seguirti. Per un trasferimento breve specifica motivo e durata."],
      ["Confronta le disponibilità", "Verifica posti, sede, orari e modalità di contatto. Chiedi quando l’eventuale revoca del medico precedente diventa necessaria."],
      ["Conferma e verifica", "Salva l’esito e controlla nome e decorrenza nel fascicolo sanitario o presso lo sportello. Per un incarico temporaneo annota la scadenza."],
    ],
    questions: ["Il trasferimento è temporaneo?", "No, scelgo stabilmente", "Vuoi restare con un medico fuori ambito?"],
    scenarios: [
      ["Sì, per studio o lavoro", 0, "Sei fuori sede per sei mesi.", "Verifica la scelta temporanea e la prova del domicilio richiesta dall’ASL.", "Usare la durata prevista da una regione per tutte le altre.", "Durata e motivo del soggiorno", "Richiedi automaticamente una scelta permanente."],
      ["Sì", 1, "Hai cambiato ambito ma vuoi mantenere lo stesso medico.", "Chiedi una valutazione in deroga prima di considerare confermata la scelta.", "Dare per scontata la continuità.", "Motivo della deroga", "Aggiorna solo l’indirizzo su ANPR."],
      ["No", 0, "Cerchi un medico nella nuova zona.", "Controlla i posti disponibili e conferma la scelta con l’ASL.", "Scambiare la consultazione dell’elenco per una conferma.", "Preferenze di ambulatorio", "Scegli dall’elenco senza confermare."],
    ],
  }),
  build({
    slug: "dichiarazione-nascita", title: "Dichiarazione di nascita in Italia", category: "Famiglia",
    audience: "Genitori di un bambino nato in Italia. Per una nascita all’estero verifica la trascrizione con il consolato.",
    description: "Scegli tra centro di nascita e Comune, verifica chi deve presentarsi e cosa fare oltre il termine.",
    notes: [
      ["roma", "Tre o dieci giorni", "Dichiara una sola volta, entro tre giorni dalla nascita alla direzione sanitaria del centro oppure entro dieci giorni all’ufficiale dello stato civile. I termini partono entrambi dalla nascita."],
      ["torino", "Chi può dichiarare", "Per genitori coniugati può procedere uno dei due. Per il riconoscimento congiunto di genitori non sposati verifica la presenza di entrambi e l’eventuale prericonoscimento."],
    ],
    destination: "Contatta la direzione sanitaria oppure lo stato civile del Comune di nascita o di residenza competente. Con residenze diverse chiedi in anticipo quale Comune può ricevere la dichiarazione.",
    alternative: "Per parto a domicilio, riconoscimento da parte di un solo genitore, genitori minorenni o documenti esteri chiedi indicazioni dirette allo stato civile. Restano previste tutele per la madre che non vuole essere nominata.",
    documents: [
      ["Attestazione di nascita", "Chiedi al punto nascita come viene trasmessa o consegnata l’attestazione di avvenuta nascita. Se dichiari in Comune verifica se devi portare l’originale."],
      ["Identità dei dichiaranti", "Prepara documenti validi e, se presente, il riferimento dell’atto di prericonoscimento."],
      ["Dati da riportare", "Concorda il nome e verifica cognome, grafia, luogo, data e dati dei genitori con l’ufficiale prima di firmare."],
    ],
    steps: [
      ["Controlla il termine", "Verifica prima delle dimissioni se la struttura riceve la dichiarazione e in quali orari. Se non è possibile rivolgiti subito al Comune."],
      ["Verifica le presenze", "Descrivi la situazione familiare allo sportello e accerta chi deve intervenire. Per un appuntamento oltre il termine chiedi subito una soluzione."],
      ["Controlla la registrazione", "Conserva i riferimenti dell’atto. Verifica l’attribuzione del codice fiscale per iscrizione sanitaria e scelta del pediatra."],
    ],
    questions: ["Sono già passati più di dieci giorni?", "No", "Dove vuoi dichiarare la nascita?"],
    scenarios: [
      ["Sì, manca la dichiarazione", 1, "È l’undicesimo giorno e la nascita non è registrata.", "Contatta subito lo stato civile e spiega i motivi del ritardo.", "Rinunciare perché il termine è passato.", "Motivi del ritardo", "Riparti dal termine di tre giorni in ospedale."],
      ["In struttura", 0, "È il secondo giorno dalla nascita.", "Verifica subito la disponibilità della direzione sanitaria.", "Aspettare il decimo giorno per la dichiarazione in struttura.", "Orari del punto nascita", "Attendi una settimana prima di rivolgerti alla direzione."],
      ["In Comune", 0, "È il quinto giorno e non hai dichiarato in ospedale.", "Contatta lo stato civile per dichiarare entro il decimo giorno dalla nascita.", "Sommare i tre giorni ai dieci.", "Comune competente e presenze", "Calcola dieci giorni dalle dimissioni."],
    ],
  }),
  build({
    slug: "primo-pediatra", title: "Codice fiscale e primo pediatra", category: "Famiglia",
    audience: "Chi ha registrato la nascita e deve iscrivere il bambino al servizio sanitario.",
    description: "Recupera il codice fiscale del neonato, verifica l’iscrizione sanitaria e scegli il pediatra senza confondere certificato e tessera.",
    notes: [
      ["fisco", "Codice fiscale urgente", "Se il Comune non lo ha ancora rilasciato e ti serve subito, un genitore può chiederlo online all’Agenzia delle Entrate. Il certificato di attribuzione è utilizzabile anche per la scelta del pediatra."],
      ["bologna", "Scelta presso l’ASL", "L’iscrizione al servizio sanitario e l’assegnazione del pediatra sono verifiche distinte. Controlla presso l’ASL di residenza quali canali accettano la prima scelta."],
    ],
    destination: "Per il codice fiscale usa il servizio dell’Agenzia se necessario. Per iscrizione e prima scelta cerca lo sportello anagrafe sanitaria della tua ASL. Il riferimento a Bologna è un esempio locale.",
    alternative: "Se il bambino non compare nel fascicolo o mancano posti, contatta lo sportello prima di ripetere la procedura. Per i casi transfrontalieri chiedi quali prove di copertura servono.",
    documents: [
      ["Dati del genitore", "Prepara documento, codice fiscale e recapiti. Per rappresentanti o delegati verifica i poteri richiesti."],
      ["Dati del neonato", "Controlla nome, cognome, data e Comune di nascita. Per la scelta del pediatra verifica con la ASL se è sufficiente il certificato di attribuzione del codice fiscale in attesa della tessera sanitaria."],
      ["Dichiarazione o certificato per la richiesta urgente", "Se usi il servizio online prepara copia digitale della dichiarazione resa in ospedale oppure del certificato rilasciato dal Comune."],
    ],
    steps: [
      ["Verifica se il codice esiste", "Chiedi al Comune. Se manca e c’è urgenza accedi all’area riservata dell’Agenzia, completa la richiesta e recupera il certificato."],
      ["Verifica l’iscrizione", "Chiedi all’ASL di controllare l’anagrafica sanitaria e l’indirizzo. Mostra il certificato di attribuzione se la tessera non è ancora arrivata."],
      ["Scegli e conserva l’esito", "Verifica posti e ambito, conferma la scelta e annota nominativo, recapito e data di decorrenza. Se l’assegnazione manca richiedi assistenza."],
    ],
    questions: ["Hai già il codice fiscale del bambino?", "Sì", "Il bambino risulta già iscritto presso l’ASL?"],
    scenarios: [
      ["No, mi serve subito", 0, "Il Comune non ha ancora rilasciato il codice.", "Prepara la prova della nascita e usa il servizio dedicato dell’Agenzia.", "Calcolare da soli un codice da usare come documento.", "Copia digitale leggibile", "Genera il codice con un calcolatore."],
      ["Non ancora o non so", 0, "Hai il certificato ma aspetti la tessera.", "Usa il certificato per verificare l’iscrizione con l’ASL.", "Rimandare ogni verifica fino alla consegna postale.", "Certificato di attribuzione", "Richiedi un secondo codice fiscale."],
      ["Sì, manca solo la scelta", 1, "Il bambino è iscritto e hai consultato l’elenco.", "Conferma la disponibilità e verifica l’assegnazione del pediatra.", "Scambiare l’elenco per un incarico attivo.", "Nominativo e decorrenza", "Considera assegnato il primo pediatra in elenco."],
    ],
  }),
  build({
    slug: "naspi", title: "NASpI per lavoro dipendente", category: "Lavoro",
    audience: "Chi ha perso involontariamente un lavoro subordinato, anche per scadenza del contratto. Per dipendenti pubblici a tempo indeterminato e operai agricoli a termine verifica le esclusioni INPS.",
    description: "Controlla contributi, cessazione e tempi della disoccupazione. Verifica le dimissioni precedenti e presenta la domanda all’INPS.",
    notes: [
      ["naspi", "Requisiti e scadenza", "In via ordinaria servono disoccupazione involontaria e almeno 13 settimane di contribuzione utile nei quattro anni precedenti. Domanda entro 68 giorni dalla cessazione, salvo decorrenze speciali e sospensioni."],
      ["requisito", "Dimissioni da un tempo indeterminato", "Dal 2025, se nei 12 mesi precedenti hai lasciato volontariamente un tempo indeterminato, verifica anche le 13 settimane tra le due cessazioni. Esistono eccezioni, tra cui la giusta causa."],
    ],
    destination: "Apri la scheda NASpI, scegli il servizio di domanda INPS e accedi con identità digitale. Verifica i dati proposti, invia e scarica la ricevuta con protocollo.",
    alternative: "Puoi rivolgerti a un patronato o al Contact Center INPS. Porta subito le date anche se l’estratto contributivo presenta anomalie.",
    documents: [
      ["Documento e codice fiscale", "Per l’invio autonomo prepara SPID, CIE o CNS. Controlla recapiti e domicilio."],
      ["Ultimi rapporti di lavoro", "Raccogli contratto, data e motivo della fine, lettera o comunicazione di cessazione e, se utili per discrepanze, ultime buste paga."],
      ["Estratto contributivo", "Controlla le settimane utili e segnala eventuali periodi mancanti. Una busta paga da sola non certifica il requisito."],
      ["Pagamento e altre attività", "Se scegli l’accredito verifica l’IBAN intestato o cointestato. Prepara informazioni su attività ancora aperte e reddito presunto, anche se nullo quando richiesto."],
    ],
    steps: [
      ["Verifica la causa", "Scadenza e licenziamento possono consentire l’accesso. Dimissioni ordinarie in genere lo escludono. Per giusta causa, maternità tutelata o accordi porta gli atti al patronato."],
      ["Calcola il termine con l’INPS", "Nel caso ordinario, se presenti entro l’ottavo giorno la prestazione decorre dall’ottavo giorno dopo la cessazione, altrimenti dal giorno successivo alla domanda. Controlla preavviso indennizzato, maternità, malattia e licenziamento per giusta causa."],
      ["Presenta e segui l’esito", "Verifica il protocollo nella consultazione domande. La durata ordinaria è metà delle settimane utili negli ultimi quattro anni, esclusi i periodi già utilizzati. Controlla importo e durata nel prospetto INPS."],
      ["Segui gli obblighi successivi", "Entro 15 giorni dall’inizio della fruizione della NASpI accedi a SIISL e sottoscrivi il Patto di attivazione digitale (PAD). Controlla anche le convocazioni del Centro per l’impiego.", "lavoro"],
      ["Comunica le variazioni", "Per nuovo lavoro, redditi o variazioni consulta tempestivamente il servizio NASpI-Com."],
    ],
    questions: ["Hai lasciato un indeterminato nei 12 mesi prima dell’ultima cessazione involontaria?", "No o non so", "Come è terminato l’ultimo lavoro?"],
    scenarios: [
      ["Sì, con dimissioni", 1, "Dimissioni a febbraio e fine di un contratto a giugno.", "Verifica le settimane fra le due date e le eventuali eccezioni.", "Considerare solo i contributi di quattro anni.", "Cronologia delle due cessazioni", "Conta solo il contratto più vecchio."],
      ["Scadenza o licenziamento", 0, "Contratto scaduto da cinque giorni senza eventi speciali.", "Controlla subito i requisiti e presenta la domanda senza attendere il giorno 68.", "Confondere la scadenza con la prima decorrenza utile.", "Data utile per l’invio", "Aspetta il giorno 68 per non perdere mensilità."],
      ["Dimissioni o accordo", 0, "Hai lasciato il lavoro per una possibile giusta causa.", "Porta le prove al patronato per verificare l’eccezione.", "Presumere che ogni dimissione sia involontaria.", "Atti a sostegno della causa", "Indica licenziamento senza controllare gli atti."],
    ],
  }),
  build({
    slug: "dis-coll", title: "DIS-COLL per collaboratori", category: "Lavoro",
    audience: "Collaboratori coordinati e continuativi, assegnisti e dottorandi con borsa che hanno perso involontariamente il rapporto.",
    description: "Verifica Gestione Separata, mesi di contribuzione e termine per la domanda DIS-COLL. Segui l’esito e gli obblighi successivi.",
    notes: [
      ["discoll", "Contributi da controllare", "Verifica iscrizione esclusiva alla Gestione Separata, assenza di pensione e partita IVA, stato di disoccupazione e almeno un mese di contribuzione dal 1° gennaio dell’anno precedente alla cessazione fino alla cessazione stessa."],
      ["lavoro", "Dopo l’accoglimento", "Se inizi a fruire della DIS-COLL, entra in SIISL e sottoscrivi il Patto di attivazione digitale (PAD) entro 15 giorni dall’inizio della fruizione."],
    ],
    destination: "Apri la scheda DIS-COLL sul sito INPS, entra nel servizio con identità digitale e seleziona la prestazione per collaboratori. Controlla contratto e modalità di pagamento prima dell’invio.",
    alternative: "In alternativa contatta un patronato o il Contact Center INPS. In caso di lavori sovrapposti porta tutte le date per verificare l’iscrizione esclusiva.",
    documents: [
      ["Identità e recapiti", "Documento, codice fiscale e recapiti aggiornati. Per la procedura online prepara l’identità digitale."],
      ["Rapporto cessato", "Contratto di collaborazione, assegno o borsa, eventuali proroghe e comunicazione della data e del motivo di cessazione. Con più incarichi annota anche quelli ancora attivi e le date di sovrapposizione."],
      ["Contributi e posizioni aperte", "Verifica l’estratto della Gestione Separata, gli altri rapporti e l’eventuale partita IVA. Conserva prospetti dei compensi per chiarire anomalie."],
      ["Dati di pagamento", "Verifica i dati dell’intestatario e la modalità di accredito richiesta dal servizio."],
    ],
    steps: [
      ["Distingui il rapporto", "Controlla il contratto e le esclusioni INPS, tra cui amministratori e sindaci di società. Se era lavoro subordinato verifica invece la NASpI."],
      ["Verifica le date", "Il termine ordinario è 68 giorni dalla cessazione. Di norma la decorrenza è dall’ottavo giorno se presenti entro quel giorno, poi dal giorno successivo alla richiesta. Per maternità o degenza ospedaliera verifica le regole particolari."],
      ["Invia e controlla la durata", "Salva il protocollo e consulta l’esito INPS. I mesi utili nella finestra contributiva determinano la durata, fino a 12 mesi, escludendo periodi già utilizzati."],
      ["Aggiorna la posizione", "Segui le istruzioni SIISL e del Centro per l’impiego. Se inizi un’attività verifica subito le comunicazioni dovute all’INPS e le conseguenze sul beneficio."],
    ],
    questions: ["La domanda è già accolta e la prestazione è iniziata?", "Devo ancora fare domanda", "Hai altre posizioni lavorative aperte?"],
    scenarios: [
      ["Sì, ricevo DIS-COLL", 1, "L’indennità è appena iniziata.", "Controlla la decorrenza e completa il PAD su SIISL.", "Usare la data di presentazione come inizio della fruizione.", "Data di inizio della prestazione", "Presenta una seconda domanda DIS-COLL."],
      ["No, solo collaborazione", 0, "Collaborazione terminata a maggio 2026.", "Controlla i contributi da gennaio 2025 alla cessazione.", "Usare quattro anni come per la NASpI.", "Finestra contributiva", "Parti da gennaio 2026 ignorando tutto il 2025."],
      ["Sì o non so", 0, "Hai anche una partita IVA.", "Fai verificare la posizione prima di considerarti ammesso.", "Equiparare assenza di fatture e chiusura della posizione.", "Stato della partita IVA", "Ignora la posizione se non hai emesso fatture."],
    ],
  }),
  build({
    slug: "siisl-pad", title: "SIISL e Patto di attivazione digitale", category: "Lavoro",
    audience: "Chi percepisce NASpI o DIS-COLL. Altre prestazioni seguono percorsi diversi.",
    description: "Aggiorna il curriculum, verifica la DID e sottoscrivi il PAD. Scopri cosa fare se la piattaforma si blocca.",
    notes: [
      ["lavoro", "Termine per il PAD", "L’iscrizione dei beneficiari avviene d’ufficio. Accedi e sottoscrivi il PAD entro 15 giorni dall’inizio della fruizione della prestazione. Non aspettare un SMS per verificare la posizione."],
      ["problemi", "Problemi tecnici e pagamenti", "INPS chiarisce che le difficoltà tecniche nella compilazione di CV e PAD non bloccano da sole l’istruttoria dei pagamenti in presenza dei requisiti. Resta necessario seguire gli interventi del Centro per l’impiego."],
    ],
    destination: "Entra nella piattaforma SIISL come cittadino con identità digitale. Segui il percorso dedicato ai percettori NASpI e DIS-COLL. Le istruzioni ministeriali illustrano i passaggi.",
    alternative: "Per problemi con il patto o convocazioni contatta il Centro per l’impiego. Per decorrenza, requisiti o pagamenti usa l’assistenza INPS.",
    documents: [
      ["Comunicazione INPS", "Recupera il tipo di prestazione, la decorrenza e i recapiti usati per la domanda."],
      ["Curriculum aggiornato", "Prepara periodi di lavoro, mansioni, formazione, competenze digitali e linguistiche, abilitazioni e preferenze professionali."],
      ["Recapiti e disponibilità", "Verifica email, telefono e dati della dichiarazione di immediata disponibilità al lavoro (DID). Tieni le eventuali comunicazioni del Centro per l’impiego. Se il portale si blocca, annota data, ora e messaggio di errore per la richiesta di assistenza."],
    ],
    steps: [
      ["Controlla la posizione", "Accedi e verifica la prestazione associata. Se la data non coincide con quella INPS chiedi un controllo prima di calcolare il termine."],
      ["Pubblica il curriculum", "Inserisci o aggiorna le informazioni richieste, completa i campi obbligatori e verifica che il CV sia pubblicato."],
      ["Sottoscrivi il PAD", "Controlla o completa la DID proposta, indica la scelta sulla condivisione del CV con le agenzie per il lavoro e conferma il patto. Conserva l’esito."],
      ["Segui il percorso con il Centro per l’impiego", "Compila i dati per il Patto di servizio personalizzato. Controlla convocazioni, offerte e formazione. Se non puoi partecipare contatta subito il Centro."],
    ],
    questions: ["Un errore tecnico impedisce di proseguire?", "No", "Il curriculum è già pubblicato?"],
    scenarios: [
      ["Sì, il portale si blocca", 1, "Il PAD non viene salvato.", "Annota data e messaggio, segnala il problema e verifica le convocazioni.", "Ignorare il Centro per l’impiego durante il blocco.", "Riferimento della segnalazione", "Aspetta senza verificare altre comunicazioni."],
      ["No, è una bozza", 0, "Hai inserito le esperienze ma non pubblicato il CV.", "Completa i campi e pubblica il curriculum prima del PAD.", "Considerare la bozza equivalente alla pubblicazione.", "Stato di pubblicazione del CV", "Considera già firmato il patto."],
      ["Sì, è pubblicato", 0, "Il CV è completo e il PAD è ancora da firmare.", "Verifica DID e preferenze di condivisione e sottoscrivi il patto.", "Confondere il PAD con il Patto di servizio personalizzato.", "Conferma della sottoscrizione", "Presenta una nuova domanda NASpI."],
    ],
  }),
];

export const permitGuides = permitEntries.map(entry => build(entry, permitsReviewedOn));
export const structuredGuides = [...eventGuides, ...permitGuides];

export function structuredGuide(edition: string) {
  return structuredGuides.find(entry => entry.versionId === edition);
}
