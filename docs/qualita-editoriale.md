# Qualità editoriale

## Attivazione

Applicare una volta [012_editorial_quality.sql](../supabase/migrations/012_editorial_quality.sql) dopo la migrazione 011 e prima di distribuire il codice. Il blocco iniziale collega i contenuti correnti alle fonti senza scrivere nelle bozze, nelle versioni pubblicate o nelle checklist degli utenti. Con i dati di partenza della fase 33 si ottengono 110 associazioni, 93 indirizzi distinti e 26 guide. Le tabelle hanno RLS attiva e non sono accessibili direttamente dal client.

Il processo usa la chiamata n8n già prevista ogni cinque minuti a `POST /api/jobs/process-analysis`. Il controllo parte con `after` dopo la risposta, solo se rimane tempo sufficiente. Un errore del monitor non modifica l’esito delle analisi. Per eseguire un lotto separato è disponibile `POST /api/jobs/editorial-sources`. Entrambi richiedono l’autorizzazione Bearer con JOBS_SECRET. Non accettano indirizzi forniti dal chiamante. Per sospendere i controlli impostare `CMS_MONITOR_ENABLED=false` nell’ambiente del server.

Dopo il rilascio verificare il primo evento `cms.sources.checked`, la data dell’ultimo controllo e la diminuzione della coda in `/cms/qualita`. Se la coda non avanza verificare la pianificazione n8n, la migrazione e gli eventuali eventi `cms.sources.failed`. Il primo ciclo richiede almeno 12 lotti per le 93 fonti iniziali. Senza una chiamata periodica il monitor non si avvia.

## Lettura della dashboard

La pagina mostra solo i moduli consentiti al revisore. I contatori riguardano il modulo selezionato. La ricerca restringe l’elenco, ordinato per priorità, in pagine da 20 contenuti. Una pubblicazione appartiene a un solo stato, secondo la prima condizione applicabile.

| Stato | Condizione | Azione |
|---|---|---|
| Critici | HTTP 404 o 410, oppure tre errori consecutivi | Controllare il sito originale, eventuali blocchi agli accessi automatici e l’indirizzo aggiornato. |
| Fonti cambiate | Impronta corrente diversa dal riferimento della pubblicazione | Rileggere la fonte e confrontarla con testo, documenti, esempi e simulazioni. |
| Da rivedere | Fonte assente, errore, ultima lettura valida più vecchia di 48 ore o data di verifica mancante o più vecchia di 90 giorni | Verificare anche la copertura e la validità dei requisiti. |
| In attesa | Primo tentativo ancora da eseguire | Attendere il controllo. |
| Verificati | Verifica editoriale recente, fonti lette senza errori e nessuna variazione rilevata | Continuare il monitoraggio. |

Un primo download crea un riferimento tecnico. Non dimostra che il testo corrisponda alla normativa. Il confronto non interpreta scadenze legali e non riconosce le variazioni avvenute prima della prima lettura. Il monitor non modifica automaticamente fonti verificate, contenuti, pubblicazioni o dati personali. Se la fonte cambia, l’avviso rimane anche dopo altre letture identiche finché il revisore verifica e ripubblica, oppure finché la fonte torna al contenuto precedente. Il confronto è indipendente per ogni pubblicazione che cita lo stesso URL.

## Moduli, sicurezza e capacità

Ogni modulo CMS deve usare oggetti con `href` e `label` per i riferimenti pubblici, `summary.title` e `summary.reviewedOn` nel formato AAAA-MM-GG. La pagina del modulo deve accettare `?slug=` per l’apertura dall’elenco. Il trigger indicizza solo la versione online. Il ritiro rimuove le associazioni e gli URL privi di riferimenti non vengono più prenotati. L’indirizzo senza frammento viene condiviso tra guide e moduli, mantenendo i parametri della query. Non inserire URL con credenziali, token o dati personali nei contenuti.

Il lettore usa solo HTTPS, origini esplicitamente autorizzate in `lib/cms/monitor/probe.ts` e indirizzi IPv4 pubblici verificati a ogni passaggio. Per nuovi host serve una revisione tecnica. Non usa cookie o sessioni degli utenti. Limiti per indirizzo di 6 MiB, 9 secondi e tre reindirizzamenti. Per HTML si confrontano testo normalizzato e indirizzi dei PDF del contenuto principale. Per i PDF si confrontano i byte, quindi anche una modifica di impaginazione può generare un avviso. Pagine dinamiche, blocchi automatici o accessi riservati possono richiedere verifica manuale. Nel database restano impronte, stato e date, senza copia dei file scaricati.

Ogni chiamata prenota al massimo otto indirizzi con `FOR UPDATE SKIP LOCKED` ed esegue al massimo due letture in parallelo. La prenotazione scade dopo tre minuti e i risultati tardivi vengono scartati. Controllo ordinario ogni 24 ore. Dopo un errore il processo riprova dopo una, sei e infine ogni 24 ore. Per destinazioni non autorizzate attende sette giorni. Con un’esecuzione ogni cinque minuti, la capacità teorica è 2.304 tentativi al giorno, inclusi i nuovi tentativi. Per aumentarla si può pianificare separatamente il processo dedicato, monitorando tempi, coda e limiti delle fonti.
