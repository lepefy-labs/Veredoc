type Field = [label: string, value: string];

export type GuideOutcome = {
  choice: string;
  source: 0 | 1 | "guide";
  title: string;
  next: string;
  mistake: string;
  fields: [Field, Field, ...Field[]];
};

type FollowUp = { choice: string; question: string; options: [GuideOutcome, GuideOutcome] };
export type GuidePath = {
  question: string;
  options: [GuideOutcome, FollowUp] | [FollowUp, GuideOutcome];
};

// Each example is a preparation sheet, never a prefilled application.
function result(
  choice: string, source: GuideOutcome["source"], title: string,
  next: string, mistake: string, fields: GuideOutcome["fields"],
): GuideOutcome {
  return { choice, source, title, next, mistake, fields };
}

const paths: Record<string, GuidePath> = {
  pv_isee_1: {
    question: "Quale parte della DSU vuoi preparare?",
    options: [
      {
        choice: "Conti e risparmi",
        question: "Hai sia il saldo sia la giacenza media?",
        options: [
          result("Sì, ho entrambi", 0, "Tieni separati i due importi",
            "Per ogni conto associa i due valori allo stesso anno e allo stesso rapporto. Confrontali con la certificazione della banca.",
            "Copiare il saldo anche nella casella della giacenza media, che descrive invece l’intero anno.",
            [["DSU ordinaria", "2026"], ["Saldo al 31/12/2024", "1.240,00 €"], ["Giacenza media 2024", "2.035,60 €"]]),
          result("Mi manca un dato", 1, "Richiedi l’attestazione alla banca",
            "Cerca la certificazione per ISEE tra i documenti del conto o chiedila all’intermediario. Al CAF indica quale dato ti manca.",
            "Scrivere zero al posto di un valore che devi ancora recuperare.",
            [["Conto", "Conto A"], ["Saldo al 31/12/2024", "680,00 €"], ["Giacenza media 2024", "Da richiedere alla banca"]]),
        ],
      },
      result("Casa in affitto", 1, "Recupera gli estremi del contratto",
        "Prendi il contratto registrato e verifica il canone annuo indicato. Se il canone è cambiato, porta anche la variazione al CAF.",
        "Riportare la rata mensile al posto del canone annuo senza verificare il contratto.",
        [["Contratto", "Locazione registrata"], ["Canone mensile", "550 € per 12 mesi"], ["Canone annuo", "6.600 €"]]),
    ],
  },
  pv_isee_corrente_1: {
    question: "Hai un ISEE ordinario in corso di validità?",
    options: [
      result("No o devo controllare", 1, "Riparti dall’attestazione ordinaria",
        "Recupera l’attestazione dal portale INPS e controlla la data. Se è scaduta, prepara prima una nuova DSU ordinaria.",
        "Usare la ricevuta di una vecchia DSU come prova della validità dell’ISEE.",
        [["Data del controllo", "8 gennaio 2026"], ["Scadenza attestazione", "31 dicembre 2025"], ["Da preparare", "Nuova DSU ordinaria"]]),
      {
        choice: "Sì, è valido",
        question: "Che cosa è cambiato?",
        options: [
          result("Lavoro o redditi", 0, "Documenta il cambiamento",
            "Annota la data dell’evento e raccogli le prove dei redditi. Fai verificare al CAF quale periodo usare e se la variazione rientra nei casi previsti.",
            "Prendere solo le ultime due buste paga senza verificare se è ammesso il periodo ridotto.",
            [["Evento", "Fine del rapporto di lavoro"], ["Data", "15 settembre 2026"], ["Prova", "Comunicazione di cessazione"]]),
          result("Patrimonio, anche insieme ai redditi", 0, "Confronta il patrimonio del nucleo",
            "Dal 1° aprile puoi far verificare la variazione patrimoniale rispetto all’ISEE ordinario. Occorre una variazione superiore al 20% dell’indicatore patrimoniale del nucleo.",
            "Misurare la variazione sul saldo di un solo conto.",
            [["DSU corrente", "Maggio 2026"], ["Patrimonio di riferimento", "31 dicembre 2025"], ["Da raccogliere", "Conti e immobili del nucleo"]]),
        ],
      },
    ],
  },
  pv_assegno_unico_1: {
    question: "Hai già una domanda accolta?",
    options: [
      result("No o non ne sono sicuro", 0, "Controlla lo stato su INPS",
        "Consulta le domande presentate. Se non ne risulta una valida, verifica i requisiti e prepara una nuova richiesta.",
        "Aspettare il primo pagamento dopo aver presentato soltanto la DSU.",
        [["Domanda", "Nessuna in archivio"], ["Figli a carico", "1"], ["Pagamento scelto", "Accredito su conto"]]),
      {
        choice: "Sì, è accolta",
        question: "Quale situazione vuoi verificare?",
        options: [
          result("È nato un altro figlio", 0, "Aggiorna la domanda accolta",
            "Entra nella gestione della domanda e comunica il nuovo figlio. Controlla che la variazione compaia nel riepilogo.",
            "Duplicare la domanda per tutti i figli quando devi aggiungere una scheda.",
            [["Stato", "Accolta"], ["Schede presenti", "1"], ["Variazione", "Aggiunta del secondo figlio"]]),
          result("Un figlio compie 18 anni", 1, "Verifica le condizioni dopo i 18 anni",
            "Controlla quale condizione si applica al figlio maggiorenne e aggiorna la scheda. Per un figlio a carico con disabilità verifica le regole specifiche.",
            "Dare per scontato che l’assegno prosegua automaticamente per tutti fino ai 21 anni.",
            [["Età", "18 anni"], ["Situazione", "Studente"], ["Percorso", "Ultimo anno di scuola superiore"]]),
        ],
      },
    ],
  },
  pv_bonus_nido_1: {
    question: "A che punto sei con la retta del nido?",
    options: [
      result("Devo ancora fare domanda", 0, "Individua chi paga la retta",
        "Per il contributo alle rette, prepara la richiesta a nome del genitore che sostiene la spesa e indica le mensilità interessate.",
        "Selezionare mesi di un altro anno educativo senza controllare l’anno solare della domanda.",
        [["Richiedente", "Genitore che paga"], ["Struttura", "Nido Il Girasole"], ["Mesi richiesti", "Settembre–dicembre 2026"]]),
      {
        choice: "Ho già prenotato il mese",
        question: "Hai anche la prova del pagamento?",
        options: [
          result("Ho fattura e ricevuta", 0, "Abbina i documenti al mese",
            "Controlla bambino, struttura e periodo della retta. Carica i documenti sulla mensilità corretta e verifica lo stato dell’allegato.",
            "Attribuire la retta al mese del bonifico quando la fattura si riferisce al mese precedente.",
            [["Retta", "Ottobre 2026"], ["Fattura", "N. 24 · 310 €"], ["Bonifico eseguito", "3 novembre 2026 · 310 €"]]),
          result("Ho solo la fattura", 0, "Recupera la prova di pagamento",
            "Se hai pagato con bonifico, scarica la ricevuta dell’operazione eseguita. Verifica nella circolare quali prove sono accettate per gli altri metodi.",
            "Allegare un ordine di bonifico ancora da eseguire come prova del pagamento.",
            [["Mensilità", "Novembre 2026"], ["Retta fatturata", "295 €"], ["Da recuperare", "Ricevuta del bonifico eseguito"]]),
        ],
      },
    ],
  },
  pv_bonus_nuovi_nati_2026_1: {
    question: "L’evento è avvenuto nel 2026 prima dell’apertura del servizio?",
    options: [
      result("Sì, prima dell’apertura", 1, "Controlla il termine speciale",
        "Per gli eventi 2026 precedenti all’apertura il termine era il 12 agosto 2026. Se hai già inviato la richiesta, recupera il protocollo. In caso di dubbi contatta INPS.",
        "Calcolare il termine speciale a partire dalla data di rilascio dell’ISEE.",
        [["Evento", "Nascita"], ["Data", "10 gennaio 2026"], ["Termine speciale", "12 agosto 2026"]]),
      {
        choice: "No, dopo l’apertura",
        question: "I genitori convivono?",
        options: [
          result("Sì", 0, "Scegliete chi invia la richiesta",
            "Concordate chi presenta la domanda e controllate i dati del minore. Il termine ordinario è di 120 giorni dalla nascita o dall’ingresso in famiglia.",
            "Inviare due richieste per lo stesso bambino.",
            [["Evento", "Nascita"], ["Data", "5 novembre 2026"], ["Richiedente scelto", "Un solo genitore"]]),
          result("No", 0, "Verifica chi convive con il minore",
            "Se i genitori non convivono, la richiesta spetta al genitore che convive con il minore. Verifica anche l’indicatore ISEE riferito al bambino.",
            "Scegliere il richiedente soltanto in base a chi ha presentato la DSU.",
            [["Convivenza del minore", "Con il genitore A"], ["Richiedente", "Genitore A"], ["Indicatore da controllare", "ISEE applicabile al minore"]]),
        ],
      },
    ],
  },
  pv_bonus_sociale_1: {
    question: "Che tipo di fornitura vuoi controllare?",
    options: [
      result("Gas centralizzato del condominio", 1, "Controlla la comunicazione per il PDR",
        "Se ricevi la richiesta, chiedi all’amministratore il PDR del gas condominiale. Segui le istruzioni della comunicazione per trasmetterlo.",
        "Copiare il codice della fornitura individuale della cucina al posto di quello condominiale.",
        [["Impianto", "Riscaldamento centralizzato"], ["Dato richiesto", "PDR condominiale di 14 cifre"], ["Referente", "Amministratore"]]),
      {
        choice: "Utenza diretta",
        question: "Per quale servizio aspetti lo sconto?",
        options: [
          result("Luce o gas", 1, "Parti dalla data dell’attestazione",
            "Verifica che il contratto sia intestato a un componente del nucleo ISEE. ARERA indica circa 3–4 mesi dall’attestazione per lo sconto in bolletta.",
            "Contare i mesi dal giorno in cui hai prenotato il CAF.",
            [["Attestazione ISEE", "15 febbraio 2026"], ["Fornitura", "Energia elettrica"], ["Periodo indicativo di controllo", "Maggio–giugno 2026"]]),
          result("Acqua", 1, "Considera i tempi del gestore idrico",
            "Controlla l’intestazione e le bollette dell’acqua. ARERA indica circa 6–7 mesi dall’attestazione. Se il periodo è trascorso, prepara una bolletta per chiedere assistenza.",
            "Usare i tempi della luce per stabilire che il bonus idrico è in ritardo.",
            [["Attestazione ISEE", "10 marzo 2026"], ["Utenza", "Idrica diretta"], ["Periodo indicativo di controllo", "Settembre–ottobre 2026"]]),
        ],
      },
    ],
  },
  pv_lettura_bolletta_1: {
    question: "Che cosa vuoi capire della bolletta?",
    options: [
      result("Il prezzo dell’offerta gas", 0, "Isola la parte che dipende dal venditore",
        "Nello scontrino separa vendita, rete e oneri. Confronta la componente di vendita con il box dell’offerta, tenendo distinta la quota fissa.",
        "Dividere il totale da pagare per gli Smc e confrontare il risultato con il solo prezzo della materia gas.",
        [["Consumo", "80 Smc"], ["Quota variabile di vendita", "36 €"], ["Media per la sola vendita variabile", "36 € ÷ 80 Smc = 0,45 €/Smc"]]),
      {
        choice: "Perché pago di più",
        question: "Quale differenza hai trovato?",
        options: [
          result("I periodi hanno durate diverse", 1, "Confronta i consumi al giorno",
            "Usa la stessa unità e controlla se i consumi sono stimati o effettivi. Nell’esempio la seconda bolletta copre più giorni, ma il consumo giornaliero è uguale.",
            "Interpretare ogni aumento dei kWh totali come un aumento del consumo quotidiano.",
            [["Prima bolletta", "120 kWh in 30 giorni"], ["Seconda bolletta", "180 kWh in 45 giorni"], ["Media in entrambi i periodi", "4 kWh al giorno"]]),
          result("C’è un ricalcolo", 1, "Trova il periodo ricalcolato",
            "Apri gli elementi di dettaglio e confronta le letture con la bolletta del periodo interessato. Controlla se la correzione è a debito o a credito.",
            "Attribuire al mese corrente anche gli importi riferiti ai mesi precedenti.",
            [["Altre voci del periodo", "68 €"], ["Ricalcolo di aprile a debito", "+12 €"], ["Totale dell’esempio", "80 €"]]),
        ],
      },
    ],
  },
  pv_voltura_subentro_1: {
    question: "La fornitura è attiva?",
    options: [
      result("Sì, cambia solo il titolare", 0, "Chiedi una voltura",
        "Recupera il codice della fornitura e contatta il venditore. Verifica costi e condizioni del cambio di intestazione.",
        "Chiedere la cessazione del contratto prima di verificare la possibilità di una voltura.",
        [["Servizio", "Gas"], ["Stato confermato", "Attivo"], ["Operazione", "Voltura al nuovo inquilino"]]),
      {
        choice: "No o devo verificarlo",
        question: "Un contratto precedente è stato chiuso?",
        options: [
          result("Sì, la fornitura è cessata", 0, "Chiedi un subentro",
            "Comunica al venditore che il punto era già attivo e ora è disattivato. Chiedi come fissare l’eventuale intervento di riattivazione.",
            "Richiedere una voltura dopo la cessazione della fornitura.",
            [["Servizio", "Gas"], ["Contratto precedente", "Cessato"], ["Operazione", "Subentro con riattivazione"]]),
          result("Mai attivata o stato incerto", 1, "Fai verificare il punto di fornitura",
            "Verifica col venditore se il punto è già allacciato e se è mai stato attivato. Se è nuovo, chiedi la procedura di prima attivazione o di allacciamento.",
            "Deducere dallo stato del display che esistesse già un contratto.",
            [["Abitazione", "Nuova costruzione"], ["Contatore", "Presente"], ["Da confermare", "Prima attivazione o subentro"]]),
        ],
      },
    ],
  },
  pv_residenza_1: {
    question: "Ti trasferisci con altri maggiorenni?",
    options: [
      result("No, sono l’unico adulto", 0, "Prepara i dati della nuova abitazione",
        "Segna la data effettiva del trasferimento e controlla l’indirizzo completo. Presenta la dichiarazione entro 20 giorni e verifica le indicazioni locali per la TARI.",
        "Usare automaticamente la data di firma del contratto se hai iniziato ad abitare nella casa in un altro giorno.",
        [["Contratto firmato", "1 ottobre 2026"], ["Trasferimento effettivo", "8 ottobre 2026"], ["Indirizzo", "Via Esempio 12, scala B, interno 4"]]),
      {
        choice: "Sì, con altri adulti",
        question: "Tutti gli altri maggiorenni hanno convalidato su ANPR?",
        options: [
          result("Manca una convalida", 1, "Avvisa chi deve ancora convalidare",
            "Ogni adulto coinvolto deve entrare con la propria identità digitale e convalidare. Se qualcuno non può accedere, contatta l’Anagrafe del nuovo Comune.",
            "Considerare la dichiarazione già inviata al Comune mentre manca una convalida.",
            [["Adulti coinvolti", "3 in tutto"], ["Altri adulti che hanno confermato", "1 su 2"], ["Da fare", "Seconda convalida"]]),
          result("Sì, hanno convalidato", 1, "Verifica l’invio al Comune",
            "Riapri «Le tue richieste», controlla lo stato e conserva la dichiarazione. Segui le comunicazioni del Comune per eventuali integrazioni.",
            "Confondere la trasmissione al Comune con la conclusione degli accertamenti.",
            [["Altri maggiorenni", "2 su 2 hanno convalidato"], ["Invio al Comune", "Risulta inviato"], ["Verifiche comunali", "In corso"]]),
        ],
      },
    ],
  },
  pv_certificati_1: {
    question: "A chi devi presentare il certificato?",
    options: [
      result("Ente pubblico o gestore di servizio pubblico", 0, "Verifica se basta un’autocertificazione",
        "Chiedi all’ufficio quali dati può acquisire direttamente e per quali puoi usare una dichiarazione sostitutiva.",
        "Acquistare un certificato in bollo prima di aver chiarito cosa accetta l’ufficio.",
        [["Destinatario", "Ufficio comunale"], ["Dato richiesto", "Residenza"], ["Da verificare", "Dichiarazione sostitutiva"]]),
      {
        choice: "Soggetto privato",
        question: "Hai verificato il motivo di esenzione dal bollo?",
        options: [
          result("Sì, è previsto per il mio uso", 1, "Seleziona il motivo pertinente",
            "Scegli il certificato e indica l’esenzione corrispondente all’uso effettivo. Controlla l’anteprima prima del download.",
            "Selezionare un altro motivo solo perché quello cercato non compare.",
            [["Certificato", "Residenza"], ["Modalità", "In esenzione"], ["Controllo", "Uso confermato dal destinatario e presente in elenco"]]),
          result("No o non lo so", 1, "Chiarisci l’uso prima del pagamento",
            "Verifica con il destinatario se serve il certificato e se è prevista un’esenzione. Se il bollo è dovuto, segui la procedura pagoPA e torna su ANPR.",
            "Scambiare la ricevuta di pagamento per il certificato richiesto.",
            [["Certificato", "Stato di famiglia"], ["Modalità dell’esempio", "In bollo"], ["File da consegnare", "Certificato PDF da ANPR"]]),
        ],
      },
    ],
  },
  pv_permesso_famiglia_1: {
    question: "Hai già consegnato il kit per motivi familiari?",
    options: [
      result("Sì, ho la ricevuta", 1, "Conserva la convocazione",
        "Controlla sulla documentazione ricevuta data, sede e originali da portare in Questura. Se manca la convocazione, verifica come riceverai l’avviso.",
        "Gettare la ricevuta dopo aver fotografato il solo codice pratica.",
        [["Consegna", "Sportello Amico"], ["Ricevuta originale", "Conservata"], ["Prossimo controllo", "Data e sede in Questura"]]),
      {
        choice: "No, preparo i documenti",
        question: "Per quale operazione?",
        options: [
          result("Primo rilascio dopo il ricongiungimento", 0, "Contatta lo Sportello Unico",
            "Rivolgiti subito allo Sportello Unico che ha rilasciato il nulla osta per il Modulo 1. Prepara la copia completa del passaporto.",
            "Copiare soltanto la pagina del passaporto con la fotografia.",
            [["Motivo", "Famiglia · codice 13"], ["Modulo 1", "Presso lo Sportello Unico"], ["Passaporto", "Copia di tutte le pagine"]]),
          result("Rinnovo", 0, "Chiedi la dichiarazione al familiare",
            "Per il rinnovo del titolo per famiglia verifica la dichiarazione di sostentamento del familiare che ha richiesto il ricongiungimento o con cui hai fatto la coesione.",
            "Riutilizzare il fascicolo del primo rilascio senza controllare gli allegati del rinnovo.",
            [["Operazione", "Rinnovo per famiglia"], ["Titolo attuale", "Copia pronta"], ["Dichiarazione del familiare", "Da acquisire"]]),
        ],
      },
    ],
  },
  pv_ricongiungimento_1: {
    question: "Hai già ottenuto il nulla osta?",
    options: [
      result("Sì, il familiare è ancora all’estero", "guide", "Prepara il passaggio al consolato",
        "Il familiare deve verificare con la rappresentanza italiana come chiedere il visto e documentare il legame familiare. Controllate la validità del nulla osta.",
        "Considerare il nulla osta già sufficiente per viaggiare come se fosse il visto.",
        [["Nulla osta", "Rilasciato"], ["Familiare", "Coniuge all’estero"], ["Passo successivo", "Richiesta di visto"]]),
      {
        choice: "No, verifico i requisiti",
        question: "Quale caso vuoi approfondire?",
        options: [
          result("Figlio minorenne", 0, "Controlla gli atti relativi al minore",
            "Per i figli minori la regola dei due anni di soggiorno pregresso prevede un’eccezione. Verifica gli atti di filiazione e il consenso dell’altro genitore, se richiesto.",
            "Estendere l’eccezione del minore anche alla domanda per un adulto.",
            [["Legame", "Figlio di 9 anni"], ["Atto di nascita", "Disponibile"], ["Da verificare", "Consenso dell’altro genitore"]]),
          result("Coniuge", 1, "Ricostruisci la continuità del soggiorno",
            "Verifica con la Prefettura il periodo di soggiorno legale e continuativo richiesto e le eventuali eccezioni. Prepara le prove di reddito e alloggio per il tuo caso.",
            "Usare la sola data di rilascio dell’ultimo permesso per dimostrare l’intero periodo.",
            [["Legame", "Coniuge"], ["Documenti disponibili", "Titolo attuale e precedente"], ["Controllo", "Continuità del soggiorno"]]),
        ],
      },
    ],
  },
  pv_controllo_permesso_1: {
    question: "Riesci a leggere il codice sulla ricevuta?",
    options: [
      result("No o la ricerca non dà esito", 1, "Usa il canale di assistenza",
        "Se hai presentato il kit alle Poste, controlla il Portale Immigrazione con le credenziali della ricevuta. Se sono illeggibili rivolgiti a uno sportello abilitato.",
        "Interpretare una ricerca senza risultati come un rigetto della domanda.",
        [["Canale", "Kit postale"], ["Esito della ricerca", "Non disponibile"], ["Alternativa", "Patronato abilitato"]]),
      {
        choice: "Sì, il codice è leggibile",
        question: "Quale numero hai trovato?",
        options: [
          result("Pratica di 10 caratteri", 0, "Usa il numero di pratica",
            "Apri il controllo della Polizia di Stato e trascrivi il numero di pratica completo dalla ricevuta. I simboli qui sotto mostrano solo la lunghezza.",
            "Aggiungere caratteri per raggiungere la lunghezza del numero di assicurata.",
            [["Tipo di numero", "Pratica"], ["Formato mascherato", "••••••••••"], ["Lunghezza", "10 caratteri"]]),
          result("Assicurata di 12 caratteri", 0, "Usa il numero di assicurata",
            "Individua il numero dell’assicurata sulla ricevuta postale. Inseriscilo per intero solo nella pagina ufficiale di verifica.",
            "Usare la password di accesso al Portale Immigrazione al posto del numero.",
            [["Tipo di numero", "Assicurata postale"], ["Formato mascherato", "••••••••••••"], ["Lunghezza", "12 caratteri"]]),
        ],
      },
    ],
  },
  pv_cittadinanza_residenza_1: {
    question: "Quale requisito vuoi approfondire?",
    options: [
      result("Conoscenza dell’italiano", 1, "Controlla la prova linguistica",
        "Verifica con la Prefettura se il titolo di studio è idoneo, se serve una certificazione almeno B1 oppure se puoi documentare un’esenzione.",
        "Allegare il solo attestato di frequenza di un corso senza controllare il valore del titolo.",
        [["Documento disponibile", "Attestato di frequenza"], ["Certificazione B1", "Da verificare"], ["Referente", "Prefettura competente"]]),
      {
        choice: "Anni di residenza",
        question: "Quale esempio di residenza legale vuoi consultare?",
        options: [
          result("Cittadino di un Paese UE", 0, "Verifica la categoria europea",
            "L’articolo 9 prevede almeno quattro anni di residenza legale per il cittadino di uno Stato UE. Ricostruisci la storia anagrafica e controlla gli altri requisiti.",
            "Contare i periodi di semplice presenza in Italia come residenza legale.",
            [["Categoria", "Cittadino UE"], ["Periodo di esempio", "Da maggio 2021 a maggio 2026"], ["Durata da documentare", "5 anni"]]),
          result("Caso ordinario di cittadino extra UE", 0, "Verifica se si applica il termine ordinario",
            "Il caso generale dell’articolo 9, lettera f, richiede almeno dieci anni di residenza legale. Controlla se rientri in una categoria con termine diverso prima di fare domanda.",
            "Considerare gli anni trascorsi come garanzia di concessione della cittadinanza.",
            [["Periodo di esempio", "Da giugno 2017 a giugno 2026"], ["Durata", "9 anni"], ["Controllo", "Categoria applicabile e continuità"]]),
        ],
      },
    ],
  },
};

export function guidePath(edition: string): GuidePath | undefined {
  return Object.hasOwn(paths, edition) ? paths[edition] : undefined;
}
