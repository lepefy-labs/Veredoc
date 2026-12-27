# Guide per casa, famiglia e lavoro

Verifica editoriale del 27 dicembre 2026. Gli articoli divulgativi hanno orientato i casi pratici. Le istruzioni nelle guide rimandano agli enti competenti.

| Bisogno | Confronto | Decisione editoriale |
| --- | --- | --- |
| Trasloco | [Immobiliare.it](https://www.immobiliare.it/news/economia/tasse-imposte-e-normative/tari-trasloco-o-nuovo-affitto-la-comunicazione-al-comune-va-fatta-entro-90-giorni-ecco-le-nuove-regole-572213/) | Distinguere le due abitazioni e conservare le prove del rilascio. Il nuovo termine fiscale è stato riscontrato nell’[art. 28 del d.lgs. 147/2026](https://www.gazzettaufficiale.it/atto/serie_generale/caricaArticolo?art.codiceRedazionale=26G00168&art.dataPubblicazioneGazzetta=2026-08-11&art.flagTipoArticolo=0&art.idArticolo=28&art.idGruppo=7&art.idSottoArticolo=1&art.idSottoArticolo1=10&art.progressivo=0&art.versione=1). Per attivazione e cessazione del servizio si consultano anche gli articoli 6 e 10 del TQRIF. |
| Nascita | [Nostrofiglio](https://www.nostrofiglio.it/famiglia/papa/neonato-burocrazia-e-ultimi-giorni-di-ospedale) | Separare la registrazione dalla scelta del pediatra. Per il codice fiscale urgente si segue la procedura telematica descritta dall’Agenzia. Le indicazioni ASL sono locali. |
| Disoccupazione | [Elenco documenti del Patronato ACLI di Prato](https://prato.patronato.acli.it/wp-content/uploads/2024/10/Documenti-per-ASPI-e-NASDI-1.pdf#page=1) e [scheda DIS-COLL del Patronato ACLI](https://www.patronato.acli.it/i-nuovi-requisiti-della-indennita-di-disoccupazione-dis-coll/) | Preparare prima le informazioni sui redditi e sui rapporti di lavoro. La durata riportata nella vecchia scheda DIS-COLL è superata. Si usa il criterio attuale della [scheda INPS](https://www.inps.it/it/it/dettaglio-scheda.it.schede-servizio-strumento.schede-servizi.dis-coll-indennit-mensile-di-disoccupazione-50183.dis-coll-indennit-mensile-di-disoccupazione.html). |
| Attivazione digitale | [Money.it](https://www.money.it/siisl-cos-e-e-come-si-accede-guida-per-lavoratori-e-imprese) | Distinguere la pubblicazione del CV dalla firma del PAD e dagli impegni con il Centro per l’impiego. La guida riguarda chi percepisce NASpI o DIS-COLL. |

## Aggiornamenti e pubblicazione

I sette percorsi editoriali e le relative esercitazioni sono in `lib/pratiche/event-guides.ts`. I collegamenti in `event-sources.ts` identificano le pagine verificate. Per gli enti locali sono ammessi solo gli URL esatti. Il contenuto presentato dipende dalla versione pubblicata e dalla copertura delle fonti nel catalogo.

Il comando `node --experimental-strip-types scripts/event-guides-seed.mjs` rigenera il file SQL locale. Non si connette al database. Il file `supabase/seeds/pratiche_eventi_2026-12-27.sql` inserisce le sette pratiche, le revisioni e l’audit in un’unica operazione. Si applica una sola volta alla pubblicazione. Un conflitto di URL, slug o identificativo blocca il lotto senza sovrascrivere record. Per modifiche successive usare nuove versioni editoriali, preservando i titoli usati dalle checklist salvate.

Prima del rilascio verificare in particolare i termini e le eccezioni INPS, i collegamenti ai servizi locali e la coerenza tra seed e codice. Le procedure private salvate e la lista pubblica della guida restano separate.
