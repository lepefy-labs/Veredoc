import type { Entry } from "./event-guides.ts";

// The last field of a document selects one of the three outcomes. Omit it for common items.
type DocumentRow = Entry["documents"][number];
const category = "Permessi e cittadinanza";
const identity: DocumentRow = ["Passaporto e codice fiscale", "Prepara il passaporto valido, con copia di tutte le pagine, o il documento equivalente. Tieni pronto il codice fiscale se già attribuito. Controlla che i dati coincidano sugli atti."];
const kit: DocumentRow = ["Bollo, bollettini e ricevute", "Per il kit verifica marca da bollo da 16 euro, costo di spedizione, titolo elettronico ed eventuale contributo secondo durata, età ed esenzioni. Verifica gli importi per ogni persona e conserva le ricevute.", "costi"];
const visit: DocumentRow = ["Originali e fototessere per la convocazione", "Conserva una copia del fascicolo. All’appuntamento porta passaporto, originali, ricevuta e convocazione. Verifica numero e formato delle fototessere recenti e chi deve presentarsi con te.", "sportello"];
const delivery: Entry["steps"][number] = ["Consegna e segui la pratica", "Se è previsto il kit, presentalo personalmente in busta aperta allo Sportello Amico. Conserva la ricevuta con i codici e controlla la convocazione in Questura. Segui le indicazioni della sede per eventuali integrazioni.", "sportello"];
const renewal: Entry["steps"][number] = ["Quando chiedere il rinnovo", "Organizzati per richiedere il rinnovo almeno 60 giorni prima della scadenza. Se il termine è vicino o superato, contatta subito la Questura o un patronato con il titolo e le eventuali ricevute.", "rinnovo"];

