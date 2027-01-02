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

Il lettore usa solo HTTPS, origini esplicitamente autorizzate in `lib/cms/monitor/probe.ts` e indirizzi IPv4 pubblici verificati a ogni passaggio. Per nuovi host serve una revisione tecnica. Non usa cookie o sessioni degli utenti. Limiti per indirizzo di 6 MiB, 9 secondi e tre reindirizzamenti. Per HTML si confrontano testo normalizzato e indirizzi dei PDF del contenuto principale. Per i PDF si confrontano i byte, quindi anche una modifica di impaginazione può generare un avviso. Pagine dinamiche, blocchi automatici o accessi riservati possono richiedere verifica manuale. Nel database restano impronte, stato, date e, dalla migrazione 013, estratti testuali. I file originali non vengono conservati.

Ogni chiamata prenota al massimo otto indirizzi con `FOR UPDATE SKIP LOCKED` ed esegue al massimo due letture in parallelo. La prenotazione scade dopo tre minuti e i risultati tardivi vengono scartati. Controllo ordinario ogni 24 ore. Dopo un errore il processo riprova dopo una, sei e infine ogni 24 ore. Per destinazioni non autorizzate attende sette giorni. Con un’esecuzione ogni cinque minuti, la capacità teorica è 2.304 tentativi al giorno, inclusi i nuovi tentativi. Per aumentarla si può pianificare separatamente il processo dedicato, monitorando tempi, coda e limiti delle fonti.

## Revisione assistita

Applicare [013_editorial_review.sql](../supabase/migrations/013_editorial_review.sql) una sola volta dopo 012 e prima di aggiornare il processo di controllo. Le due colonne ereditano le restrizioni delle tabelle esistenti. La fonte conserva l’ultimo estratto leggibile relativo alla sua impronta. Ciascun riferimento mantiene quello disponibile alla pubblicazione o alla prima lettura corrispondente. Non è possibile recuperare retroattivamente testi precedenti. In caso di riferimento mancante controllare la fonte e ripubblicare solo dopo la verifica.

1. In Qualità editoriale aprire una guida con modifiche e scegliere la fonte da confrontare. La lettura non invoca il modello.
2. Confrontare prima e dopo con l’originale. Il sistema confronta i passaggi testuali distinti, senza ricostruire gli spostamenti o il numero di ripetizioni. Conserva fino a 48.000 caratteri per estratto, al massimo le prime 20 pagine dei PDF testuali, senza OCR. Mostra fino a otto passaggi per lato da 900 caratteri ciascuno. Rimozioni senza nuovo testo, letture fallite, più vecchie di 48 ore o senza riferimento richiedono controllo manuale.
3. Per una fonte alla volta, chiedere le proposte. Claude Haiku 5.5 riceve gli estratti mostrati, il titolo e fino a 30.000 caratteri di testi ed etichette della guida pubblicata. Sono esclusi bozze e documenti degli utenti. Servono ANTHROPIC_API_KEY e il limitatore della migrazione 004. Ogni richiesta può comportare costi. Limiti di 12 richieste per editor e 60 complessive per finestra di 24 ore. CMS_REVIEW_AI_ENABLED=false sospende la funzione lasciando il confronto manuale.
4. Verificare la citazione originale e la pertinenza. Il server ricontrolla revisione e impronta al termine della chiamata. Accetta fino a quattro proposte, con citazioni letterali e numeri presenti nel testo di partenza o nella citazione. Questi controlli non provano che la conclusione sia corretta. Sono modificabili descrizione, destinazione, alternativa e dettagli di documenti, passaggi e verifiche. Controllare manualmente anche percorsi, esempi e simulazioni.
5. Approvare o scartare ciascuna proposta. Se il campo è già cambiato, confrontarlo manualmente. Le proposte non vengono archiviate. Il testo approvato resta modificabile e si conserva solo salvando la bozza. Prima della pubblicazione ricontrollare tutte le fonti della guida e aggiornare la data. Il normale flusso di pubblicazione aggiorna i riferimenti per tutta la guida.

## Avvisi e rinnovi

Applicare una volta [016_editorial_alerts.sql](../supabase/migrations/016_editorial_alerts.sql) dopo le migrazioni da 011 a 013 e prima del rilascio. Le sette schede bonus entrano nel registro delle pubblicazioni con gli stessi URL del catalogo. Non copiare le risposte degli utenti nel CMS. Quando cambiano le fonti del catalogo occorre aggiornare anche i riferimenti registrati. Il test di migrazione verifica la corrispondenza.

La pagina `/cms/avvisi` mostra le pubblicazioni consentite, le scadenze in ora italiana, lo stato delle fonti, l’ultimo stato email dell’editor e gli ultimi 50 rinnovi. Per le guide la scadenza iniziale cade 90 giorni dopo la verifica. I bonus iniziano con la scadenza del 31 marzo 2027.

- Il job periodico process-analysis usa il tempo residuo dopo la risposta. Controlla gli avvisi anche se CMS_MONITOR_ENABLED è disattivato. In tal caso non ci saranno nuove letture automatiche. Il job dedicato editorial-sources esegue solo le letture.
- Brevo usa BREVO_API_KEY e l’indirizzo verificato degli account con CMS_GUIDE_EDITOR_IDS (o il precedente elenco PRATICHE_REVIEWER_IDS) e CMS_OPPORTUNITY_EDITOR_IDS, limitatamente ai rispettivi contenuti. CMS_ALERTS_ENABLED=false ferma solo queste email. Prima di attivare verificare gli elenchi e la configurazione del job. Al primo giro possono arrivare avvisi relativi a verifiche già arretrate.
- Il sistema seleziona la finestra corrente tra 30, 7 e 1 giorno, include il giorno di scadenza nell’ultimo avviso e segnala il superamento dal giorno successivo. Non recupera finestre più vecchie. Le variazioni sono deduplicate rispetto alle impronte della pubblicazione. Una differenza testuale richiede un controllo e non prova una modifica normativa.
- Un riepilogo per destinatario per ciclo, fino a due destinatari per chiamata, con le prime 20 voci e il collegamento al centro completo. Il registro EditorialDispatch impedisce ai processi concorrenti di inviare lo stesso evento. Rifiuti transitori ritentati dopo 30 minuti fino a cinque tentativi se ancora pertinenti. Timeout o invii interrotti sono incerti e non vengono ritentati automaticamente. Controllare i registri Brevo per il tag cms-alerts. L'accettazione non conferma la consegna.
- Aprire gli originali, confrontare gli estratti disponibili e chiedere eventualmente la revisione IA. Le proposte non rinnovano la validità. Correggere prima le informazioni inesatte. Per le guide usare l’editor, per le regole dei bonus intervenire nel codice. Non inserire dati personali nelle note.
- Per confermare la validità servono tutte le fonti lette con successo nelle ultime 48 ore, una nota e la conferma esplicita. Una lettura cambiata o una revisione concorrente invalida la conferma. La transazione aggiorna la sintesi e le basi di confronto e registra responsabile, evidenze e date in EditorialRenewal. Il nuovo termine è a 90 giorni da oggi e non può accorciare quello esistente. Per i bonus non si supera il 31 dicembre 2027 senza adeguare il catalogo agli anni successivi. La nuova pubblicazione di una guida sostituisce la sintesi con la propria data.
