import { structuredGuides } from "./event-guides.ts";
// Version keys prevent these notes from appearing on a different published workflow.
export const guideUpdate = "2026-12-27";

export type GuideCheck = {
  title: string;
  detail: string;
  label: string;
  href: string;
};

const checks: Readonly<Record<string, readonly [GuideCheck, GuideCheck]>> = {
  ...Object.fromEntries(structuredGuides.map(entry => [entry.versionId, entry.checks])),
  pv_isee_1: [
    {
      title: "Quale anno usare",
      detail: "Se presenti la DSU ordinaria nel 2026, indica il nucleo alla data della dichiarazione e raccogli redditi e patrimoni del 2024. Per il conto servono il saldo al 31 dicembre 2024 e la giacenza media del 2024.",
      label: "Ministero del Lavoro · Istruzioni DSU 2026 (PDF)",
      href: "https://www.lavoro.gov.it/sites/default/files/documenti-e-norme/normativa/Decreto-Dip-3-del-02032026-ISEE.pdf",
    },
    {
      title: "Prima di andare al CAF",
      detail: "Porta un documento d’identità e il codice fiscale. Controlla se per il tuo nucleo servono anche dati su veicoli, mutui residui o disabilità. Verifica la lista della sede con cui hai prenotato.",
      label: "CAAF Emilia-Romagna · Promemoria 2026 (PDF)",
      href: "https://www.caafemiliaromagna.it/wp-content/uploads/2025/12/DOCUMENTI-ISEE-2026.pdf#page=1",
    },
  ],
  pv_isee_corrente_1: [
    {
      title: "Quali dati cambiano",
      detail: "Parti da un ISEE ordinario valido. Per i redditi servono in genere gli ultimi 12 mesi. Solo nei casi previsti puoi usare gli ultimi due. Dal 1° aprile puoi aggiornare anche il patrimonio dell’anno precedente se ricorrono i requisiti.",
      label: "Ministero del Lavoro · Modulo sostitutivo (PDF)",
      href: "https://www.lavoro.gov.it/sites/default/files/documenti-e-norme/normativa/Decreto-Dip-3-del-02032026-ISEE.pdf#page=23",
    },
    {
      title: "Controlla la durata",
      detail: "Se aggiorni solo i redditi, l’ISEE corrente dura sei mesi. Se aggiorni il patrimonio, da solo o insieme ai redditi, vale fino al 31 dicembre. Quando hai aggiornato i redditi, ulteriori cambiamenti di lavoro o trattamenti richiedono un aggiornamento entro due mesi.",
      label: "INPS · Durata e aggiornamenti",
      href: "https://www.inps.it/it/it/dettaglio-scheda.it.schede-servizio-strumento.schede-servizi.Portale-unico-ISEE.html",
    },
  ],
  pv_assegno_unico_1: [
    {
      title: "Domanda già accolta",
      detail: "Nel 2026 la domanda accolta prosegue. Comunica le variazioni, come la nascita di un altro figlio. Senza ISEE valido da marzo si applica il minimo. Per recuperare le differenze da marzo, il termine per la DSU era il 30 giugno 2026.",
      label: "INPS · Aggiornamento annuale",
      href: "https://www.inps.it/it/it/inps-comunica/notizie/dettaglio-news-page.news.2026.02.assegno-unico-2026-presentazione-domanda-e-aggiornamento-importi.html",
    },
    {
      title: "Quando un figlio compie 18 anni",
      detail: "Verifica le condizioni per proseguire fino ai 21 anni, per esempio la frequenza di un corso di studi. Per i figli a carico con disabilità non c’è un limite di età.",
      label: "INPS · Requisiti per i figli",
      href: "https://www.inps.it/it/it/dettaglio-scheda.it.schede-servizio-strumento.schede-servizi.assegno-unico-e-universale-per-i-figli-a-carico-55984.assegno-unico-e-universale-per-i-figli-a-carico.html",
    },
  ],
  pv_bonus_nido_1: [
    {
      title: "Domanda e mesi da prenotare",
      detail: "Per una nuova domanda relativa al 2026 il termine è il 31 dicembre 2026. Se hai già una domanda accolta dal 2026, verifica le mensilità prenotate per ciascun anno.",
      label: "INPS · Circolare 29/2026 (PDF)",
      href: "https://www.inps.it/content/dam/inps-site/it/scorporati/circolari-e-messaggi/2026/03/Circolare_15207/Allegati/16651_Circolare-numero-29-del-27-03-2026.pdf#page=7",
    },
    {
      title: "Allegati per le rette 2026",
      detail: "Hai tempo fino al 30 aprile 2027 per caricare le prove di spesa delle mensilità 2026. Per ciascun mese abbina il documento della retta alla ricevuta del pagamento tracciabile.",
      label: "INPS · Scadenze per gli allegati",
      href: "https://www.inps.it/it/it/inps-comunica/notizie/dettaglio-news-page.news.2026.03.bonus-asilo-nido-2026-attivo-il-servizio-per-la-domanda.html",
    },
  ],
  pv_bonus_nuovi_nati_2026_1: [
    {
      title: "A chi si riferisce l’ISEE",
      detail: "Controlla l’indicatore per le prestazioni familiari e l’inclusione riferito al minore. Nel 2026 il limite è 40.000 euro, al netto dell’Assegno unico. Verifica anche residenza e titolo di soggiorno se richiesto.",
      label: "INPS · Circolare 45/2026 (PDF)",
      href: "https://www.inps.it/content/dam/inps-site/it/scorporati/circolari-e-messaggi/2026/04/Circolare_15234/Allegati/16714_Circolare-numero-45-del-10-04-2026.pdf#page=4",
    },
    {
      title: "Controlla la data dell’evento",
      detail: "Il termine ordinario è di 120 giorni dalla nascita o dall’ingresso in famiglia. Per gli eventi 2026 precedenti all’apertura del servizio il termine speciale era il 12 agosto 2026. Se i genitori non convivono, presenta la domanda il genitore che convive con il minore.",
      label: "INPS · Domanda e termini",
      href: "https://www.inps.it/it/it/dettaglio-scheda.it.schede-servizio-strumento.schede-servizi.bonus-nuovi-nati.html",
    },
  ],
  pv_bonus_sociale_1: [
    {
      title: "Soglie ISEE 2026",
      detail: "Per il disagio economico la soglia è 9.796 euro. Con almeno quattro figli a carico sale a 20.000 euro. Controlla anche i requisiti della fornitura, compresa l’intestazione per le utenze dirette.",
      label: "ARERA · Soglie in vigore nel 2026",
      href: "https://www.arera.it/comunicati-stampa/dettaglio/bonus-sociali-arera-alza-a-9796-euro-la-soglia-isee-per-laccesso-alle-agevolazioni-per-acqua-luce-gas-e-rifiuti",
    },
    {
      title: "Lo sconto non compare ancora?",
      detail: "Per le utenze dirette ARERA indica circa 3–4 mesi dall’attestazione ISEE per luce e gas e 6–7 mesi per l’acqua. Per il gas centralizzato controlla la posta e chiedi all’amministratore il PDR se richiesto.",
      label: "ARERA · Tempi e utenze condominiali",
      href: "https://www.arera.it/consumatori/bonus-sociale/bonus-sociale-per-disagio-economico/come-e-quando-si-ricevono",
    },
  ],
  pv_lettura_bolletta_1: [
    {
      title: "Quale prezzo confrontare",
      detail: "Per il gas separa la spesa per la vendita dalla rete e dagli oneri. Il prezzo medio dell’intera quota consumi comprende anche voci che non dipendono dall’offerta. Fai lo stesso controllo per la quota fissa.",
      label: "ARERA · Scontrino del gas",
      href: "https://www.arera.it/bolletta/bolletta-del-gas/lo-scontrino-dellenergia",
    },
    {
      title: "Se il totale non torna",
      detail: "Cerca ricalcoli e importi riferiti ad altri periodi. Per verificare quantità e prezzi unitari, apri gli elementi di dettaglio dal link o dal codice QR accanto allo scontrino oppure chiedili al venditore.",
      label: "ARERA · Struttura della bolletta elettrica",
      href: "https://www.arera.it/bolletta/bolletta-dellelettricita/come-e-fatta-la-bolletta",
    },
  ],
  pv_voltura_subentro_1: [
    {
      title: "Controlla ogni contatore",
      detail: "Se l’utenza è attiva e cambia l’intestatario, chiedi una voltura. Se il vecchio contratto è cessato e la fornitura è stata disattivata, chiedi un subentro. Un contatore mai attivato richiede un percorso diverso.",
      label: "Italgas · Esempio per la fornitura di gas",
      href: "https://www.italgas.it/clienti/differenza-tra-voltura-e-subentro/",
    },
    {
      title: "Prima di firmare",
      detail: "Per il gas verifica il PDR e lo stato della fornitura separatamente dalla luce. Chiedi al venditore di distinguere le spese della pratica dal prezzo del nuovo contratto e conserva le condizioni ricevute.",
      label: "ARERA · Operazioni sul gas",
      href: "https://www.arera.it/single-digital-gateway-gas",
    },
  ],
  pv_residenza_1: [
    {
      title: "Quando dichiarare il trasferimento",
      detail: "Presenta la dichiarazione entro 20 giorni dal trasferimento effettivo. Il Comune svolge poi le verifiche. Controlla sul sito del Comune di arrivo anche le indicazioni sui rifiuti e sulla TARI.",
      label: "Comune di Milano · Esempio di procedura locale",
      href: "https://www.comune.milano.it/servizi/anagrafe/cambio-di-residenza",
    },
    {
      title: "Se ti trasferisci con altri adulti",
      detail: "Ogni maggiorenne coinvolto deve convalidare la richiesta online con la propria identità digitale. Riapri «Le tue richieste» per verificare l’invio al Comune e conservare la copia della dichiarazione.",
      label: "ANPR · Convalida della domanda (PDF)",
      href: "https://public-anpr.github.io/anpr-docs-cittadino/src/docs/guide/guida_compilazione_cambio_residenza.pdf",
    },
  ],
  pv_certificati_1: [
    {
      title: "Il certificato serve davvero?",
      detail: "Se lo chiede una pubblica amministrazione o un gestore di servizi pubblici, verifica prima se puoi presentare una dichiarazione sostitutiva o se l’ente deve acquisire i dati direttamente.",
      label: "Funzione Pubblica · Autocertificazione",
      href: "https://www.funzionepubblica.gov.it/it/il-dipartimento/area-di-interesse/semplificazione/decertificazione-e-autocertificazione/",
    },
    {
      title: "Prima di pagare il bollo",
      detail: "Verifica l’uso richiesto dal destinatario. Se hai diritto all’esenzione, seleziona il motivo pertinente. Quando il bollo è dovuto, il servizio ANPR indirizza al pagamento tramite pagoPA.",
      label: "ANPR · Esenzione e pagamento del bollo (PDF)",
      href: "https://public-anpr.github.io/anpr-docs-cittadino/src/docs/guide/guida_richiesta_certificato.pdf#page=9",
    },
  ],
  pv_permesso_famiglia_1: [
    {
      title: "Primo rilascio o rinnovo?",
      detail: "Per il codice 13 prepara una copia dell’intero passaporto. Dopo un ricongiungimento il Modulo 1 si compila allo Sportello Unico. Al rinnovo serve anche la dichiarazione di sostentamento del familiare.",
      label: "Portale Immigrazione · Codice 13",
      href: "https://www.portaleimmigrazione.it/ITA/soggFamiglia.html",
    },
    {
      title: "Allo Sportello Amico",
      detail: "Consegna il kit in busta aperta, porta l’originale per identificarti e controlla i pagamenti richiesti per la tua pratica. Conserva la ricevuta con i codici di accesso e le indicazioni per la convocazione.",
      label: "Poste Italiane · Consegna del kit",
      href: "https://www.poste.it/guida-rilascio-e-rinnovo-permesso-di-soggiorno/",
    },
  ],
  pv_ricongiungimento_1: [
    {
      title: "Verifica il periodo di soggiorno",
      detail: "Di norma servono due anni di soggiorno legale e continuativo in Italia prima della richiesta. Sono previste eccezioni, tra cui il ricongiungimento con figli minori e i titolari di protezione internazionale.",
      label: "Prefettura di Chieti · Requisiti",
      href: "https://prefettura.interno.gov.it/it/prefetture/chieti/ricongiungimento-familiare",
    },
    {
      title: "Quali allegati valgono nel tuo caso",
      detail: "Il rapporto di parentela e il titolo di soggiorno incidono sui requisiti. Prima di procurarti gli atti, verifica con la Prefettura competente quali prove servono per reddito, alloggio e persone già ospitate. I moduli locali possono variare.",
      label: "Prefettura di Belluno · Casi ed eccezioni",
      href: "https://prefettura.interno.gov.it/it/prefetture/belluno/ricongiungimento-familiare",
    },
  ],
  pv_controllo_permesso_1: [
    {
      title: "Quale numero inserire",
      detail: "Sul servizio della Polizia usa il codice pratica di 10 caratteri oppure il numero di assicurata di 12 caratteri. Prendi il codice dalla ricevuta e inseriscilo solo sul sito ufficiale.",
      label: "Polizia di Stato · Ricerca della pratica",
      href: "https://questure.poliziadistato.it/stranieri/",
    },
    {
      title: "Se la ricerca non restituisce l’esito",
      detail: "Con la ricevuta postale puoi anche seguire la lavorazione sul Portale Immigrazione usando le credenziali riportate sulla ricevuta. In alternativa chiedi aiuto a un Comune o patronato abilitato.",
      label: "Portale Immigrazione · Assistenza",
      href: "https://www.portaleimmigrazione.it/ITA/faqTempiPermessoSogg.html",
    },
  ],
  pv_cittadinanza_residenza_1: [
    {
      title: "Scegli la categoria corretta",
      detail: "Per la residenza legale il periodo richiesto cambia secondo la categoria. Prima di pagare, controlla il caso previsto dall’articolo 9 e verifica con la Prefettura eventuali interruzioni nella tua storia anagrafica.",
      label: "Ministero dell’Interno · Categorie di residenza",
      href: "https://libertaciviliimmigrazione.dlci.interno.gov.it/temi/concessione-della-cittadinanza-italiana-residenza-sul-territorio-italiano-ai-sensi-dellart-9",
    },
    {
      title: "Come documentare l’italiano",
      detail: "Controlla se il titolo di studio che possiedi è ammesso, se serve una certificazione linguistica di livello almeno B1 o se puoi documentare un’esenzione. Chiedi alla Prefettura quali allegati accetta nel tuo caso.",
      label: "Prefettura di Milano · Requisiti linguistici",
      href: "https://prefettura.interno.gov.it/it/prefetture/milano/cittadinanza",
    },
  ],
};

export function guideChecks(edition: string) {
  return Object.hasOwn(checks, edition) ? checks[edition] : undefined;
}
