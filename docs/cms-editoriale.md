# Centro editoriale Veredoc

La dashboard mostra il collegamento a `/cms` solo a chi ha accesso ad almeno un modulo. L'accesso editoriale funziona anche con Pratiche disattivate. Il sito pubblico conserva le regole del componente che presenta il contenuto. Per esempio, le guide pubbliche richiedono ancora PRATICHE_ENABLED.

## Aggiungere un modulo

1. Registrare un identificatore stabile in `lib/cms/modules.ts` con titolo, descrizione e variabile server dedicata agli utenti autorizzati. Per impostazione predefinita i nuovi moduli sono chiusi.
2. Creare la pagina protetta sotto `app/cms` con il proprio editor e il controllo `canEdit`. In `app/api/cms` configurare `editorialApi` con identificatore fisso, schema Zod, riepilogo, regole di pubblicazione e indirizzi riservati. Il client non sceglie il modulo nei dati inviati.
3. Per il sito usare `publishedRows` con lo stesso identificatore. Le chiavi composte separano gli indirizzi, le versioni e gli eventi dei diversi moduli. La cronologia conserva l’autore delle pubblicazioni. Evitare dati degli utenti nei contenuti.

Ogni nuovo tipo di contenuto richiede uno sviluppo iniziale. Le successive revisioni editoriali avvengono nel pannello.

## Attivazione iniziale

1. Verificare che su Supabase siano presenti le pratiche delle fasi precedenti, inclusa la versione 2 per il permesso di lavoro. Applicare una sola volta [011_editorial.sql](../supabase/migrations/011_editorial.sql), poi [editorial_26.sql](../supabase/seeds/editorial_26.sql). Usare una connessione amministrativa. Il secondo file contiene un blocco atomico che interrompe l’importazione in caso di collisione o di edizione mancante. Non esegue aggiornamenti di SavedChecklist, UserCase, scadenze o notifiche.
2. Verificare che la query seguente restituisca 26 guide e 78 simulazioni prima della prima pubblicazione. Il catalogo pubblico richiede anche lo stato pubblicato e le fonti valide della pratica collegata.
3. Configurare CMS_GUIDE_EDITOR_IDS con gli ID autorizzati separati da virgola. Se la variabile manca, solo il modulo guide eredita PRATICHE_REVIEWER_IDS. Se è presente ma vuota, nessun editor accede alle guide. Il permesso editoriale non abilita la revisione delle pratiche. Pubblicare il codice su main una volta. Senza migrazione continua a funzionare il catalogo precedente. Per l’editor occorre lo schema 011.
4. Con un revisore autenticato aprire /cms/guide. Verificare una bozza privata, le spunte di una lista esistente e la ricerca pubblica. Nessuna chiave di servizio va inserita nel browser.

```sql
SELECT count(*) AS guide, sum(jsonb_array_length(p.content->'simulations')) AS simulazioni
FROM "EditorialEntry" g
JOIN "EditorialPublication" p ON p.module=g.module AND p.slug=g.slug AND p.revision=g.live
WHERE g.module='guide' AND g.linked;
```

## Ciclo di pubblicazione

La redazione cerca per titolo o indirizzo. Per una guida nuova scegliere un indirizzo univoco. Dopo il primo salvataggio questo rimane stabile. Il modello include due controlli iniziali, una domanda con un approfondimento, tre esiti e tre schede interattive. Si possono usare i calcolatori disponibili. Un nuovo tipo di calcolo o di interazione richiede codice. Le guide nuove sono autonome e possono salvare liste nell’account. Non creano una pratica amministrativa con istruttoria.

Compilare la scheda, verificare gli indirizzi HTTPS, impostare la data effettiva di controllo e confrontare ciascun caso con le fonti. Le fonti devono rientrare negli indirizzi e domini ammessi in cms-schema.ts. Il revisore è responsabile della verifica del merito. L’anteprima è privata e usa i dati correnti senza creare deploy. Salvare la bozza, confermare la verifica e pubblicare. Una scheda già aperta va ricaricata. Ricerca, metadati, sitemap, assistente e checklist leggono la pubblicazione corrente. L'indicizzazione dei motori esterni ha tempi propri.

Ripristinare una pubblicazione tra le ultime 30 crea una bozza da controllare. Le versioni storiche rimangono nel database. Per annullare una modifica incompatibile con una checklist più recente, mantenere nella bozza i titoli già pubblicati e le risposte nella stessa posizione. Il ritiro rimuove la pagina dal catalogo senza cancellare i dati salvati. Le liste conservate tornano utilizzabili ripubblicando una versione compatibile. Le pratiche collegate continuano ad avere una revisione distinta nel pannello Pratiche. L’editor non modifica il flusso della pratica, i calcoli o le regole speciali del CAF e della residenza.

## Dati e prestazioni

La chiave edition identifica la checklist. La revisione editoriale cambia a ogni scrittura, anche per le bozze. Le scritture sono serializzate per guida in transazione e richiedono la revisione letta dal browser. Un conflitto restituisce 409. Copiare il testo non salvato prima di riaprire la guida. Lo storico di pubblicazione è separato dalla bozza. EditorialAudit registra autore e operazione. Le tre nuove tabelle hanno RLS attiva e non sono accessibili direttamente dai ruoli anon e authenticated.

La redazione usa pagine di 30 voci con cursore per slug. La homepage e i collegamenti caricano solo le schede richieste. La dashboard raggruppa le guide salvate in una lettura. Il catalogo pubblico e la ricerca in linguaggio naturale leggono ancora tutti i riepiloghi e verificano le pratiche collegate. Monitorare tempi e memoria all’aumentare del catalogo. Non sono stati eseguiti test di carico in produzione.

Il generatore locale `node scripts/editorial-seed.mjs` serve a riprodurre la fotografia iniziale in un database vuoto. Non rieseguire l’importazione per aggiornare i contenuti. Per le modifiche successive usare il CMS.