export const permitEntries: Entry[] = [
  {
    slug: "permesso-soggiorno-lavoro", category,
    title: "Permesso di soggiorno per lavoro",
    description: "Primo ingresso per lavoro subordinato, rinnovo da dipendente o lavoro autonomo. Verifica contratto, prove di reddito e kit.",
    audience: "Lavoratori extra UE con ingresso già autorizzato o titolo per lavoro. Per stagionali, perdita del lavoro e conversioni verifica la procedura dedicata.",
    supportingList: {"label":"INCA Treviso · Rinnovo per lavoro (PDF)","href":"https://www.cgiltreviso.it/uploads/archivio/Pagine/Patronato%20INCA/Migranti-2024/Rinnovo%20titolo%20soggiorno-lavoro_rev.12.2024.pdf#page=1"},
    notes: [
      ["subordinato", "Dipendente · codice 16", "Distingui il contratto di soggiorno dal contratto di lavoro. Per il rinnovo segnala i cambi di datore e raccogli le comunicazioni del rapporto attuale."],
      ["autonomo", "Autonomo · codice 15", "I documenti cambiano secondo l’attività. Distingui iscrizione, autorizzazioni e prove dei redditi. Per un’attività nuova chiedi quali prove sono accettate prima della prima dichiarazione."],
    ],
    destination: "Per il primo ingresso da dipendente contatta il datore e lo Sportello Unico della Prefettura. Per i rinnovi ordinari verifica il kit allo Sportello Amico. Se lavori in proprio consulta la scheda del codice 15 nelle fonti.",
    alternative: "Se il rapporto è terminato porta cessazione, ricevute e dati del Centro per l’impiego al patronato per valutare l’attesa occupazione. Se devi ancora entrare in Italia verifica prima nulla osta e visto.",
    documents: [
      identity,
      ["Domicilio e recapiti", "Annota indirizzo effettivo, telefono ed email. Verifica se allegare contratto registrato, dichiarazione di ospitalità o altra prova dell’alloggio."],
      ["Ingresso e nulla osta", "Recupera nulla osta, visto, data di ingresso e comunicazioni della Prefettura. Verifica con il datore lo stato della pratica sul portale ALI.", "flussi", 1],
      ["Contratto di soggiorno e invio", "Conserva contratto firmato e conferma della trasmissione. Ritira o scarica i moduli indicati dallo Sportello Unico.", "flussi", 1],
      ["Permesso da rinnovare e rapporto attuale", "Prepara copia del titolo, contratto, comunicazione UNILAV e, se richiesti, contratto di soggiorno con prova di invio e documenti del datore. Per lavoro domestico verifica la denuncia INPS.", "subordinato", 2],
      ["Buste paga e contributi", "Raccogli ultime buste paga, CU o dichiarazione dei redditi. Per colf e badanti controlla anche le ricevute dei contributi INPS.", "subordinato", 2],
      ["Lavoro autonomo · partita IVA e abilitazioni", "Prepara attribuzione della partita IVA, visura camerale o iscrizione all’albo, licenze o autorizzazioni pertinenti. Al rinnovo aggiungi il titolo attuale.", "autonomo", 0],
      ["Reddito da lavoro autonomo", "Tieni pronti dichiarazione fiscale con ricevuta e, se richiesta, situazione contabile aggiornata dal professionista. Per il primo rilascio recupera anche gli atti usati per il visto.", "autonomo", 0],
      ["Moduli del kit lavoro", "Verifica con lo sportello i moduli 1 e 2, i dati del lavoro e le firme. Al primo ingresso usa i moduli ricevuti tramite lo Sportello Unico."],
      kit, visit,
    ],
    steps: [
      ["Richiesta dopo l’ingresso", "Il termine generale per chiedere il permesso è entro otto giorni lavorativi dall’ingresso. Contatta subito lo Sportello Unico per sapere come avviare la tua pratica anche se il contratto di soggiorno è ancora da firmare.", "rinnovo"],
      ["Primo ingresso con decreto flussi", "Contatta subito il datore all’arrivo. Per la procedura flussi 2026 la firma del contratto di soggiorno è prevista entro 15 giorni dall’ingresso. Non aspettare questo termine per attivarti con lo Sportello Unico.", "flussi"],
      renewal,
      ["Verifica il codice", "Prima di pagare controlla con il patronato se il rapporto è subordinato, autonomo o stagionale. Con più rapporti porta le comunicazioni di ciascuno."], delivery,
    ],
    questions: ["Lavori in proprio o come dipendente?", "Come dipendente", "A che punto sei?"],
    scenarios: [
      ["In proprio", 1, "Hai aperto una partita IVA come artigiano.", "Verifica visura, autorizzazioni e reddito con il commercialista prima di compilare il kit.", "Allegare la sola partita IVA.", "Prove dell’attività autonoma", "Usa solo una vecchia busta paga."],
      ["Primo ingresso autorizzato", 0, "Sei arrivato con visto per lavoro subordinato.", "Comunica l’arrivo al datore e verifica con lo Sportello Unico firma, invio e moduli.", "Attendere la prima busta paga per avviare la pratica.", "Conferma del datore e dello Sportello Unico", "Attendi la prima busta paga."],
      ["Rinnovo da dipendente", 0, "Hai cambiato azienda dopo il rilascio.", "Abbina la nuova comunicazione di assunzione alle buste paga recenti.", "Usare solo il contratto del primo ingresso.", "Rapporto con il nuovo datore", "Allega solo il primo contratto."],
    ],
  },
  {
    slug: "permesso-soggiorno-studio", category,
    title: "Permesso di soggiorno per studio",
    description: "Dall’ingresso con visto per studio al rinnovo universitario. Prepara iscrizione, esami, mezzi economici e copertura sanitaria.",
    audience: "Studenti extra UE con visto nazionale per studio o permesso da rinnovare. Mobilità europea, corsi brevi e formazione professionale possono seguire regole diverse.",
    supportingList: {"label":"Patronato ACLI Torino · Rinnovo per studio (PDF)","href":"https://aclitorino.it/system/files_force/permessi%20cumulativo_rinnovo%20e%20aggiornamento.pdf?download=1#page=4"},
    notes: [
      ["studio", "Studio · codice 24", "Per il primo rilascio recupera gli atti usati per il visto. Al rinnovo dimostra che prosegui il percorso e mantieni risorse e copertura sanitaria."],
      ["ateneo", "Esami per il rinnovo universitario", "Per i corsi di laurea verifica in genere almeno un esame superato al primo anno e due per ciascun anno successivo. Controlla le verbalizzazioni. Per dottorato, impedimenti documentati o cambio corso chiedi conferma all’ateneo."],
    ],
    destination: "Per il percorso ordinario ritira il kit presso un ufficio postale abilitato. Chiedi all’ufficio internazionale dell’ateneo i certificati per uso immigrazione. Dopo la consegna segui la convocazione della Questura.",
    alternative: "Se hai cambiato facoltà, sei in mobilità da un altro Stato UE o non raggiungi il numero di esami, porta i documenti all’ateneo e al patronato prima di scegliere il modulo.",
    documents: [
      identity,
      ["Modulo 1 e domicilio", "Compila e firma il Modulo 1. Indica il recapito per le comunicazioni. Tieni pronti contratto, attestazione della residenza universitaria o ospitalità se richiesti."],
      ["Visto e ammissione al corso", "Prepara visto per studio, prova dell’ingresso e certificazione del corso vistata dalla rappresentanza italiana, se prevista. Aggiungi la conferma di immatricolazione disponibile.", "studio", 0],
      ["Prima carriera universitaria", "Porta copia del permesso, iscrizione all’anno successivo e certificato con il primo esame superato, data e voto.", "ateneo", 1],
      ["Iscrizione ed esami degli anni successivi", "Recupera permesso attuale, iscrizione e carriera con esami completi e date. Per un dottorato verifica l’ammissione all’anno successivo.", "ateneo", 2],
      ["Mezzi economici", "Recupera attestazione della borsa di studio con durata e importo o documentazione bancaria idonea. Verifica la soglia aggiornata per il tuo percorso."],
      ["Assicurazione sanitaria o SSN", "Controlla validità in Italia, copertura per malattia e infortunio e date della polizza o dell’iscrizione al Servizio sanitario nazionale. Conserva attestazione e pagamento."],
      kit, visit,
    ],
    steps: [
      ["Dopo l’arrivo", "Con visto nazionale per studio presenta la richiesta entro otto giorni lavorativi dall’ingresso in Italia. Se l’immatricolazione è in corso contatta subito l’ufficio internazionale.", "ingresso"],
      renewal,
      ["Prima del rinnovo", "Confronta scadenza del titolo, iscrizione e fine della copertura sanitaria. Chiedi all’ateneo se occorre avviare la preparazione con maggiore anticipo.", "ateneo"], delivery,
    ],
    questions: ["Chiedi il primo permesso per studio?", "No, devo rinnovare", "Quale anno hai appena frequentato?"],
    scenarios: [
      ["Sì, primo rilascio", 0, "Sei arrivato con visto D per l’università.", "Recupera la documentazione del visto e verifica subito la consegna del kit.", "Aspettare il primo esame per chiedere il rilascio.", "Data di ingresso e corso", "Aspetta la prima sessione di esami."],
      ["Primo anno di laurea", 1, "Hai superato un esame completo.", "Verifica che il voto sia registrato e scarica il certificato con data e risultato.", "Contare un parziale come esame completo.", "Primo esame verbalizzato", "Presenta il calendario degli appelli."],
      ["Anno successivo o dottorato", 1, "Hai due esami ma uno è ancora da verbalizzare.", "Chiedi alla segreteria la registrazione e verifica il certificato aggiornato.", "Usare la prenotazione come prova del superamento.", "Carriera aggiornata o ammissione", "Allega le prenotazioni."],
    ],
  },
  {
    slug: "permesso-ue-lungo-periodo", category,
    title: "Permesso di soggiorno UE di lungo periodo",
    description: "Prima richiesta dell’ex carta di soggiorno. Verifica cinque anni utili, reddito, italiano A2 e documenti per i familiari.",
    audience: "Cittadini extra UE che chiedono per la prima volta lo status di soggiornante di lungo periodo in Italia, da soli o con familiari.",
    supportingList: {"label":"INCA Treviso · Documenti per lungo periodo (PDF)","href":"https://www.cgiltreviso.it/uploads/archivio/Pagine/Patronato%20INCA/Migranti-2024/Rinnovo%20titolo%20soggiorno-lavoro_rev.12.2024.pdf#page=2"},
    notes: [
      ["lungo", "Prima richiesta · codice 09", "In via ordinaria occorrono almeno cinque anni di soggiorno regolare e un titolo idoneo. Ricostruisci periodi, assenze e motivi dei permessi con il patronato. Titoli temporanei, studio e protezione internazionale richiedono verifiche specifiche."],
      ["lingua", "Italiano A2 o esenzione", "Verifica se puoi provare il livello A2 con un attestato riconosciuto o un titolo di studio ammesso. Se non hai una prova valida e non sei esente, richiedi il test tramite la Prefettura. Controlla separatamente la posizione di ogni familiare."],
    ],
    destination: "Per il primo rilascio verifica il kit postale codice 09. Controlla prima con lo Sportello Unico se è necessario il test di italiano. La Questura esamina la domanda per il titolo.",
    alternative: "Se hai già lo status e devi aggiornare la tessera, verifica la procedura di aggiornamento. Per familiari di cittadini UE, titoli rilasciati da altri Stati o assenze prolungate, chiedi una valutazione individuale.",
    documents: [
      identity,
      ["Permesso attuale e storico", "Prepara copia del titolo valido. Metti in ordine vecchi permessi, ricevute, variazioni di residenza e date dei viaggi fuori dall’Italia per ricostruire la continuità."],
      ["Kit e certificati giudiziari", "Controlla Modulo 1 e Modulo 2 se pertinente. Verifica con la Questura come produrre casellario giudiziale e carichi pendenti per ciascun richiedente tenuto a presentarli.", "giudiziari"],
      ["Reddito annuo documentato", "Confronta il reddito lecito con l’assegno sociale annuo aggiornato e le maggiorazioni familiari. Prepara CU, 730 o modello Redditi e documenti del lavoro. Per lavoro domestico verifica buste paga e contributi INPS.", "familiari"],
      ["Residenza e disponibilità della casa", "Verifica stato di famiglia e prova dell’abitazione. Distingui il contratto di casa dal certificato di idoneità alloggiativa."],
      ["Familiari, reddito e idoneità alloggiativa", "Per ciascuno raccogli titolo, passaporto, atti di parentela validi in Italia e prova dei requisiti individuali, lingua compresa. Controlla idoneità alloggiativa, redditi cumulabili e assensi per i minori secondo il caso.", "familiari", 0],
      ["Attestato di lingua o esenzione", "Individua ente emittente, livello, data e documento che dimostra l’esonero. Verifica l’accettazione prima dell’invio.", "lingua", 1],
      ["Domanda e risultato del test A2", "Conserva protocollo della richiesta, convocazione e risultato. Verifica con la Prefettura come viene acquisito l’esito.", "lingua", 2],
      kit, visit,
    ],
    steps: [
      ["Prima della scadenza del titolo", "Controlla subito gli anni utili. Se devi ancora sostenere il test, chiedi come mantenere regolare il soggiorno mentre aspetti la convocazione."],
      ["Verifica i requisiti persona per persona", "Distingui il reddito per una persona da quello necessario per la famiglia. Controlla i documenti dei figli e le eventuali esenzioni prima di pagare.", "familiari"], delivery,
    ],
    questions: ["Chiedi il titolo anche per familiari?", "Solo per me", "Come dimostri la conoscenza dell’italiano?"],
    scenarios: [
      ["Anche per familiari", 0, "Presenti la richiesta anche per tuo figlio.", "Verifica i requisiti di ciascuno e chiedi al Comune la documentazione sull’alloggio applicabile.", "Presumere che il requisito del genitore valga per tutti.", "Scheda dei familiari inclusi", "Usa soltanto il permesso del genitore."],
      ["Ho un attestato o un’esenzione", 1, "Hai un attestato di frequenza di un corso.", "Controlla che il documento provi un livello riconosciuto o un’esenzione ammessa.", "Confondere la frequenza con la certificazione.", "Validità della prova linguistica", "Considera valido ogni attestato."],
      ["Devo fare il test", 1, "Non hai un titolo linguistico riconosciuto.", "Verifica la domanda di test con la Prefettura e conserva la convocazione.", "Prenotare il test B1 per la cittadinanza.", "Prenotazione del test A2", "Avvia la richiesta di cittadinanza."],
    ],
  },
  {
    slug: "coesione-familiare", category,
    title: "Permesso di soggiorno per coesione familiare",
    description: "Il familiare è già in Italia? Controlla titolo di ingresso, parentela, mantenimento e alloggio prima di chiedere il permesso per famiglia.",
    audience: "Familiari extra UE già in Italia con un referente extra UE regolarmente soggiornante. Se il familiare è all’estero consulta la guida al ricongiungimento.",
    supportingList: {"label":"INCA Treviso · Coesione familiare (PDF)","href":"https://www.cgiltreviso.it/uploads/archivio/Pagine/Patronato%20INCA/Migranti-2026/Domanda%20Coesione%20Familiare%20_rev.02.2026.pdf#page=1"},
    notes: [
      ["art30", "Quale procedura si applica", "Verifica l’articolo 30 del Testo unico e i requisiti per il ricongiungimento applicabili al rapporto familiare. Controlla anche durata del soggiorno del referente e deroghe. La sola convivenza non dimostra il diritto al permesso."],
      ["coesione", "Prove da controllare in Questura", "Separa gli atti di chi chiede il permesso da quelli del familiare che lo mantiene. Chiedi alla sede l’elenco aggiornato per il tuo legame familiare. Una lista locale può richiedere allegati diversi."],
    ],
    destination: "Contatta l’Ufficio Immigrazione della Questura competente per il domicilio. Chiedi quale canale usare per la coesione, quale modulo compilare e se serve il kit postale. Verifica le richieste della sede prima di pagare.",
    alternative: "Per un referente italiano o UE, un genitore di minore italiano, protezione internazionale, unione civile o altri casi particolari, verifica il titolo specifico con Questura e patronato. Per un ingresso dall’estero verifica prima il nulla osta.",
    documents: [
      identity,
      ["Ingresso e soggiorno del richiedente", "Ordina visto, timbro d’ingresso, eventuale dichiarazione di presenza, permesso originario e ricevute. Annota date e Paese di ingresso nello spazio Schengen.", "coesione"],
      ["Documenti del familiare in Italia", "Prepara copia del documento e del titolo del referente con eventuale ricevuta di rinnovo, codici fiscali e prova della residenza o dello stato di famiglia richiesta dalla sede.", "coesione"],
      ["Mantenimento e redditi", "Verifica dichiarazione firmata di mantenimento, documento del firmatario, CU, dichiarazione fiscale e buste paga o prove del lavoro autonomo. Controlla soglia, numero di persone a carico ed eventuali deroghe.", "coesione"],
      ["Alloggio e ospitalità", "Verifica contratto registrato, rogito o dichiarazione di ospitalità con ricevuta. Chiedi al Comune e alla Questura se serve il certificato di idoneità alloggiativa.", "coesione"],
      ["Matrimonio e rapporto con il coniuge", "Prepara atto di matrimonio valido in Italia. Verifica assenza di separazione legale e quali prove della vita familiare richiede la sede.", "art30", 0],
      ["Filiazione e assenso", "Recupera atto di nascita con indicazione dei genitori, passaporto del minore, assenso dell’altro genitore quando previsto ed eventuali atti di affidamento o tutela.", "livorno", 1],
      ["Genitore a carico", "Prepara atti di filiazione, prove del sostegno economico e documentazione sulla situazione degli altri figli. Per età e condizioni di salute verifica se servono prove mediche e copertura sanitaria.", "coesione", 2],
      ["Traduzione degli atti esteri", "Per ciascun atto verifica con la sede traduzione, legalizzazione o apostille ed eventuale esenzione per convenzione internazionale. Controlla la corrispondenza dei nomi.", "coesione"],
      kit, visit,
    ],
    steps: [
      ["Controlla subito le date", "Per il caso dell’articolo 30, comma 1, lettera c, verifica la richiesta entro un anno dalla scadenza del titolo originario. Questo termine non proroga il soggiorno. Per visto breve, esenzione da visto o titolo scaduto chiedi subito una valutazione individuale.", "livorno"],
      ["Durata del soggiorno del referente", "Per la coesione non applicare automaticamente il requisito dei due anni previsto per alcuni ricongiungimenti. Chiedi alla Questura quale disciplina segue per il tuo caso e conserva la risposta.", "famigliaInItalia"],
      ["Verifica il legame", "Chiedi se il tuo caso rientra tra i familiari ammessi prima di ordinare atti esteri. Per figli maggiorenni o genitori verifica le condizioni particolari."],
      ["Presenta nel canale indicato", "Usa i modelli aggiornati della sede. Se è previsto il kit, segui le istruzioni postali e conserva prova dell’invio. Porta gli originali all’appuntamento.", "coesione"],
    ],
    questions: ["Per chi prepari i documenti?", "Per un figlio minore o un genitore", "Qual è il rapporto con il referente?"],
    scenarios: [
      ["Per il coniuge", 0, "Il matrimonio è stato celebrato all’estero.", "Controlla validità dell’atto, traduzione e legalizzazione applicabili nel Paese di rilascio.", "Usare solo lo stato di famiglia come prova del matrimonio.", "Verifica dell’atto di matrimonio", "Presenta soltanto la prova di domicilio."],
      ["Figlio minore", 1, "Il minore vive con uno dei genitori.", "Verifica filiazione, assenso dell’altro genitore e provvedimenti di affidamento.", "Dimenticare i dati del secondo genitore.", "Responsabilità genitoriale", "Allega solo la tessera sanitaria."],
      ["Genitore a carico", 1, "Il genitore riceve sostegno economico da un figlio.", "Documenta il sostegno e verifica età, altri figli e copertura sanitaria con il patronato.", "Considerare sufficiente una singola rimessa.", "Prove della condizione a carico", "Usa solo l’ultimo bonifico."],
    ],
  },
  {
    slug: "conversione-permesso-soggiorno", category,
    title: "Conversione del permesso di soggiorno per lavoro",
    description: "Da studio a lavoro subordinato o autonomo, oppure da lavoro stagionale a non stagionale. Controlla modello e allegati sul portale ALI.",
    audience: "Chi è in Italia per studio o lavoro stagionale e vuole cambiare motivo del soggiorno. Per formazione, tirocinio e altri titoli verifica le condizioni specifiche.",
    supportingList: {"label":"INCA · Lavorare durante gli studi e conversione","href":"https://www.inca.it/tutte-le-videotutele/2937-permesso-di-soggiorno-per-studio-cosa-succede-se-lavori.html"},
    notes: [
      ["conversioni", "Quale modello scegliere", "Confronta titolo di partenza e lavoro previsto con le opzioni del portale ALI. Verifica con la Prefettura le differenze tra VA e V2 per il lavoro subordinato e tra Z e Z2 per l’autonomo. Contano il percorso e il titolo conseguito."],
      ["stagione", "Da stagionale a non stagionale · VB", "Verifica almeno tre mesi di lavoro stagionale regolare, contributi e offerta non stagionale. Per l’agricoltura fai controllare le giornate effettive e la loro distribuzione mensile. La domanda VB per lavoro subordinato non stagionale può essere presentata durante l’anno."],
    ],
    destination: "Entra nel Portale Servizi ALI del Ministero dell’Interno e cerca le conversioni. Scegli la Prefettura competente e verifica il modello prima dell’invio. Segui le comunicazioni dello Sportello Unico per la successiva richiesta del titolo.",
    alternative: "Se il titolo è scaduto, è in rinnovo o non trovi il tuo caso, chiedi subito una verifica allo Sportello Unico o a un patronato. Per coesione familiare o protezione verifica il percorso dedicato.",
    documents: [
      identity,
      ["Permesso da convertire e accesso ad ALI", "Prepara fronte e retro, data di scadenza, eventuali ricevute, recapiti e identità digitale ammessa dal portale."],
      ["Alloggio e recapito", "Verifica se allegare contratto, ospitalità o idoneità alloggiativa. Controlla chi deve firmare e i documenti del dichiarante."],
      ["Studio e proposta di assunzione", "Recupera iscrizione o titolo conseguito in Italia. Chiedi una proposta firmata con dati del datore, contratto collettivo, livello, mansione, sede, orario, retribuzione e durata.", "convStudio", 1],
      ["Datore di lavoro e firma", "Raccogli documento e dati fiscali del datore, visura se pertinente e prova dei poteri di chi firma. Verifica se è necessaria la presenza del datore o di un delegato.", "conversioni", 1],
      ["Studio e progetto autonomo", "Prepara prova del percorso di studi, descrizione dell’attività, abilitazioni e autorizzazioni. Verifica iscrizioni professionali ed eventuale dichiarazione di assenza di impedimenti.", "conversioni", 2],
      ["Risorse per avviare l’attività", "Verifica attestazione dei parametri finanziari della Camera di Commercio se prevista, disponibilità delle risorse e prove del reddito richieste per l’attività.", "conversioni", 2],
      ["Lavoro stagionale già svolto", "Raccogli contratto, comunicazioni di assunzione, buste paga, estratto contributivo e prospetto dei giorni lavorati per mese. In agricoltura verifica con il patronato la regola delle 13 giornate mensili per un totale di 39 giornate nel trimestre.", "vb", 0],
      ["Nuova offerta non stagionale", "Prepara proposta di assunzione con sede, durata, orario e condizioni economiche, dati e documento del datore. Distinguila da una proroga del lavoro stagionale.", "stagione", 0],
      ["Ricevute e appuntamento", "Verifica bollo e pagamenti indicati nel modello. Salva il protocollo ALI e porta alla convocazione originali, allegati e deleghe richieste. Se segue un kit verifica bollettini e fototessere con la sede."],
    ],
    steps: [
      ["Prima della scadenza", "Con titolo valido verifica subito la conversione applicabile. Per studio controlla se il corso deve essere concluso. Il lavoro subordinato durante gli studi ha limiti propri, in via ordinaria 20 ore settimanali e 1.040 annue.", "convStudio"],
      ["Compila e invia su ALI", "Controlla provincia, modello e allegati prima di confermare. Per il passaggio da stagionale a subordinato non stagionale verifica il modello VB. Conserva la ricevuta e controlla le richieste di integrazione.", "stagione"],
      ["Dopo la domanda", "Segui l’esito e le istruzioni della Prefettura per firme e richiesta del nuovo permesso. Prima di cambiare attività o orario verifica quali condizioni valgono durante l’attesa."],
    ],
    questions: ["Quale permesso hai adesso?", "Per studio", "Quale lavoro vuoi svolgere?"],
    scenarios: [
      ["Per lavoro stagionale", 1, "Hai un’offerta annuale dopo la stagione agricola.", "Controlla giornate, contributi e nuova proposta prima di selezionare VB.", "Contare i mesi del contratto invece delle giornate utili.", "Prospetto del lavoro stagionale", "Chiedi solo la proroga stagionale."],
      ["Lavoro subordinato", 0, "Durante l’università ricevi un’offerta a tempo pieno.", "Fai verificare il modello per il tuo percorso e raccogli la proposta firmata.", "Iniziare a tempo pieno sulla sola base del titolo di studio.", "Modello per l’assunzione", "Usa il modello per lavoro stagionale."],
      ["Lavoro autonomo", 0, "Al termine degli studi vuoi aprire un laboratorio.", "Verifica con lo Sportello Unico modello, autorizzazioni e risorse necessarie.", "Considerare sufficiente la sola apertura della partita IVA.", "Requisiti dell’attività proposta", "Allega solo la proposta di assunzione."],
    ],
  },
];
