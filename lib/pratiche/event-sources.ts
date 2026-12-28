import { permitSources } from "./permit-sources.ts";

export const practiceSources = {
  ...permitSources,
  "rifiuti": [
    "ARERA",
    "https://www.arera.it/fileadmin/allegati/docs/22/TQRIF_Allegato_A_aggiornato.pdf"
  ],
  "tari": [
    "Comune di Torino",
    "https://www.comune.torino.it/argomenti/tasse-tributi/tari/domande-frequenti"
  ],
  "bologna": [
    "AUSL di Bologna",
    "https://www.ausl.bologna.it/guida-ai-servizi/prestazioni/50961"
  ],
  "regione": [
    "Regione Emilia-Romagna",
    "https://salute.regione.emilia-romagna.it/cure-primarie/medici-e-pediatri-di-famiglia"
  ],
  "torino": [
    "Comune di Torino",
    "https://www.comune.torino.it/servizi/dichiarare-nascita-un-figlio"
  ],
  "roma": [
    "Roma Capitale",
    "https://www.comune.roma.it/web/it/scheda-servizi.page?contentId=INF40771"
  ],
  "fisco": [
    "Agenzia delle Entrate",
    "https://www.agenziaentrate.gov.it/portale/richiesta-del-codice-fiscale-del-neonato-da-parte-dei-genitori"
  ],
  "naspi": [
    "INPS",
    "https://www.inps.it/it/it/dettaglio-scheda.it.schede-servizio-strumento.schede-servizi.50593.naspi-indennit-mensile-di-disoccupazione.html"
  ],
  "requisito": [
    "INPS",
    "https://www.inps.it/it/it/inps-comunica/notizie/dettaglio-news-page.news.2025.06.naspi-nuovo-requisito-contributivo.html"
  ],
  "discoll": [
    "INPS",
    "https://www.inps.it/it/it/dettaglio-scheda.it.schede-servizio-strumento.schede-servizi.dis-coll-indennit-mensile-di-disoccupazione-50183.dis-coll-indennit-mensile-di-disoccupazione.html"
  ],
  "lavoro": [
    "Ministero del Lavoro",
    "https://www.lavoro.gov.it/notizie/pagine/indicazioni-operative-siisl-beneficiari-naspi-discoll"
  ],
  "problemi": [
    "INPS",
    "https://www.inps.it/it/it/inps-comunica/notizie/dettaglio-news-page.news.2025.07.piattaforma-siisl-naspi-e-dis-coll-chiarimenti-per-gli-utenti.html"
  ]
} as const;
