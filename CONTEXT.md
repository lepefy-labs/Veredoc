# CONTEXT.md — Veredoc

> Fase 46. `/bonus` è pubblico e propone sette schede INPS e ARERA. Il profilo autenticato preseleziona i temi dal check-up. Il componente BenefitFinder usa le fasce ISEE e le età solo in memoria e le azzera al cambio di profilo. L’azione follow conserva solo il tema scelto, con controllo di revisione. La policy di fase 45 viene estesa in lettura senza perdere sospensioni. Gli esiti delle agevolazioni entrano nei conteggi aggregati già esistenti. Nessuna nuova migrazione o variabile. Il CMS Opportunità consente di consultare le fonti e sospendere o riordinare i suggerimenti. Regole e soglie restano nel codice. Per le date si usa la validità della singola scheda nel CMS con ripiego sui valori iniziali.

> Fase 47. Prima del rilascio applicare una volta la migrazione 016 dopo 013. Il centro `/cms/avvisi` usa le pubblicazioni attive e i ruoli esistenti di guide e bonus. Il job n8n process-analysis invia riepiloghi Brevo agli editor con indirizzo confermato. Disabilitare separatamente con CMS_ALERTS_ENABLED=false. La revisione IA resta facoltativa e condivide le quote delle guide. Il rinnovo manuale aggiorna la data nella sintesi pubblica e le letture di riferimento, senza cambiare versione, bozza o checklist. Ogni rinnovo dura 90 giorni, al massimo fino al 31 dicembre 2027 per le schede bonus che dipendono da anni DSU specifici. Le valutazioni scadute si sospendono, le guide rimangono online. Vedi docs/qualita-editoriale.md.

> Fase 45. Prima della pubblicazione applicare `supabase/migrations/015_opportunities.sql`. Check-up facoltativo su `/dashboard/opportunita` e riepilogo “Per te oggi”. Ogni AnalysisProfile dispone di una sola riga ProfileCheckup. Il motore deterministico in `lib/opportunities/engine.ts` usa solo scelte predefinite, liste, disponibilità delle guide e analisi dello stesso profilo. Nessun calcolo di spettanza, invio email o chiamata IA. Una nuova analisi caricata in un giorno successivo può riaprire un controllo concluso. Nascondere una voce la esclude fino alla rimozione dell’esito. L’API autenticata `POST /api/opportunities` verifica proprietario e revisione. Il reset e la cancellazione del profilo eliminano i dati del check-up. Esportazione inclusa nel profilo.
>
> Per abilitare la gestione `/cms/opportunita` impostare `CMS_OPPORTUNITY_EDITOR_IDS` con ID account separati da virgola. Senza configurazione l’accesso è chiuso e le regole predefinite sono operative. OpportunityPolicy controlla priorità e sospensione dei singoli temi. Il CMS conteggia l’ultimo esito volontario per profilo e tema negli ultimi 90 giorni civili italiani, solo se almeno cinque account distinti contribuiscono alla singola voce. Non misura conversioni o somme risparmiate. Un esito nuovo sostituisce il precedente. Gli esiti delle checklist e i saldi di fase 43 restano indipendenti.

> Fase 44. Applicare una sola volta `supabase/migrations/014_family_checklists.sql` prima della pubblicazione. Le liste esistenti passano al profilo principale dello stesso account, preservando stato, date e revisione. La transazione si interrompe se manca un profilo principale univoco per una lista. `/dashboard/famiglia` riutilizza AnalysisProfile, senza inviti o credenziali aggiuntive. Il filtro `?profilo=` è verificato rispetto all’account. I documenti portano con sé scadenze e registrazioni di risparmio, con riconferma dei confronti se cambia il profilo. Le guide senza parametro usano il profilo principale. Lo spostamento di una checklist è atomico e richiede la revisione corrente. L’email resta quella dell’account. Non ripristinare il vecchio codice di gestione liste dopo la creazione di liste per più profili.

> Fase 43. In `/dashboard/risparmi` la persona conferma sulla bolletta luce/gas una verifica contro il vecchio piano oppure un rimborso già ricevuto. Il PATCH autenticato `/api/savings` conserva in `Document.agenda.tracking` il riferimento, le impronte dei valori, il giorno e l’eventuale rimborso in centesimi. Date ed esiti restano indipendenti. Nessuna migrazione o nuova analisi IA. `lib/insights/realized.ts` ricalcola il saldo della sola vendita a consumi e durata equivalenti, include gli aumenti e separa rimborsi dichiarati e proiezioni di mercato. Esclude periodi sovrapposti nello stesso profilo e servizio, riferimenti eliminati o valori cambiati. Andamento cumulato per mese di fine periodo. La conferma dell’utente è necessaria perché il profilo non identifica la singola utenza né le condizioni future del piano precedente.

> Fase 42. La dashboard aggrega i prossimi passi in `lib/dashboard/goal-data.ts` e li ordina per giorno italiano in `lib/dashboard/goals.ts`. Una sola scheda per lista, pratica o documento nella vista Priorità. Le date proposte richiedono conferma. L’esito dichiarato non annulla le date salvate. Le pratiche online restano separate dalle liste delle guide. La sezione Risparmio valuta sul server l’ultimo periodo riconoscibile per profilo e tipo luce/gas, esclude periodi finali duplicati e mostra il confronto della fase 41 solo senza anomalie o dati mancanti. Il browser riceve i riepiloghi e i collegamenti, senza le offerte o le righe originali. Nessuna migrazione e nessuna nuova chiamata IA.

> Fase 41. Gli esempi pubblici e i report usano lo stesso confronto. L’impatto sul netto o sul totale è attribuito solo quando i due documenti quadrano. Il simulatore pubblico usa offerte inventate. Nei report luce e gas `lib/insights/savings.ts` confronta solo la vendita su 30 giorni e sospende le proiezioni per dati incoerenti, incompleti o scaduti. Il risparmio effettivo richiede verifica successiva. Il PATCH del documento salva l’esito dichiarato (`pending`, `clear`, `fixed`) nel campo facoltativo `Document.agenda.outcome`, separato da date e stato di completamento. Il salvataggio delle date preserva l’esito. Nessuna migrazione o nuova chiamata IA.

> Fase 38. La revisione in `/cms/guide/revisioni` filtra le bozze per priorità e segnala le fonti condivise con avvisi. I conteggi in `lib/cms/priorities.ts` riguardano la pagina corrente, fino a 30 bozze. Cambiare filtro azzera la selezione delle guide. Nessuna modifica al database.

> Fase 37. In `/cms/guide/revisioni` gli editor confrontano le bozze con le edizioni online, controllano le fonti e approvano fino a 30 aggiornamenti in una transazione. Prima pubblicazione e ripubblicazione dopo il ritiro restano nell’editor singolo. Le regole di `lib/cms/approvals.ts` e `lib/cms/validation.ts` richiedono le migrazioni 011–013 e il limitatore della 004 per il controllo su richiesta. Nessuna nuova migrazione. Vedi [procedura editoriale](docs/cms-editoriale.md#revisione-e-approvazione-delle-guide).

> [Audit delle 26 guide](docs/audit-guide-36.md). Il file supabase/seeds/editorial_audit_36.sql prepara bozze a partire dalla revisione 1 dopo la migrazione 013. Un conflitto annulla tutte le scritture. Le pubblicazioni e le date di verifica restano sotto il controllo degli editor. La checklist CAF usa le chiavi stabili in lib/pratiche/caf-checklist.ts.

> [Revisione assistita](docs/qualita-editoriale.md#revisione-assistita). Applicare 013 dopo 012 prima della distribuzione. Gli estratti monitorati restano nelle tabelle editoriali private. GET e POST /api/cms/guide/review confrontano i testi e permettono agli editor di richiedere proposte su una fonte cambiata alla volta. Solo l’approvazione esplicita inserisce il testo nella bozza locale. CMS_REVIEW_AI_ENABLED=false disattiva le chiamate IA.

> Fase 34. [Monitoraggio delle fonti](docs/qualita-editoriale.md) e dashboard di piattaforma `/cms/qualita`. Applicare 012 dopo 011. EditorialSource condivide i controlli tra moduli, EditorialReference conserva il confronto per singola pagina. Il processo periodico n8n esistente attiva un lotto dopo la risposta di process-analysis. Disponibile anche POST /api/jobs/editorial-sources con JOBS_SECRET. Il monitor non aggiorna KnowledgeSource e non pubblica contenuti.

> Fase 33. [CMS editoriale](docs/cms-editoriale.md) di piattaforma in `/cms`. Il registro `lib/cms/modules.ts` definisce i moduli e i permessi. Il primo modulo è `/cms/guide` con `CMS_GUIDE_EDITOR_IDS`. Solo per le guide, in assenza della variabile si usano i revisori Pratiche. Migrazione 011 e importazione iniziale `supabase/seeds/editorial_26.sql` da applicare insieme alla prima distribuzione. Dopo l’importazione la fonte editoriale è EditorialPublication, con chiave stabile della lista in EditorialEntry.edition. Le definizioni TypeScript restano per la compatibilità precedente e per riprodurre l’importazione. Non sostituire i titoli usati dalle spunte o riordinare le risposte già pubblicate. Le pratiche collegate conservano il controllo delle fonti.

> Fase 32. [Permessi di soggiorno](docs/permessi-soggiorno.md). Il catalogo passa da 21 a 26 guide e a 78 simulazioni. Le cinque nuove pratiche hanno 15 varianti di checklist in `lib/pratiche/permit-entries.ts`. Rigenerare con `node scripts/event-guides-seed.mjs --permessi`. Il file `supabase/seeds/pratiche_permessi_2026-12-28.sql` include lavoro v2 per nuove installazioni. Per passare dalla v1 già pubblicata usare solo `supabase/seeds/upgrade_permesso_lavoro_v2.sql`. Il confronto della fase 31 riguarda le 21 guide precedenti.

> Fase 31. [Confronto delle 21 guide](docs/verifica-guide-31.md). I documenti mantengono i titoli già usati dalle checklist salvate. Le nuove voci del permesso per famiglia sono filtrate da `guide-paths.ts`. I promemoria di CAF e patronati restano distinti dalle fonti ufficiali. Per le domande libere, aggiornare `lookupRevision` in `assistant-evidence.ts` quando cambia il lessico delle guide. Le date pertinenti e le corrispondenze dirette hanno precedenza nel riepilogo. La selezione IA usa ID espliciti e viene scartata per intero in caso di formato, numero o indici non validi. I log contengono solo il motivo del rifiuto e le metriche. Nessuna migrazione.

> Fase 30. L’assistente delle guide mostra il prossimo passo della checklist e cerca fino a tre estratti della versione pubblicata. I percorsi rimandano all’assistente della singola guida. In `lib/pratiche/assistant-evidence.ts` il browser traduce la domanda in categoria e indici del lessico editoriale. Il server ricostruisce i termini e rifiuta edizioni superate. Le schede iniziali hanno il proprio riferimento, gli altri estratti rimandano alla fonte principale. La verifica è editoriale e non viene ripetuta online a ogni richiesta. La ricerca lessicale può non riconoscere sinonimi o negazioni. Il prossimo passo viene calcolato sul dispositivo, separatamente dalla selezione IA. Nessuna nuova migrazione.

> I percorsi per cambio casa, nascita e perdita del lavoro sono guide pubbliche con slug riservati in `lib/pratiche/life-plans.ts`. Il piano usa SavedChecklist in modalità guide con edizione dedicata, salvataggio esplicito, date e promemoria della dashboard. Le risposte sono indici e le spunte identificano attività e voci di preparazione. Cambiare l’ordine delle risposte o gli identificativi richiede una nuova edizione o una conversione. Le guide collegate vengono mostrate solo se pubblicate.

> Le [sette guide per eventi della vita](docs/guide-eventi.md) estendono il catalogo con TARI, cambio medico, dichiarazione di nascita, codice fiscale e primo pediatra, NASpI, DIS-COLL e SIISL. I link dai piani, la ricerca e la sitemap dipendono dalla pubblicazione del seed `pratiche_eventi_2026-12-27.sql`. Ogni edizione offre tre casi, una checklist e due controlli con fonti distinte.

> Fase 40. Le guide organizzano lista, passaggi ed esito. Lo stato JSON delle checklist in `lib/pratiche/checklist-state.ts` accetta facoltativamente `outcome` (more, waiting, done) e `year` per la DSU ordinaria pv_isee_1. Nessuna migrazione. L’esito dichiarato è distinto dallo stato ufficiale e non modifica avvisi o scadenze. Il salvataggio esplicito nell’account conserva una lista per edizione e modalità. Per gli ospiti le spunte ISEE sono separate per anno, la chiave storica resta disponibile con “Anno da verificare”. Le priorità CAF cambiano solo l’ordine nella pagina, le risposte locali e l’esito temporaneo richiedono il salvataggio per il recupero. Il cambio di anno non aggiorna automaticamente gli esempi editoriali.

> Fase 39. Con Pratiche attivo, la home offre due ingressi per preparare documenti e capire le spese. Gli esempi sono pubblici, il caricamento personale richiede accesso. I suggerimenti di `GuideSearchForm` usano un vocabolario locale. Solo la ricerca inviata o il suggerimento scelto apre `/guide?q=`. In `lib/pratiche/search-intent.ts` e `guide-navigation.ts` le regole distinguono risparmio, difficoltà di pagamento, confronto offerte, utenze e cedolini. Le guide interne dipendono dal catalogo pubblico. Nessuna chiamata IA per la ricerca. Le 24 frasi dell’audit e 40 aggiuntive sono in `tests/intent-search.test.ts`.

> Fase 27. Home, guide e dashboard condividono gli stili in `app/globals.css`. Su mobile l’indice delle guide scorre in orizzontale e la navigazione dell’account resta in basso. Nella dashboard i filtri dello scadenzario compaiono solo in presenza di date salvate. Il test di layout in `e2e/pratiche.spec.ts` copre da 320 a 1280 px.

---

## Cos'è Veredoc

Veredoc aiuta a trovare guide e servizi ufficiali, preparare una pratica con una checklist e riprendere le attività salvate. L’analisi di bollette (luce, gas, internet) e buste paga resta accessibile da Documenti e direttamente da `/analyze`: l’utente carica PDF/JPG/PNG e la pipeline riconosce il tipo supportato.

- **Bollette:** totale e periodo, voci da verificare e confronto mercato per luce e gas.
- **Buste paga:** lettura strutturata, controlli deterministici di coerenza/anomalia, ferie/permessi/ROL, TFR e voci variabili quando esplicitamente presenti.
- **Profili di analisi:** uno stesso account può separare i documenti di persone, case/nuclei e attività diverse.
- **Confronto automatico** nel report e in Documenti per periodo effettivo, account, profilo, servizio e fornitore o datore di lavoro.
- **Trend multi-periodo:** da 3 documenti comparabili in poi Veredoc aggiunge una lettura del periodo usando fino alle 4 analisi più recenti.
- **PWA:** il frontend è installabile su dispositivi compatibili con manifest, icone dedicate, service worker e una UX mobile dedicata.

I controlli payroll e longitudinali sono segnali di coerenza e variazione. Non costituiscono certificazione fiscale, consulenza del lavoro o verifica legale.

## Stack tecnico

| Layer | Tecnologia |
|---|---|
| Framework | Next.js 16.2.9 App Router |
| UI | React 19.2.4 + Tailwind CSS 4 |
| Language | TypeScript 5 |
| ORM | Prisma 7.8.0 |
| Database | Supabase PostgreSQL |
| Storage | Supabase Storage |
| Auth | NextAuth 5 beta + bcryptjs |
| AI | Anthropic Claude Haiku 5.5 per le nuove analisi |
| Hosting | Vercel |
| CI | GitHub Actions |
| Scheduler | n8n |

---

## Modello profili

```text
User
  └── AnalysisProfile
        ├── label
        ├── kind: PERSON | HOUSEHOLD | BUSINESS
        ├── isDefault
        └── Document[]
```

Ogni `Document` conserva sia `userId` sia `profileId`.

Regole:
- ogni account ha un profilo default `Io`;
- la migrazione `002_analysis_profiles.sql` ha creato `Io` per gli account esistenti e assegnato i documenti preesistenti;
- un account può creare ulteriori profili senza raccogliere dati personali non necessari;
- un documento può essere spostato tra profili dello stesso account;
- una route di spostamento rifiuta profili appartenenti ad altri account;
- il profilo default viene usato per upload generici senza `profileId`;
- `/analyze` carica i profili dell'account, pre-seleziona il default e consente di scegliere esplicitamente per chi è il documento prima dell'upload;
- nell’archivio Documenti ogni profilo espone una CTA `Carica per <profilo>`;
- da `/account` un profilo si rinomina; si elimina solo se non è il default e non ha documenti attivi (i documenti già eliminati, righe anonime, passano al profilo default).

La relazione `Document.profile` usa `RESTRICT` in cancellazione: eliminare un profilo non deve cancellare implicitamente documenti.

---

## Architettura principale

```text
app/
  manifest.ts                       manifest PWA
  account/                          spazio account: email, password, piano, profili, notifiche, privacy
  verify-email/                     conferma email da link (verifica o cambio)
  arrivederci/                      conferma dopo l'eliminazione dell'account
  analisi/                          esempi pubblici bolletta e cedolino
  analyze/                          upload auto-detect, selezione profilo esplicita
  dashboard/                        Home autenticata: ricerca, attività e accesso ai documenti
    documenti/                      archivio: filtro profilo, storico e analisi
  api/
    account/password/               cambio password (richiede la password attuale, chiude le sessioni)
    account/email/                  richiesta cambio email (conferma dal nuovo indirizzo)
    account/verify-email/           conferma token (verifica/cambio) e reinvio verifica
    account/export/                 esportazione dati JSON
    account/delete/                 eliminazione account
    profiles/                       lista/creazione profili
    profiles/[id]/                  rinomina/eliminazione profilo
    documents/upload/               upload associato a profilo
    documents/[id]/profile/         spostamento documento tra profili
    documents/[id]/                 lettura/recovery/cancellazione
    documents/[id]/retry/           riprova manuale di un documento in ERROR
    documents/[id]/refresh-market/  refresh confronto mercato
    jobs/process-analysis/           recovery batch + recupero notifiche email
components/
  layout/MobileBottomNav.tsx        navigazione mobile autenticata
  pwa/PwaRegistration.tsx           registrazione service worker client-side
  pwa/PwaInstallCard.tsx            install prompt Android + istruzioni iOS
  FileUploader.tsx                  desktop drag/drop + mobile fotocamera/file picker
  ProfileManager.tsx
  ProfileSelector.tsx               selezione profilo prima dell'upload
  ProfileDashboard.tsx
  DocumentList.tsx
  PeriodComparison.tsx              confronto nel report e negli esempi pubblici
  HistoricalInsights.tsx
  BustaPagaReport.tsx               netto, verifiche e dati operativi payroll
lib/
  profiles/selection.ts
  insights/period.ts                parsing dei periodi italiani
  insights/series.ts                selezione dei periodi compatibili
  insights/compare.ts               confronto deterministico e riconciliazione in centesimi
  insights/history.ts
  insights/trends.ts                trend bollette + payroll intelligence v2
  parsers/bustapaga.ts              payroll-coherence-v2
  ai/
  jobs/
  notifications/                    outbox, dispatcher, template email, config
  email.ts                          servizio Brevo centralizzato
  security/                         job secret, ownership, redirect post-login
public/
  sw.js                             service worker PWA
  offline.html                      fallback offline statico e senza dati account
  pwa/                              icone installazione
prisma/schema.prisma
supabase/migrations/002_analysis_profiles.sql
supabase/migrations/003_notification_outbox.sql
supabase/rls.sql
```

---

## Percorsi pubblici e invio dei documenti

La guida cambio di residenza con edizione `pv_residenza_1` usa `lib/pratiche/residence-checklist.ts` per filtrare i cinque elementi editoriali (comuni, tre titoli alternativi, allegati). Mantiene le spunte per titolo nella chiave locale esistente, legge anche i vecchi array e non deduce il titolo. Cambiare casa selezionata riapre la verifica degli allegati. Le risposte irrisolte restano in stampa e impediscono il completamento. Promemoria locale e pratica autenticata restano separati.

La home e la ricerca portano a `/analisi?tipo=bolletta` o `/analisi?tipo=busta-paga`. Gli esempi sono dati di fantasia statici, senza caricamento o consumo della quota. `/analyze` resta protetta, anche per i collegamenti diretti ai report.

## Flusso upload

1. Utente autenticato.
2. `/analyze` carica i profili e risolve il profilo richiesto; un id assente o non valido ricade sul profilo default lato UI.
3. L'utente vede `Per chi è questo documento?` e può cambiare profilo prima dell'upload.
4. Su mobile l'utente può scegliere `Scatta foto` (fotocamera posteriore quando supportata) oppure `Scegli file`; su desktop resta disponibile drag & drop/file picker.
5. La selezione resta in memoria nel browser. Prima dell’invio entrambi i piani mostrano nome, profilo, dimensione e un’anteprima locale con zoom e navigazione per pagina. Il piano gratuito mostra l’originale. PRO prepara in locale una copia PDF con oscuramenti manuali facoltativi e mostra il PDF finale, anche per le foto. PDF.js usa il worker della versione installata, copiato in `public` da `scripts/prepare-pdf-worker.mjs` durante `dev` e `build`. L’invio è bloccato durante il caricamento e in caso di errore di anteprima. Le pagine vengono visualizzate su richiesta, senza obbligo di sfogliarle tutte. Solo «Invia e analizza» avvia il POST. In caso di esito incerto la UI richiede di verificare Documenti prima del reinvio. Piano e quota sono verificati sul server prima dello Storage.
6. File validato tramite magic bytes/MIME e limite 10 MB.
7. Il backend accetta `profileId` solo se appartiene allo stesso `userId`; senza id usa il profilo default.
8. Il documento nasce `PENDING` con `userId + profileId`.
9. Claude esegue auto-detection one-pass di luce/gas/internet/busta paga.
10. Il worker parte in `after()`; lifecycle, retry e recovery sono descritti in "Lifecycle analisi".
11. La pagina mostra `Documento ricevuto!` e continua il polling. Se le notifiche sono attive (vedi "Notifiche email transazionali") l'utente può lasciare la pagina e riceve un'email a risultato pronto; l'upload non invia email.

La cattura da fotocamera usa il normale input file del browser con `capture="environment"`: non richiede permessi persistenti, API native o nuova business logic. La validazione server-side esistente resta la fonte di verità.

---

## Lifecycle analisi

Codice: `lib/jobs/process-document-core.ts` (logica, testabile), `lib/jobs/process-document.ts` (adapter Prisma/Storage/AI), `lib/jobs/analysis-sql.ts` (SQL condizionato).

```text
PENDING ──claim──▶ PROCESSING ──▶ DONE                       estrazione valida (+ confronto mercato o "non_disponibile")
                      │      ├──▶ ERROR documento_non_supportato
                      │      ├──▶ PENDING (retry)             errore transitorio, tentativi < 3
                      │      └──▶ ERROR <codice>              errore definitivo o 3° tentativo fallito
                      └─ lease scaduto (6 min) ──▶ recovery: nuovo claim, oppure ERROR attempts_exhausted
ERROR ──POST /api/documents/[id]/retry──▶ PENDING             solo proprietario, max 2, non per documenti non supportati
```

`DONE` è terminale per il worker: nessuna transizione verso `PENDING`/`PROCESSING`. Il confronto mercato dei documenti `DONE` viene aggiornato solo da `refresh-market(-rates)`.

### Lease

- Stato del job in `analysis._job`: `attempts`, `leaseId`, `phase`, `extracted`, `manualRetries`, `lastError`, `lastErrorCode`. Nessuna migrazione.
- Il claim è un singolo `UPDATE` atomico condizionato su stato, `attempts` attesi e scadenza del lease calcolata con `now()` del DB.
- Ogni scrittura del worker è condizionata su `status = PROCESSING`, `deletedAt IS NULL` e `analysis._job.leaseId` = token del worker.
- **Non usare `updatedAt` come compare-and-swap**: il trigger `Document_updatedAt_trigger` (`001_schema.sql`) lo riscrive a `NOW()` con microsecondi a ogni UPDATE. Fino al 2026-10-10 il lease usava `updatedAt`: ogni `complete`/`markFailure` aggiornava zero righe in silenzio e nessun documento poteva arrivare a `DONE` (ultimo DONE creato il 2026-07-03).
- Un aggiornamento a zero righe non è mai un successo: il worker rilegge il documento e registra `analysis.lease_lost` (`document_deleted`, `already_final`, `lease_taken`) oppure `analysis.persistence_unconfirmed` (caso inatteso, livello error).

### Fasi e retry

1. Download Storage → validazione magic bytes → Claude (timeout 110 s, 1 retry SDK).
2. Validazione runtime dell'output AI.
3. **Checkpoint**: estrazione validata salvata in `rawExtracted` con `_job.extracted = true`. I tentativi successivi la riutilizzano senza richiamare Claude.
4. Arricchimento: confronto mercato (bollette) o verifica deterministica (buste paga).
5. Persistenza finale `DONE`.

Massimo 3 tentativi automatici. Retry: errori Storage, provider AI, output AI non valido, verifica payroll, persistenza. Definitivi subito: file non valido, documento non supportato. Un errore del confronto mercato non invalida l'estrazione: il documento va in `DONE` con `confronto_mercato: null` e `confronto_mercato_stato: "non_disponibile"`; il job notturno lo ricalcola.

### Serverless e recovery

- `after()` vive al massimo `maxDuration` della route (300 s, Vercel Hobby + Fluid Compute, regione lhr1 Londra, la stessa del database Supabase eu-west-2). Può essere interrotto: per questo il lease (6 min) supera la durata massima e il recovery è indipendente dalla richiesta originale.
- Trigger del worker: upload (`after()`), `GET /api/documents/[id]` quando il documento è `PENDING` o con lease scaduto, retry manuale, job `POST /api/jobs/process-analysis`.
- Il job di recovery esegue anche, prima delle analisi, il recupero delle notifiche email (vedi "Notifiche email transazionali").
- Job di recovery: max 20 candidati, max 10 elaborazioni, nessuna nuova elaborazione dopo 60 s; chiude in `ERROR` i documenti con tentativi esauriti. Protetto da `JOBS_SECRET`.
- Scheduler: workflow n8n `scripts/n8n/analysis-recovery.workflow.json` ogni 5 minuti (istruzioni in `scripts/README-n8n.md`). Le esecuzioni a intervalli di 5 minuti sono state confermate nei log Vercel di produzione il 2026-11-18.

### Ciclo di analisi

Un ciclo comprende l'upload (ciclo `0`) e ogni riprova manuale (ciclo = `_job.manualRetries`); i retry automatici restano nello stesso ciclo. La riprova manuale salva `_job.cycleStartedAt`; per il ciclo `0` l'inizio è `createdAt`. Il ciclo identifica le notifiche (`eventKey`).

### UX stati

Dashboard: `In coda`, `Analisi in corso`, `Completato`, `Errore analisi`. Dettaglio: coda, analisi in corso, nuovo tentativo automatico (n di 3), messaggio dopo 90 s, polling 3 s per 2 minuti poi 10 s, stop dopo 10 minuti con `Controlla di nuovo`. In `ERROR` il proprietario può usare `Riprova l'analisi` (nessun nuovo documento, nessun consumo di quota). I documenti legacy `AWAITING_CONFIRMATION` non mostrano più uno spinner infinito.

### Eventi di log

`analysis.queued`, `analysis.claimed`, `analysis.recovered`, `storage.document_download_completed`, `ai.analysis_completed`, `analysis.validation_completed`, `analysis.extraction_reused`, `analysis.enrichment_completed`, `analysis.enrichment_failed`, `analysis.completed`, `analysis.unsupported`, `analysis.retry_scheduled`, `analysis.failed`, `analysis.attempts_exhausted`, `analysis.lease_lost`, `analysis.persistence_unconfirmed`, `analysis.worker_crashed`, `analysis.manual_retry`, `job.process_analysis.completed`.

Notifiche: `notification.sent`, `notification.retry_scheduled`, `notification.cancelled`, `notification.failed`, `notification.lease_recovered`, `notification.lease_lost`, `notification.dispatch_crashed`, `notification.inline_dispatch`, `notification.inline_dispatch_failed`, `job.process_notifications.completed|failed` (passo notifiche del job di recovery). Contengono `notificationId`, `documentId`, `eventType`, `attempt`, `errorCode`: mai indirizzi email o testo delle email.

Ogni evento del worker contiene `documentId` e `attempt`; gli errori `phase`, `errorCode`, `retryable`. Non vengono registrati contenuti del documento, testo AI o segreti (anche i `SyntaxError` di parsing JSON sono sostituiti da un messaggio generico).

### Diagnosi di un documento bloccato

1. Vercel Logs (Hobby: retention 1 ora) → cerca il `documentId`: l'ultimo evento indica la fase.
2. Supabase SQL editor (sola lettura):
   ```sql
   select id, status, "updatedAt", analysis->'_job' as job, "rawExtracted" is not null as has_extraction
   from "Document" where id = '<id>';
   ```
3. Interpretazione: `PROCESSING` con `updatedAt` recente = in lavorazione; `PROCESSING` oltre 6 minuti = worker interrotto, recuperabile; `PENDING` con `attempts > 0` = retry in attesa; `ERROR` con `error = attempts_exhausted` o altro codice = definitivo; `_job.extracted = true` = estrazione già salvata, il recovery non richiama Claude.

### Recupero manuale sicuro

Non modificare righe a mano. Chiamare il job (idempotente, claim atomico):

```bash
curl -X POST https://www.veredoc.it/api/jobs/process-analysis -H "Authorization: Bearer $JOBS_SECRET"
```

In alternativa il proprietario apre il documento: la `GET` avvia il recovery. Per un documento in `ERROR`: `Riprova l'analisi` dalla UI.

---

## Notifiche email transazionali

Obiettivo: l'utente può lasciare la pagina dopo l'upload e viene avvisato via email. Le notifiche sono solo di servizio (nessun tracking o marketing) e non influiscono mai sull'analisi.

### Eventi

| Evento | Quando | Oggetto | CTA |
|---|---|---|---|
| `ANALYSIS_DELAYED` | documento ancora `PENDING`/`PROCESSING` ≥ soglia (default 60 s) dall'inizio del ciclo; max 1 per ciclo; solo cicli iniziati da < 30 min | Stiamo ancora analizzando il tuo documento | Segui lo stato dell'analisi |
| `ANALYSIS_COMPLETED` | transizione a `DONE` | La tua analisi è pronta! | Visualizza la tua analisi |
| `ANALYSIS_FAILED` | transizione definitiva a `ERROR` (errore definitivo, tentativi esauriti, documento non supportato); mai sui retry transitori | Non siamo riusciti a completare la tua analisi | Torna al documento |

Nessuna email all'upload. CTA → `<APP_BASE_URL>/analyze?id=<documentId>`: senza sessione il middleware reindirizza a `/login?callbackUrl=…` e dopo il login l'utente torna al report (`lib/security/redirect.ts` accetta solo percorsi interni `/analyze` e `/dashboard`). Nessun token nei link: valgono i normali controlli di ownership.

### Transactional outbox

Tabella `NotificationOutbox` (`003_notification_outbox.sql`): `id` (UUID v4, usato come idempotencyKey Brevo), `userId`, `documentId`, `eventType`, `eventKey` UNIQUE (`<evento>:<documentId>:<ciclo>`), `analysisCycle`, `status` (`PENDING`, `SENDING`, `SENT`, `FAILED`, `CANCELLED`), `attempts`, `nextAttemptAt`, `leaseId`, `leaseExpiresAt`, `lastSendStartedAt`, `ambiguousSince`, `sentAt`, `lastErrorCode`, `providerMessageId`. L'indirizzo email non viene copiato: è letto da `User` al momento dell'invio. Cascade su utente/documento; RLS attiva senza policy (solo server).

- `ANALYSIS_COMPLETED`/`ANALYSIS_FAILED` sono inseriti nella **stessa istruzione SQL** della transizione del documento (`withOutboxEventSql`: CTE `UPDATE … RETURNING` + `INSERT … ON CONFLICT DO NOTHING`). Lease perso → nessuna transizione e nessun evento. Documenti caricati da oltre 48 ore (ciclo 0) chiusi dal recovery non generano email: nessuna notifica retroattiva.
- `ANALYSIS_DELAYED` è accodato dal job con un unico `INSERT … SELECT` idempotente.

### Dispatcher

Codice: `lib/notifications/dispatcher-core.ts` (logica), `dispatcher.ts` (adapter Prisma/Brevo), `notification-sql.ts`.

1. Claim atomico a batch (20 righe, `FOR UPDATE SKIP LOCKED`), lease 3 min con token, concorrenza 4.
2. Ricontrollo immediatamente prima dell'invio: documento esistente e non eliminato, stato coerente con l'evento (`DELAYED` solo se ancora in elaborazione, `COMPLETED` solo `DONE`, `FAILED` solo `ERROR`), stesso ciclo, email valida. Altrimenti `CANCELLED` con motivo.
3. Invio con `idempotencyKey = id riga`; esito registrato con scritture condizionate al lease.
4. Errori: `429`/`401`/`403` → retry con backoff (1, 2, 5, 10, 30, 60, 120 min; un 429 rimanda il resto del batch); altri `4xx` → `FAILED`; timeout, rete, `5xx` → **ambigui**: retry dopo 60 s con la stessa chiave; max 8 tentativi.
5. Lease scaduto → la riga torna reclamabile; se l'invio era già partito (`lastSendStartedAt`) l'esito è trattato come ambiguo.

Nessuno scheduler dedicato: le email partono chiamando Brevo direttamente dal server.

- **Completamento / errore definitivo:** subito dopo il worker, in `processDocumentAnalysisAndNotify` (upload, GET documento, retry manuale e job di recovery), solo per il documento appena chiuso.
- **Avviso di attesa:** all'upload e alla riprova manuale un timer (`lib/notifications/delayed-notice.ts`) parte nello stesso `after()` del worker (`maxDuration` 300 s). Allo scadere della soglia (+1 s) accoda l'avviso per quel documento, solo se ancora `PENDING`/`PROCESSING` (verifica SQL), e lo invia. Analisi conclusa prima della soglia → timer annullato. Worker terminato con retry in coda → si attende comunque la soglia.
- **Recupero:** `POST /api/jobs/process-analysis` (n8n ogni 5 minuti, `JOBS_SECRET`), prima delle analisi, accoda gli avvisi di attesa persi (funzione interrotta, cicli iniziati da < 30 min), ritenta gli invii dovuti (batch 10) ed elimina le righe chiuse da oltre 90 giorni. Il risultato è nel campo `notifications` della risposta (solo contatori). Senza questo workflow attivo i retry dopo un errore Brevo o un'interruzione restano in coda.

### Idempotenza Brevo e limiti

Brevo accetta `headers.idempotencyKey` (UUID) su `/v3/smtp/email` e rifiuta una seconda richiesta con la stessa chiave (`duplicate_parameter`, trattato come `SENT` deduplicato). La validità della chiave è documentata tra 15 e 30 minuti. Strategia: i retry ambigui avvengono solo entro **10 minuti** dal primo esito ambiguo; oltre, la riga va in `FAILED` con `delivery_unconfirmed` senza reinviare. Garanzia risultante: nessun duplicato logico (vincolo UNIQUE) e nessun doppio invio fisico entro la finestra; nel raro caso di esito ambiguo non risolto si preferisce una email mancata a un duplicato.

### Servizio email

`lib/email.ts`: `sendTransactionalEmail` (unico punto HTTP verso Brevo; timeout 10 s; `textContent`; classificazione esiti; `messageId`). Mittente `Veredoc <noreply@veredoc.it>`. Il reset password usa lo stesso servizio con contenuto invariato. I log non contengono indirizzi, contenuti o corpi di risposta del provider.

### Template

`lib/notifications/templates.ts`: HTML a tabelle con CSS inline, max 600 px, wordmark testuale, riquadro tipo documento + stato, CTA, nota sicurezza, footer di servizio; variante testo. Solo categorie generiche (`Bolletta luce/gas/internet`, `Busta paga`, `Documento`; prima del completamento sempre `Documento`). Nessun dato estratto, importo, nominativo, codice fiscale, POD, indirizzo o nome file.

### UX

Durante l'attesa `AnalysisResult` mostra `Documento ricevuto! Stiamo elaborando la tua analisi.` e continua il polling. Il messaggio promette l'email solo se `emailNotification` (da `GET /api/documents/[id]` e dall'upload) è `true`: notifiche attive, `BREVO_API_KEY` presente e email dell'account valida; altrimenti rimanda alla dashboard.

### Configurazione e attivazione

| Variabile | Default | Note |
|---|---|---|
| `NOTIFICATIONS_ENABLED` | `false` | interruttore principale; con `false` nessuna lettura/scrittura della tabella |
| `NOTIFICATION_DELAYED_ENABLED` | `true` | avviso di attesa prolungata |
| `NOTIFICATION_DELAYED_THRESHOLD_SECONDS` | `60` | ammessi 15–900 |
| `APP_BASE_URL` | `NEXTAUTH_URL` se https, poi `https://www.veredoc.it` | base dei link email; mai dagli header |
| `BREVO_API_KEY` | — | richiesta per l'invio |

Attivazione: (1) eseguire `003_notification_outbox.sql` nel Supabase SQL Editor; (2) `NOTIFICATIONS_ENABLED=true` su Vercel e redeploy; (3) per i retry, assicurarsi che il workflow n8n di recovery `scripts/n8n/analysis-recovery.workflow.json` sia attivo. Rollback: `NOTIFICATIONS_ENABLED=false`, poi eventualmente i `DROP` indicati nella migrazione.

Diagnosi: `select status, "lastErrorCode", count(*) from "NotificationOutbox" group by 1, 2;`

---

## Storico longitudinale

### Confronto tra periodi

Il GET autenticato `/api/documents/[id]` per un documento DONE include `comparison`, ricalcolato alla lettura senza nuove estrazioni, chiamate AI, persistenza o uso di quota. In caso di errore dello storico il report rimane consultabile. Il browser riceve i risultati dei confronti e i riferimenti per la navigazione, senza file o analisi complete degli altri documenti. Le risposte sono private e non memorizzabili nella cache HTTP.

`lib/dashboard/documents.ts` legge i soli campi di selezione delle analisi concluse e non eliminate dell’account. Per il report applica anche i vincoli di profilo e tipo. `lib/insights/period.ts` interpreta mesi e intervalli espliciti. `series.ts` ordina i periodi e richiede stesso profilo, tipo, servizio e nome del fornitore o datore normalizzato per maiuscole e spazi. Esclude periodi illeggibili, sovrapposti o ambigui e non ripiega sulle date di caricamento. L’utente deve separare persone e utenze omonime in profili distinti. Si caricano i dettagli dei soli periodi selezionati. Un report può avere fino a tre precedenti e un link al periodo più recente per i caricamenti fuori ordine. Archivio e trend riusano la serie più recente confrontabile per tipo e profilo.

`compare.ts` calcola in centesimi la variazione del totale o del netto. Le spiegazioni distinguono le voci che ricostruiscono entrambi i totali dalle variazioni parziali, senza sommare di nuovo componenti già incluse nei totali. Le righe abbinate per nome e verso sono aggregate. Una voce assente non viene trattata come zero. Per luce e gas si confrontano consumi e prezzo solo con unità compatibili. Si separano quantità e tariffa solo quando i prodotti ricostruiscono entrambe le quote variabili. I valori su periodi di durata diversa sono accompagnati dalle medie giornaliere se disponibili. Gli esempi pubblici usano gli stessi calcoli su dati fittizi.

### Trend multi-periodo

`lib/insights/trends.ts` entra in gioco quando esistono almeno 3 documenti comparabili dello stesso tipo. Usa fino alle 4 analisi più recenti e confronta il documento più recente con l'inizio della finestra osservata.

Per le bollette considera quando disponibili spesa totale, prezzo unitario e consumi.

Per le buste paga considera ora, quando i campi sono realmente disponibili:
- netto e lordo;
- variazione assoluta del TFR progressivo;
- residui ferie, permessi, ROL ed ex festività;
- nuove voci variabili e voci non più presenti negli `eventi_periodo`.

I saldi assenza vengono confrontati solo se tipo e unità coincidono tra i documenti: Veredoc non converte ore in giorni né mescola unità eterogenee. La comparsa/scomparsa di una voce è trattata come informazione di contesto e non come prova della causa di una variazione retributiva.

Il motore trend applica anche un filtro `profileId` interno. L’archivio può essere filtrata con chip `Tutti` / singolo profilo e nasconde insieme documenti e storico degli altri profili.

---

## Product intelligence

### Bollette

Il riepilogo in `BollettaReport.tsx` parte dal totale al centesimo e dal periodo. `lib/parsers/bill-summary.ts` limita le stime ai confronti luce e gas aggiornati con quote note, offerte valide, stima affidabile e dati sufficienti per la media. Il report cedolino evidenzia il netto e le segnalazioni, con i controlli secondari espandibili. Il confronto tra periodi è distinto dalle stime sulle offerte di mercato.

Offerte nel confronto (`lib/parsers/market-offers.ts`): il confronto include offerte nel periodo di validità e nell'ultimo snapshot della categoria. La finestra di 12 ore rimane compatibile con le righe storiche importate una alla volta. I nuovi snapshot assegnano a tutte le offerte la stessa data del file ARERA. Il confronto salva `offerte_aggiornate_al`. Il report mostra la data e avvisa quando manca, supera i sette giorni o contiene offerte scadute. In questi casi la sintesi per luce e gas invita ad aggiornare il confronto prima di usare le stime. Il ricalcolo usa il job `refresh-market-rates` o il pulsante `Aggiorna confronto mercato`.

Scraping tariffe (`/api/jobs/scrape-market-rates`, workflow n8n `Veredoc — Nightly Market Rates`): scarica il file recente per luce e gas con fallback ScraperAPI e limite di tempo per categoria. Deduplica le offerte e pubblica ogni categoria in una transazione serializzata, con un upsert collettivo. Uno snapshot più vecchio non sostituisce quello già presente. Le collisioni tra categorie sulla chiave storica `provider + planName` sono conteggiate senza cambiare categoria alle offerte. Se uno snapshot fallisce, è vuoto o troppo vecchio, la route risponde 502 e restituisce l'ultimo snapshot noto per ciascuna categoria. I log `job.scrape_market_rates.luce` e `job.scrape_market_rates.gas` attivano gli avvisi operativi quando `OPS_ALERT_EMAIL` è configurata.

### Buste paga — payroll intelligence v2

Il payload payroll resta backward-compatible e aggiunge campi opzionali/normalizzati:

```text
tfr_progressivo
saldi_assenze[]
  tipo: ferie | permessi | rol | ex_festivita | altro
  maturato | goduto | residuo | unita
eventi_periodo[]
  tipo: straordinario | premio | assenza | malattia | ferie | permesso | altro
  descrizione | quantita | unita | importo
```

Regole di estrazione:
- Claude deve usare solo valori esplicitamente visibili sul cedolino;
- non converte ore/giorni;
- non ricostruisce TFR, saldi o quantità mancanti;
- array vuoti e `null` sono preferiti a stime.

`payroll-coherence-v2` mantiene quadratura netto, imponibili, contributi, IRPEF e controlli sui valori negativi, e aggiunge:
- segnalazione prudente di saldi ferie/permessi negativi;
- segnalazione di TFR progressivo negativo o sospetto;
- acquisizione informativa di saldi ed eventi del periodo.

`BustaPagaReport.tsx` mostra una sezione `Cosa è successo questo mese` solo quando questi dati sono realmente disponibili.

Lo storico multi-periodo utilizza gli stessi campi opzionali senza inventare dati: TFR, saldi ed eventi entrano nel trend solo quando sono confrontabili. Le nuove/scomparse voci servono come contesto e non vengono presentate come causalità certa.

Per JPEG e PNG il provider Anthropic usa `lib/ai/photo.ts` e Sharp per stimare l’inclinazione delle righe. Se la stima è affidabile raddrizza in memoria la copia destinata al modello. Se il segnale è debole, l’immagine supera i limiti o la trasformazione fallisce, invia l’originale. Nelle foto verticali adatte il provider affianca alla pagina un dettaglio orizzontale della zona centrale in scala di grigi. Le immagini sono elaborate in memoria e incluse nella stessa richiesta. Il dettaglio può aumentare i token di ingresso. PDF e testo seguono il percorso diretto. In modalità testo oscurato entrambe le immagini sono escluse.

Il validatore conserva i dati parziali. Gli importi principali assenti o non numerici diventano null, i testi mancanti restano vuoti e le righe senza nome o importo vengono escluse e conteggiate in `righe_incomplete`. Tipi incompatibili e risposte prive di dati utilizzabili restano errori. Se la quadratura del netto supera la tolleranza del controllo, lo storico e i confronti escludono il cedolino. Le stime di mercato richiedono anche unità compatibili, durata non contraddittoria, consumo mensile e quota fissa nota.

Nel report privato `ResultHeadline` e `ReviewExtraction` condividono il riepilogo di `lib/ai/report-review.ts`. Il riepilogo distingue importi incerti, valori mancanti, righe escluse e controlli del cedolino. Ogni segnalazione su un campo modificabile apre la correzione relativa. Lo scostamento tra netto indicato e competenze meno trattenute appare solo con tre importi utilizzabili e oltre la tolleranza di `netCheck`. Il valore calcolato serve solo a spiegare la differenza e non viene inserito nel modulo.

`lib/ai/read-lines.ts` riconosce alcune righe incollate nel browser e propone valori singoli. Solo le correzioni scelte passano al PATCH autenticato di `/api/documents/[id]` sul proprio documento DONE. `lib/ai/review.ts` limita campi e formati. `analysis` contiene i valori aggiornati, i nomi dei campi modificati in `correzioni` e i controlli ricalcolati. `rawExtracted` conserva la prima estrazione validata. Il server verifica la versione vista dal client e condiziona la scrittura al JSON analysis letto, allo stato e all’assenza di cancellazione. Entrambi i refresh mercato preservano i valori corretti e verificano il JSON prima della scrittura.

Il controllo in `lib/ai/amounts.ts` usa le intestazioni della coppia di totali mensili, in entrambi gli ordini. Uno scambio richiede la corrispondenza esatta con il netto stampato. Per completare INPS dipendente e IRPEF netta servono una riga esplicita univoca e la quadratura al centesimo. Per le foto il prompt richiede anche riscontri con etichetta e importo. I riscontri sono transitori. Una riga univoca consente di completare il lordo mensile o la quota fissa del periodo. L’INPS confuso con un valore fiscale superiore alle trattenute richiede anche la somma esatta delle trattenute stampate. Le letture discordanti escluse sono indicate in `campi_ambigui`. Un conflitto sui totali blocca anche i confronti nello storico fino alla correzione. Una quota fissa di vendita dubbia rispetto al trasporto invalida anche la quota mensile. La revisione elimina la singola segnalazione al salvataggio di un valore utilizzabile. È anche possibile confermare esplicitamente l’assenza di scadenza.

Per le nuove estrazioni, `lib/ai/bill-evidence.ts` usa le trascrizioni temporanee delle righe di vendita gas e delle date. La data deve coincidere con quella di pagamento della fattura corrente, senza conflitti con altre date. Le scadenze storiche prive di riscontro restano da confermare nel report. Per il gas, prezzo di vendita per Smc e quota fissa del periodo devono essere separati dalla rete e coerenti con gli importi stampati. La stima su 30 giorni si ricalcola dai valori validati. L’arricchimento e la vista delle offerte, anche salvate, richiedono `vendita_gas_verificata` o la conferma manuale di entrambi i campi. I riscontri provengono dallo stesso modello e non costituiscono un secondo OCR indipendente.

Sul cedolino le righe facoltative non valide sono escluse e conteggiate in `righe_incomplete`. I totali indipendenti restano disponibili. Le trattenute fiscali e previdenziali incompatibili con i totali passano in revisione. Per sostituire un importo fiscale fuori colonna sono necessarie una voce esplicita, la quadratura del netto e quella di tutte le trattenute.

I test sintetici coprono validazione, errori, calcoli e correzioni. [La verifica su estratti pubblici](docs/extraction-check.md) copre la lettura testuale deterministica su cinque estratti selezionati. Lo stesso protocollo documenta separatamente le prove del modello su quattro facsimili in PDF e JPEG simulato. La precisione sui documenti reali integrali resta da misurare. Lo strumento riservato `scripts/extraction/run.ts` ha tre modalità documentate nello stesso protocollo. Controlla il lotto, valuta le prime estrazioni archiviate oppure invoca il provider Anthropic dell’applicazione su file verificati e autorizzati. Restituisce conteggi aggregati per tipo di documento, formato e campo. Non usa i documenti degli utenti. La CI rigenera otto facsimili, prepara le richieste senza client IA e verifica i dati archiviati con e senza righe simulate. Questi test isolano le regole di validazione dalle prestazioni del modello.

Il provider Anthropic usa `claude-haiku-5-5` come modello predefinito. Il limite di 8.192 token per i documenti include il ragionamento adattivo. Il parser usa i blocchi di testo solo se la risposta termina con `end_turn`. Il worker mantiene timeout, retry e riuso delle estrazioni già validate. Le analisi esistenti non vengono ricalcolate. L’evento `ai.analysis_completed` riporta il modello restituito dal provider e i conteggi dei token, senza contenuto del documento o della risposta. Il riordino opzionale nelle guide, quando abilitato con Haiku 5.5, disattiva il ragionamento per conservare i 40 token per gli indici.

Dopo `next build`, `scripts/extraction/check-model.mjs` segnala in produzione se è attivo il modello predefinito o una configurazione alternativa. Nessuna chiamata al modello in build. La CI verifica l’integrazione con risposte simulate, la generazione del lotto di 16 file e le metriche. Il confronto storico fra Haiku 4.5 e 5.5 è documentato nel [protocollo](docs/extraction-check.md). Lo strumento per i lotti privati mantiene il divieto di esecuzione live in produzione e in CI.

---

## Account

`/account` (protetta come `/analyze` e `/dashboard`, con ritorno dopo il login): email con stato di conferma, cambio email, cambio password, uscita, piano e analisi del mese (`components/account/PlanUsage.tsx`), gestione profili, stato delle notifiche email, esportazione dati ed eliminazione account. Navigazione: voce `Profilo` su desktop e mobile.

### Ciclo di vita (migrazione 005)

Tabelle separate da `User` per non toccarne le colonne: `AccountState` (`emailVerifiedAt`, `sessionVersion`) ed `EmailToken` (token monouso, solo hash SHA-256, 24 h, uno valido per scopo). Senza riga in `AccountState` l'account è **legacy** (creato prima della verifica email): continua a ricevere le notifiche come prima.

- **Registrazione**: stessa risposta `201 { ok: true }` (e stesso costo bcrypt) che l'email sia nuova o già registrata; al titolare esistente arriva "Hai già un account" (max 2/h per indirizzo). I nuovi account nascono con email **da confermare** e ricevono il link `/verify-email?token=…`. La login non è bloccata dalla mancata conferma.
- **Notifiche analisi**: inviate solo a indirizzi confermati o legacy (`email_unverified` → `CANCELLED`); la UI promette l'email solo in quel caso (`session.user.emailStatus`).
- **Cambio email**: richiede la password; link al nuovo indirizzo (`type=change`), avviso al vecchio senza indicare il nuovo; applicato solo se nessun altro account usa l'indirizzo (`lower()`); la risposta non rivela se il nuovo indirizzo è già usato.
- **Sessioni**: il JWT contiene `sv`; il callback `jwt` (`lib/auth.ts`) rilegge a ogni richiesta piano, email, stato email e versione. Cambio o reset password incrementano `sessionVersion` → tutte le sessioni, compresa quella corrente, vengono chiuse (login con `?passwordChanged=1`). Utente eliminato → sessione nulla. Il middleware non conosce queste invalidazioni: per evitare loop `/login` e `/register` non reindirizzano più lato middleware, lo fanno lato client con `useSession` (che passa dal server).
- **Esportazione** (`GET /api/account/export`, 5/h): JSON con account, consensi, profili, documenti non eliminati (dati estratti e analisi senza `_job`), notifiche e link firmati 24 h ai file originali. Esclusi hash password e token.
- **Eliminazione** (`POST /api/account/delete`, password + parola `ELIMINA`, 5/15 min): prima i file in Storage (riferiti dai documenti e residui in `uploads/<userId>/`; se fallisce non si cancella nulla dal DB), poi in transazione documenti e utente (profili, token, consensi, stato, notifiche in cascata), email di conferma e pagina `/arrivederci`. Le copie nei backup Supabase decadono secondo la loro retention (informativa: entro 30 giorni).

Prima della migrazione 005 tutto degrada senza errori (`lib/account/state.ts`, assenza della tabella ricordata per 5 minuti): nessuna verifica né cambio email (la UI li nasconde), nessuna invalidazione delle sessioni, esportazione ed eliminazione funzionanti.

Quote mensili e accesso all’upload PDF via API si risolvono in `lib/account/entitlements.ts`, usato dall’upload e dalla pagina Profilo. Il piano si imposta con `POST /api/admin/set-plan`. Per una richiesta PRO i testi rimandano a `ciao@veredoc.it`. [Modello e misurazione](docs/piani-veredoc.md).

## Sicurezza e autorizzazione

- **Email normalizzate** (`lib/account/credentials.ts`): salvate in minuscolo alla registrazione; login, reset e admin cercano con `lower(email) = …` (`lib/account/users.ts`, niente `ILIKE`), così funzionano anche gli account creati prima. Eventuali doppioni storici che differiscono solo per maiuscole: vince il più vecchio.
- **Regole password lato server**: minimo 8 caratteri, massimo 72 byte (limite bcrypt), in registrazione, reset e cambio password.
- **Rate limit persistente** (`lib/security/rate-limit.ts`, tabella `RateLimitBucket`): UPSERT atomico a finestra fissa, chiavi SHA-256 (nessuna email/IP in chiaro). Login 10/15 min per email e 50/15 min per IP; registrazione 5/h per IP; password dimenticata 3/h per email e 10/h per IP (risposta sempre generica); reset 10/h per IP; cambio password 5/15 min per utente. Fail-open se la tabella non esiste o il DB non risponde (evento `security.rate_limit_unavailable`). Il login bloccato restituisce `code = rate_limited` e la pagina mostra un messaggio dedicato. IP da `x-forwarded-for` (impostato da Vercel). Pulizia dei contatori > 24 h nel job di recovery.
- **Consenso registrato**: la registrazione richiede `acceptTerms: true` lato server e salva `UserConsent` (`TERMS_PRIVACY`, versione `LEGAL_DOCUMENTS_VERSION`). Se la tabella non esiste ancora la registrazione prosegue e registra `account.consent_not_recorded`.
- **Cambio password**: richiede la password attuale, invalida i link di reset attivi e (dopo la migrazione 005) chiude tutte le sessioni.
- `POST /api/admin/set-plan` confronta `ADMIN_SECRET` a tempo costante.

- ownership documento centralizzata;
- spostamento documento consentito solo se documento e profilo appartengono alla sessione corrente;
- RLS su `AnalysisProfile`, `User`, `Document` e `MarketRate`;
- job protetti da `JOBS_SECRET` fail-closed;
- Supabase Service Role solo server-side;
- upload PRO verificato server-side;
- MIME sniffing server-side.
- la registrazione non rivela più se un'email ha già un account.

---

## Prestazioni e osservabilità

- **Home autenticata** (`/dashboard`): quando Pratiche è attivo, mostra fino a tre pratiche aperte, stato, requisiti completati, documenti da preparare e azione successiva, calcolati sul workflow salvato. Un caso già modificato si apre sul primo passaggio richiesto ancora da fare, sulla domanda che blocca il caso oppure sul portale per una pratica pronta, da qualsiasi ingresso. Il wizard permette di scaricare un riepilogo PDF versionato della checklist applicabile. Il PDF usa i dati correnti del caso ed esclude risposte, file allegati e nomi di profilo. Dopo la dichiarazione dell’invio, il wizard rimanda al canale ufficiale per l’esito e consente di segnare il caso come concluso. Il wizard mostra gli ultimi eventi di preparazione e consente di caricare la revisione corrente dopo un conflitto senza sovrascrivere il salvataggio concorrente. I log `pratiche.dashboard_resumed` e `pratiche.dashboard_resume_advanced` condividono un ID casuale della visita per misurare quante riprese incrementano il numero di passaggi obbligatori completati. Contano le visite distinte nel periodo e includono l'ID della visita come unico campo applicativo.
- **Ricerca archivio**. In `/dashboard/documenti`, `ArchiveSearch` eredita profilo e controllo selezionati. `POST /api/documents/search` riceve i criteri nel corpo, senza cronologia delle ricerche nell’URL. Le parole sono letterali e combinabili tra nome del file, tipo, fornitore, datore e periodo. Non si cerca nel testo originale o anonimizzato. Filtri per profilo, stato, tipo, controllo, agenda salvata e intervallo inclusivo di caricamento in ora italiana. Ordine cronologico crescente o decrescente con ID a parità di data. La ricerca usa i riepiloghi dell’account, con dieci risultati per pagina. Per i filtri di controllo valuta `reviewNotice` prima della paginazione. Le richieste successive usano il cursore e gli stessi criteri. I risultati non includono il JSON dell’analisi.
- **Analisi da controllare**. La home autenticata mostra fino a tre analisi con segnalazioni e i conteggi per aprire l’archivio filtrato. Hanno precedenza gli importi principali incerti, poi gli altri controlli e infine le analisi con soli dati incompleti. A parità di priorità vale l’ordine di caricamento. `reviewNotice` riusa `reportReview` sulle analisi DONE del titolare, esclude i documenti eliminati e assegna una sola categoria per documento. Un importo principale incerto resta nascosto nella lista. Dopo le correzioni si valuta l’analisi aggiornata.
- **Storico documenti**. In `/dashboard/documenti` i parametri `profilo` e `filtro` (verifica o incompleti) selezionano le analisi prima della paginazione. `lib/dashboard/documents.ts` usa un indice dei campi necessari per le segnalazioni e lo storico, senza leggere le righe di dettaglio per classificare i documenti. Le pagine contengono dieci riepiloghi per profilo più una sentinella sul server. «Mostra altri» usa `GET /api/profiles/[id]/documents` con lo stesso filtro, controllo di titolarità e cursore su data e ID. La vista completa mostra anche lo storico e i trend, calcolati su un massimo di quattro analisi valide per tipo e profilo. Il browser riceve i riepiloghi e i risultati aggregati.
- **Stato sessione** (`lib/account/state.ts`): il callback `jwt` usa una cache per istanza di 15 s (massimo 5.000 utenti). Le scritture della stessa istanza la invalidano; tra istanze diverse un cambio di piano/email o la revoca delle sessioni dopo un cambio password si propagano entro 15 s. Login, pagina account, API email e dispatcher notifiche leggono senza cache. Un token con versione superiore a quella in cache forza una nuova lettura prima della verifica, anche su un’altra istanza.
- **Avvisi operativi** (`instrumentation.ts`, `lib/observability/alerts.ts`): con `OPS_ALERT_EMAIL` configurata, ogni evento di log di livello `error` (escluso `analysis.failed`, coperto da `analysis.attempts_exhausted`) e ogni errore server non gestito (`onRequestError`, solo percorso senza query string, tipo e digest) inviano un'email via Brevo. Massimo un'email all'ora per tipo di evento (rate limit su Postgres, condiviso tra istanze); senza rate limit verificabile l'avviso non parte. Nessun contenuto dei documenti.
- **Dominio canonico**: `https://www.veredoc.it` per metadati (`metadataBase`, canonical, Open Graph), link delle email (`getAppBaseUrl()`, incluso il reset password), workflow n8n e documentazione.
- **Home pubblica** (`/`): con `PRATICHE_ENABLED=true`, offre la ricerca GET su `/guide`, i temi e una selezione di guide pubblicate. La ricerca è la stessa usata dalla Home autenticata. Il passaggio alla checklist conserva la destinazione attraverso registrazione e login tramite `lib/security/redirect.ts`. Gli utenti con sessione che aprono `/` vengono reindirizzati a `/dashboard`. [Audit e architettura target](docs/veredoc-2.md).
- **Guide pubbliche** (`/guide` e `/guide/[slug]`): l’elenco e il dettaglio mostrano le edizioni editoriali storiche e le versioni con `definition.publicGuide: true`. Per una versione nuova, guida, ricerca e wizard riusano il workflow pubblicato, con portale ufficiale incondizionato e copertura verificata delle istruzioni. L’admin mostra data di verifica, istruzioni scoperte, citazioni obsolete e confronto tra definizioni. L’indice pubblico raggruppa le guide per argomento e cerca con un modulo GET per titolo, descrizione, sinonimi italiani e refusi comuni. Alcune formulazioni colloquiali vengono ricondotte al bisogno corrispondente. Le ricerche senza corrispondenze suggeriscono di precisare il bisogno o esplorare un tema. La ricerca non richiede un modello AI. L’assistente della guida mostra per argomento istruzioni già pubblicate, fonte e data. Il riordino opzionale Anthropic è disattivato per impostazione predefinita (`GUIDE_ASSISTANT_AI_ENABLED`); richiede una sessione, disponibilità del rate limit utente e globale e un modello configurato. Il modello riceve l’argomento, eventuali termini riconosciuti nel lessico pubblico e istruzioni pubblicate, risponde con indici e non può modificare pratiche. Per le domande libere bastano due estratti candidati per attivare la selezione. In assenza di accesso, quota o selezione valida si usa l’ordine locale di pertinenza. Il testo originale, le spunte e le scelte del percorso non vengono inviati dall’assistente. Sono registrati uso token ed eventuale costo stimato se sono configurati i prezzi unitari. Errori, limiti o risposte non valide usano la selezione deterministica. I risultati di ricerca non sono indicizzati. La pagina `/guide/temi/isee-e-famiglia` include le guide disponibili del [pilota ISEE e famiglia](docs/pilota-famiglia.md), nascita, pediatra e Bonus nuovi nati. La prima transizione a Pronta e le transizioni successive dopo una modifica producono un evento `PREPARED`, nella stessa transazione del salvataggio e senza valori delle risposte. La pagina `/guide/temi/permessi-e-cittadinanza` mette in evidenza le guide pubblicate su permesso per famiglia, ricongiungimento, stato del permesso e cittadinanza per residenza. Se una guida manca o è ritirata, rimanda alla fonte ufficiale. Vercel Web Analytics riceve l’esito trovato o vuoto delle ricerche, i clic ai servizi ufficiali e l’avvio delle checklist, con l’identificativo della guida dove disponibile. Il parametro di ricerca `q` è rimosso dagli URL inviati ad Analytics. Il dettaglio aggiunge il percorso di navigazione, il pubblico della guida e le scorciatoie a documenti, passaggi e fonti. I collegamenti tra guide mostrano solo edizioni disponibili. La guida alla bolletta include un esempio numerico e porta all’analisi in `/analyze`. Le guide famiglia e le cinque guide su bollette, utenze e agevolazioni si pubblicano con i seed editoriali in `supabase/seeds/`, che registrano le fonti verificate e l’audit. Il contenuto viene mostrato solo se la versione è pubblicata e le fonti soddisfano i controlli correnti del catalogo. La sitemap include solo le guide effettivamente disponibili. Le edizioni con metadati editoriali pubblicano una descrizione specifica, una data visibile di verifica delle fonti e dati strutturati `Article`. La data dell’ultimo aggiornamento significativo alimenta `Article.dateModified` e il `lastmod` della sitemap. Aggiornare le date editoriali quando avvengono le rispettive verifiche e modifiche, senza aggiornarle a ogni deploy. Il flusso salvato resta in `/pratiche`. Chi arriva dalla guida trova subito le eventuali pratiche aperte sullo stesso tema e può proseguire con una nuova checklist. I riferimenti alla guida restano consultabili nello stesso percorso. Nella guida pubblica le voci di preparazione si possono spuntare senza account. Le spunte sono conservate in `localStorage` per edizione solo nel browser, con uno stato temporaneo se lo storage è indisponibile. La stampa della guida include le spunte e gli URL ufficiali.
- **Ricerca per bisogno** (`lib/pratiche/guide-navigation.ts`) integra il confronto lessicale con percorsi per trasloco, nascita, variazioni del reddito, spesa energetica, permesso e appuntamento ISEE. Le scelte distinguono guide pubblicate, servizi ufficiali e analisi con account. Le pagine di accesso e registrazione usano il collegamento contestuale del modulo per mantenere il ritorno alla pratica.
- **Promemoria ISEE per il CAF**. Per l’edizione pubblicata `pv_isee_1`, home, guida e ricerca aprono `/guide/preparazione-dsu-isee?modalita=caf` (avvio pratica `public_guide`). Il testo copiabile da `/per-i-caf` usa invece `?da=caf` (avvio `caf_pilot`). I due ingressi condividono la lista anonima e stampabile. Gli stati per voce, privi di valori, sono nel browser sotto `veredoc:caf:pv_isee_1:v1`, azzerabili e temporanei se lo storage è indisponibile. Il promemoria resta separato dalle spunte della guida e dai casi autenticati. Nessun caricamento o invio alla sede. Prima modifica e clic sul riepilogo usano `guide_checklist_start` e `caf_summary_open` con il solo slug. Rivedere le voci e la chiave al cambio di edizione.
- **Pilota CAF** (`/per-i-caf`): pagina con proposta commerciale e contatto email. Il link ISEE condiviso dal CAF usa `?da=caf`. L’avvio salva `caf_pilot` o `public_guide` nel campo `metadata.entryPoint` dell’evento `CREATED`, conservando l’idempotenza. Il valore indica un canale di ingresso. La conferma di completezza, i tempi e i risultati economici vengono raccolti con la sede secondo il [piano operativo](docs/pilota-caf.md).

---

## Database

### Veredoc Pratiche (migrazione 006 applicata il 2026-11-09)

Il modulo Pratiche è governato da `PRATICHE_ENABLED`, disabilitato per impostazione predefinita e attivo in produzione dal 2026-11-10. Finché la variabile non vale `true`, le API rispondono 503 e la navigazione non mostra il modulo. Se lo schema 006 non è presente, le pagine e le API mostrano uno stato non disponibile, senza simulare la persistenza. La migrazione 006 e il seed sono stati applicati al progetto Supabase di produzione il 2026-11-09. `PRATICHE_REVIEWER_IDS` è configurata sul server per l'account revisore approvato dal proprietario.

Il catalogo `/pratiche`, il dettaglio `/pratiche/[slug]`, la dashboard `/pratiche/mie` e il percorso `/pratiche/caso/[id]` usano NextAuth e gli `AnalysisProfile` esistenti. Il motore in `lib/pratiche/engine.ts` valida risposte, condizioni e checklist in modo deterministico. Ogni `UserCase` punta a una `ProcedureVersion` immutabile dopo la pubblicazione. `revision` implementa il controllo ottimistico; `idempotencyKey` evita duplicati nell'avvio. Gli stati distinguono attività completata, pratica pronta, presentazione dichiarata dall'utente e chiusura. Non esiste conferma dell'ente nell'MVP.

La Knowledge Base usa `KnowledgeSource`, `KnowledgeRevision`, `ProcedureDefinition`, `ProcedureVersion`, `ProcedureCitation` e `KnowledgeAudit`. Una versione pubblicabile richiede fonti e revisioni `VERIFIED`, revisione più recente e copertura di tutti gli identificatori di istruzione. Un aggiornamento acquisito rende la fonte `STALE`, senza modificare la versione pubblicata. `lib/knowledge/ingestion.ts` accetta solo URL istituzionali consentiti, deduplica con SHA-256 e prepara revisioni `PENDING_REVIEW`; non effettua fetch autonomi e non ha scheduler. La revisione e pubblicazione passano da `/pratiche/admin` e dalla sua API, accessibili solo agli ID utente nella variabile server `PRATICHE_REVIEWER_IDS`. Nessun ID è autorizzato per impostazione predefinita. Le azioni sono registrate in `KnowledgeAudit`.

La migrazione `006_pratiche.sql` è additiva e introduce le tabelle della conoscenza, `UserCase`, `CaseAnswer`, `CaseStep`, `CaseEvent` e audit. RLS è abilitata su tutte le nuove tabelle e i ruoli Supabase `anon` e `authenticated` non ricevono privilegi diretti; le API con connessione server controllano la proprietà. I profili eliminati lasciano `profileId` nullo nelle pratiche, mentre l'eliminazione dell'account cancella casi, risposte, passaggi ed eventi in cascata. L'export account include le pratiche. Il riuso documentale è predisposto con la migrazione additiva `007_case_evidence.sql` e il flag server `CASE_EVIDENCE_ENABLED`, disattivato per impostazione predefinita. L’utente può collegare un file del proprio profilo a un requisito documentale applicabile quando la funzione è attiva. Il collegamento non influenza il calcolo di avanzamento. La UI non accede al contenuto del documento tramite questa funzione e l’export include i collegamenti presenti. La migrazione produttiva è stata applicata il 2026-11-23. Il collaudo transazionale con riferimenti sintetici ha verificato collegamento, idempotenza, isolamento e rimozione. Il flag è attivo in produzione per il collegamento volontario all’interno dello stesso profilo. Il fascicolo DSU include «Cosa manca alla mia DSU?». Il pannello usa in sola lettura il workflow salvato, propone il prossimo passo e distingue i passaggi completati dalla disponibilità dei file per i requisiti applicabili. Il riepilogo documentale legge solo gli identificativi dei requisiti, nel perimetro della pratica e del profilo, e si aggiorna quando si modifica un collegamento. La funzione opera in Veredoc e non invia dati a provider esterni. [Flusso operativo e rollback](docs/fascicolo-documentale.md).

Il seed `supabase/seeds/pratiche_pilots.sql` crea tre procedure in bozza: cambio di residenza, certificati anagrafici, preparazione DSU/ISEE. Le fonti sono ANPR, Ministero dell'Interno e INPS; nessuna fonte è inizialmente marcata verificata. Nel database di produzione, le tre fonti e le tre procedure sono state verificate e pubblicate il 2026-11-10 su richiesta del proprietario, con audit a nome di Codex e `actorId` nullo per non attribuire l'azione all'account revisore. La guida ai certificati punta al PDF ANPR consultato per la revisione; la procedura indica il limite per le convivenze anagrafiche. La preparazione ISEE include la verifica della DSU integrale quando serve un ISEE specifico. Per i casi esclusi dal servizio online, il motore blocca il percorso e indirizza al Comune. La preparazione ISEE resta separata dalla compilazione e dall'esito ufficiale della DSU. Le istruzioni operative e i limiti sono in `docs/pratiche.md`.

I testi mostrati all'utente per le tre versioni pilota pubblicate sono semplificati in `lib/pratiche/plain-language.ts`, usando gli ID delle versioni come chiave. La stessa mappatura si applica al catalogo e ai casi già avviati; non modifica definizioni pubblicate, ID delle domande, risposte, condizioni, passaggi obbligatori o fonti. Il dettaglio delle tre guide pilota mostra prima della checklist il canale ufficiale, i documenti o dati da preparare e i passaggi sul portale dell'ente. Il riepilogo è legato agli ID delle versioni pubblicate in `lib/pratiche/guide-content.ts`. Il caso aperto conserva l'elenco richiudibile e collega al dettaglio della guida. Per altre versioni, l'elenco usa i passaggi di tipo `document` della definizione e segnala quelli condizionali.

### Guide editoriali e fonti di approfondimento (23 dicembre 2026)

Le 14 edizioni di `lib/pratiche/guide-content.ts` hanno due indicazioni in `lib/pratiche/guide-checks.ts`, mostrate in “Prima di iniziare” con collegamenti anche in stampa. I riferimenti sono associati all’ID della versione. Le guide pubblicate dal workflow seguono la propria procedura di revisione. La pubblicazione e il ritiro restano governati dal catalogo.

Nel percorso salvato `/pratiche/caso/[id]`, `CaseAssistant` usa il workflow e le risposte già disponibili per mostrare il prossimo passo, i documenti obbligatori ancora aperti e gli eventuali blocchi. Un file collegato non completa il requisito. L’assistente sospende i suggerimenti per risposte in bozza o conflitti e non effettua alcuna modifica. Le pratiche inviate o chiuse ricevono solo indicazioni di consultazione.

L’approfondimento facoltativo di un passaggio usa `POST /api/guide/assistente` con slug, argomento, edizione e identificativo pubblico del passaggio. Richiede sessione ed esatta corrispondenza con la versione disponibile nel catalogo. Il server ricava il titolo dalla procedura pubblicata, ordina le istruzioni per pertinenza e applica gli stessi limiti e interruttori del riordino IA delle guide. Il modello riceve solo argomento, titolo pubblico del passaggio e istruzioni editoriali. Nessuna risposta personale, identificativo di pratica o allegato entra nella richiesta al modello. Se mancano guide compatibili o il servizio non è disponibile, restano le indicazioni locali della pratica.

La sezione `#simulazione` di ogni guida editoriale offre tre schede di esercitazione. `lib/pratiche/guide-exercises.ts` collega ciascun quesito alla scelta e al nome del campo della stessa edizione. Se cambiano questi testi, aggiornare i quesiti e verificare la copertura con `tests/guide-simulation.test.ts`. Dopo la risposta o la richiesta della soluzione, `GuideSimulation` mostra la scheda, il passo successivo e la fonte del percorso. I sei calcoli di `guide-labs.ts` riguardano il canone annuo, la differenza tra fattura e bonifico del nido, il prezzo medio della vendita variabile gas, i consumi giornalieri, i ricalcoli e le convalide ANPR. Sono esercitazioni con valori fittizi, senza valutazioni di ammissibilità. Lo stato resta solo in memoria nel componente, escluso da stampa, account, URL e checklist.

Ogni edizione editoriale ha un percorso facoltativo in `lib/pratiche/guide-paths.ts`. Dopo una o due scelte, `GuideDecision` presenta uno dei tre casi con un esempio di preparazione, un errore da evitare e il prossimo passo. La fonte è la prima o la seconda scheda di approfondimento (indici 0 e 1) oppure la fonte principale della guida. Ricontrollare questi riferimenti se cambia l’ordine delle schede. I dati sono fittizi e i percorsi non determinano il diritto a una prestazione. La modalità CAF usa lo stesso percorso della DSU.

Il server passa al browser solo il percorso della versione pubblicata. Ogni esito definisce una voce da preparare, eventuali priorità e le voci secondarie. A percorso completato `GuideDecision` condivide queste indicazioni con la checklist della pagina tramite un contesto React. `lib/pratiche/preparation-list.ts` ordina le voci per titolo e permette di reincludere quelle escluse dal conteggio. Le scelte su abitazione e allegati del cambio di residenza si applicano prima del percorso. In modalità CAF la voce aggiuntiva entra anche nel riepilogo per stato, con una domanda dedicata per la sede. I test verificano che i riferimenti alle voci esistano per ogni edizione.

Senza accesso, la lista di base usa la memoria locale del browser. Le scelte del percorso restano in pagina. Il pulsante di accesso per salvare crea una bozza in `sessionStorage` che la stessa scheda può recuperare entro 15 minuti. La bozza viene rimossa alla lettura e l’utente sceglie se importarla. Il ritorno dal login ammette il percorso della guida con `bozza=1` ed eventualmente `modalita=caf`. Le risposte non compaiono nell’URL o negli eventi analitici.

### Checklist personali delle guide

La migrazione additiva `supabase/migrations/008_saved_checklists.sql` va applicata prima di attivare i salvataggi su un ambiente. Crea `SavedChecklist` con accesso riservato al backend, cancellazione a cascata alla rimozione dell’utente e una chiave per account, versione editoriale e modalità. Il promemoria CAF resta distinto dalla DSU ordinaria e dalle pratiche `UserCase`. In assenza della tabella, le guide rimangono consultabili e la dashboard omette la sezione.

Dopo l’accesso, la pagina legge la copia di quell’account. Le modifiche restano in memoria fino al salvataggio esplicito. `PUT /api/pratiche/checklists` verifica la pubblicazione, l’edizione, le risposte possibili e le voci previste. La lista include spunte anche temporaneamente escluse, filtro, voce specifica, scelte di residenza o stati CAF. `lib/pratiche/checklist-state.ts` convalida i dati e calcola il progresso mostrato in dashboard. Una revisione diversa a ogni scrittura evita aggiornamenti o cancellazioni su copie superate. Un conflitto restituisce 409. In caso di modifiche all’ordine delle risposte o ai titoli usati come chiavi, cambiare edizione oppure migrare esplicitamente le copie interessate.

La dashboard ricava dalla copia convalidata e dalla guida pubblicata le voci aperte e il prossimo passo, senza salvarne una seconda copia. Un percorso avviato e incompleto rimanda alla domanda in sospeso. Altrimenti la lista segue l’ordine e i filtri della guida. Per la residenza le verifiche su abitazione e allegati precedono le spunte. Per il CAF si distinguono documenti da recuperare, domande alla sede, esclusioni da verificare e voci da controllare. Le esclusioni restano fuori dal totale. Una lista è completa solo quando tutti questi gruppi sono vuoti. Il collegamento successivo porta al promemoria CAF, alle istruzioni ANPR o ai passaggi della guida. Il completamento della lista riguarda solo la preparazione e non cambia lo stato della pratica.

La dashboard consente la ripresa della versione pubblicata e la cancellazione tramite `DELETE /api/pratiche/checklists` anche per le edizioni ritirate. Le copie incompatibili o ritirate rimandano al catalogo senza mostrare progressi. L’esportazione account include le checklist. Ricominciare un percorso modifica soltanto la copia in uso fino al successivo salvataggio.

Ogni checklist salvata può avere una scadenza e un promemoria indipendenti. La dashboard mostra le date personali, raggruppa gli eventi e rimanda alla rispettiva scheda. L’utente sceglie una data di calendario e un motivo predefinito. Il promemoria può precedere o coincidere con la scadenza. I confronti usano il giorno corrente in `Europe/Rome`. Le date restano visibili fino alla modifica o alla rimozione, anche dopo aver completato la preparazione. Le email sono facoltative e non cambiano la visibilità degli avvisi in dashboard.

`PATCH /api/pratiche/checklists` modifica soltanto `state.schedule` della lista salvata, con controllo di account e revisione. Il campo facoltativo contiene `due` e `remind` in formato `YYYY-MM-DD` e il codice `kind`. Un valore `schedule: null` rimuove le date. La migrazione 008 è sufficiente. `lib/pratiche/checklist-schedule.ts` separa le date dalle risposte della guida, che continuano a usare i quattro campi originari. Il PUT conserva le date della revisione corrente. L’esportazione e la cancellazione seguono quelle della checklist.

### Scadenzario e notifiche email

Applicare `supabase/migrations/010_agenda.sql` dopo la 009 e prima della pubblicazione. Aggiunge `Document.agenda` (JSON facoltativo) e due preferenze disattivate per impostazione predefinita. Nessun recupero automatico di date precedenti nel calendario.

`/dashboard#scadenzario` combina le checklist e i documenti analizzati dell’account. Per le bollette propone la scadenza verificata o corretta e richiede conferma per quelle dubbie. Nessuna deduzione dal periodo del cedolino. Le date sono personali, modificabili senza alterare l’analisi. `PATCH /api/agenda` controlla sessione, account, documento attivo e revisione della riga PostgreSQL tramite xmin. Una coppia di date per documento, rimossa alla cancellazione ed esportata con il documento. Il campo facoltativo `done: true` chiude insieme le due date, indipendentemente dallo stato della pratica. Il calendario .ics è una copia locale delle date attive, con titoli generici.

Le preferenze `documents` e `weekly` richiedono scelte esplicite. La prima include i documenti nei riepiloghi scelti. La seconda aggiunge il lunedì il totale degli eventi da lunedì a domenica, anche senza avvisi giornalieri. Le date completate sono escluse. Se coincidono, i conteggi giornalieri e settimanali viaggiano nella stessa email.

Applicare `supabase/migrations/009_checklist_email.sql` dopo 005 e 008. La tabella `ChecklistEmail` è riservata al backend e ha una riga per account con cancellazione a cascata. Nessuna iscrizione automatica. Da `/account#notifiche` si scelgono separatamente scadenze e promemoria e un orario di inizio tra le 8, le 13 e le 18 italiane. Per attivare serve una conferma esplicita dell’indirizzo anche per gli account precedenti alla migrazione 005. Il PUT a `/api/account/checklist-email` verifica sessione, account e revisione. Disattivare resta possibile anche durante una sospensione degli invii. L’esportazione include preferenze e data dell’ultimo invio.

Il job autenticato `POST /api/jobs/process-analysis` già richiamato da n8n ogni cinque minuti esegue un invio distinto dalle email di analisi. Servono `PRATICHE_ENABLED=true`, `NOTIFICATIONS_ENABLED=true` e `BREVO_API_KEY`. Il job considera le date del giorno in `Europe/Rome` a partire dall’ora scelta, senza recuperare giorni passati. Un solo riepilogo per account e giorno, con i conteggi delle categorie selezionate e collegamenti alla dashboard e alle preferenze. Le date aggiunte dopo l’invio restano nella dashboard.

`lib/notifications/checklist-dispatch.ts` legge le date correnti, lo stato della verifica, l’indirizzo e le preferenze nella stessa istruzione che riserva fino a cinque account per esecuzione con `SKIP LOCKED`. Non copia indirizzi o contenuti nella tabella. La chiave Brevo rimane la stessa per i tentativi del giorno. Il lease dura 180 secondi, il limite è di otto tentativi e dopo un esito incerto la finestra di riprova è di dieci minuti. Gli esiti tardivi sono scartati per identificativo e numero del tentativo. La risposta del job espone solo contatori o il motivo del mancato avvio in `checklistEmails`.

### Aggiornamento delle guide

La data di modifica editoriale alimenta pagina, sitemap e metadati. La verifica delle fonti usate dall’assistente (`reviewedOn`) ha una data propria. Per modifiche future a singole guide aggiornare la data di modifica solo delle edizioni coinvolte. Prima del passaggio al 2027 ricontrollare annualità DSU, soglie ARERA, scadenze e condizioni INPS. Per le istruzioni territoriali indicare l’ufficio di riferimento e distinguere gli esempi locali dai requisiti nazionali.

Il test `tests/guide-checks.test.ts` verifica la presenza di due URL HTTPS distinti per edizione, almeno uno diverso dal servizio e dalla fonte principale. La verifica del contenuto e dell’accessibilità dei siti degli enti richiede un controllo editoriale separato.

Nella revisione di dicembre il confronto ha incluso le istruzioni DSU del Ministero del Lavoro e la lista del CAAF Emilia-Romagna, ARERA e Italgas per le utenze, la circolare INPS 29/2026 e la comunicazione INPS sul nido. Alcune pagine di Comuni, Prefetture e Polizia erano leggibili solo negli estratti indicizzati. Ricontrollare l’apertura diretta di questi servizi alla prossima revisione. Per le istruzioni locali consultare sempre la sede competente.

### Altre migrazioni

La migrazione `supabase/migrations/002_analysis_profiles.sql` è stata applicata il 2026-08-30. Non sono richieste nuove migrazioni per payroll intelligence v2, PWA/mobile UX o lifecycle analisi (stato del job in `analysis._job`). Il trigger `Document_updatedAt_trigger` resta attivo: `updatedAt` non è affidabile per confronti di uguaglianza.

Migrazioni applicate in produzione il 2026-10-11 (dichiarato dal proprietario del progetto):
- `003_notification_outbox.sql`: enum `NotificationEventType`/`NotificationStatus`, tabella `NotificationOutbox`, indice parziale `Document_analysis_in_flight_idx`. Le notifiche restano comunque governate da `NOTIFICATIONS_ENABLED`;
- `004_account_security.sql`: tabelle `RateLimitBucket` e `UserConsent`, indice `User_email_lower_idx` su `lower(email)`;
- `005_account_lifecycle.sql`: tabelle `AccountState` ed `EmailToken`.

Le migrazioni si applicano esplicitamente tramite Supabase (nessuna migrazione al deploy). Il codice tollera comunque l'assenza delle tabelle 004/005 (fail-open documentato nelle rispettive sezioni).

---

## PWA e comportamento mobile/offline

Veredoc espone un Web App Manifest tramite `app/manifest.ts`, usa icone 192/512 px e registra `public/sw.js` lato client. Il manifest usa un'identità stabile `id: /`, lingua italiana e shortcut installabili verso `Analizza documento` e `I miei documenti`.

Esperienza mobile autenticata:
- header con logo e navigazione desktop;
- bottom navigation persistente `Home`, `Le mie attività`, `Documenti`, `Profilo`, con safe-area e touch target mobili. La voce attività dipende da `PRATICHE_ENABLED`;
- analisi raggiungibile dalla Home, dall’archivio Documenti e dalle scorciatoie PWA;
- install card mostrata solo quando l'app non è già standalone e quando il browser espone un percorso d'installazione;
- `Non ora` sospende il suggerimento per 14 giorni anziché nasconderlo permanentemente;
- Android/Chromium usa `beforeinstallprompt` quando disponibile;
- iOS mostra istruzioni tramite il menu Condividi del browser;
- `/analyze` privilegia fotocamera e file picker su mobile, mantenendo drag & drop su desktop;
- gestione documento mobile mantiene importo/data leggibili e rende cambio profilo/eliminazione touch-friendly.

Regole di sicurezza del service worker:
- non mette mai in cache API, documenti, analisi, dashboard HTML o altre risposte contenenti dati account;
- le navigazioni restano network-first;
- offline viene mostrato solo `public/offline.html`, pagina statica priva di dati utente;
- il precache contiene soltanto fallback offline, favicon e icone PWA;
- gli asset Next.js non vengono duplicati in Cache Storage: restano affidati alla normale cache HTTP del browser;
- l'installazione usa `start_url: /`; l'autenticazione e i redirect esistenti restano invariati.

La PWA non introduce notifiche push in questa fase. L'infrastruttura push richiederà una valutazione separata di consenso, UX e gestione subscription.

---

## CI e delivery

Script:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm test:e2e   # dopo pnpm build, con DATABASE_URL/DIRECT_URL di un Postgres di test
```

GitHub Actions (`.github/workflows/ci.yml`) ha due job: `verify` (lint, typecheck, test unitari, build) ed `e2e` (Postgres 16 come service container, schema da `prisma db push`, build, Playwright con Chromium). I test end-to-end (`e2e/`, `@playwright/test` 1.56.1) coprono: ritorno alla pagina richiesta dopo il login, registrazione e login con maiuscole, registrazione con email già usata (risposta identica), consenso obbligatorio, cambio password con chiusura sessioni, esportazione JSON, profili (crea/rinomina/elimina), rate limit del login, account e logout dalla barra mobile, archivio paginato senza campi dell’analisi nella pagina. Non chiamano Storage, AI né Brevo (`BREVO_API_KEY` vuota). Ogni test usa un `x-forwarded-for` diverso per non esaurire il rate limit per IP. In locale: `PW_CHROMIUM_PATH` per usare un Chromium già installato.

Il job E2E usa il container ufficiale Playwright 1.56.1 su Ubuntu 24.04, fissato per digest con Chromium e dipendenze già inclusi. Il servizio PostgreSQL è raggiunto tramite il nome `postgres` sulla rete del job.

Per lavoro ordinario destinato a `main` non si apre una PR di staging per default, per evitare preview deploy Vercel inutili.

```text
INSPECT → PREPARE FULL CHANGE → ONE ATOMIC COMMIT → ONE MAIN UPDATE → CI → PRODUCTION DEPLOY
```

PR solo se richiesta, imposta da policy o realmente necessaria per validare in sicurezza un cambiamento ad alto rischio.

---

## Test principali

- validazione upload e output AI;
- worker lifecycle: lease, claim concorrenti, retry, tentativi esauriti, recovery, checkpoint estrazione, update a zero righe, confronto mercato non bloccante;
- SQL del lease su Postgres reale in-process (PGlite) con il trigger di produzione;
- auto-detection cross-type;
- payroll coherence v2;
- payload payroll realistici sintetici per saldi/TFR/eventi variabili;
- storico ultimo-vs-precedente;
- trend multi-periodo bollette/payroll;
- trend payroll v2 su TFR progressivo, saldi con unità compatibili e nuove/scomparse voci;
- isolamento trend tra profili differenti;
- authorization job/ownership;
- ciclo di vita account su PGlite con la migrazione reale: stato legacy/da confermare/confermato, versione sessione, token monouso (scadenza, scopo, revoca), cambio email con conflitto su `lower()`, cascade; template email account; notifiche bloccate per indirizzi non confermati;
- account e sicurezza: normalizzazione email e ricerca `lower()` senza jolly, regole password, rate limit su PGlite con la migrazione reale (finestra, chiavi hash, pulizia, fail-open), consenso con cascade, validazione nome profilo, ritorno a `/account` dopo il login;
- notifiche: outbox atomica con DONE/ERROR su PGlite con la migrazione reale, eventKey per ciclo, avviso di attesa (soglia, ciclo, documenti chiusi/eliminati/storici), claim concorrente, lease scaduto, retry/backoff, rate limit, esiti ambigui e deduplica Brevo, destinatario non valido, template senza dati sensibili, reset password invariato, redirect post-login sicuro;
- dashboard: riepilogo documenti senza campi dell'analisi; avvisi operativi; hook dei log di errore;
- observability.

---

## Prossimi passi consigliati

1. Validare l'estrazione payroll v2 su un corpus di cedolini reali eterogenei e anonimizzati prima di attribuire affidabilità ai nuovi campi.
2. Trasformare gli errori osservati sui cedolini reali in fixture/regressioni permanenti, mantenendo separata la validazione dell'AI dai test deterministici.
3. Valutare il riconoscimento di più utenze dello stesso fornitore all’interno di un profilo senza esporre identificativi di fornitura.
4. Valutare l'archiviazione dei profili (rinomina ed eliminazione dei profili vuoti sono disponibili da `/account`).
5. Billing reale PRO solo previa approvazione esplicita.
6. Monitorare il job di recupero delle analisi e verificare i tempi di coda in caso di aumento del volume.
7. Attivare le notifiche email (`NOTIFICATIONS_ENABLED=true`) e verificare un invio reale end-to-end; autenticare il dominio veredoc.it su Brevo (oggi il mittente viene riscritto su `brevosend.com`).
8. Configurare `OPS_ALERT_EMAIL` per ricevere gli avvisi operativi.
9. Verificare su Vercel che `veredoc.it` reindirizzi (308) a `www.veredoc.it` e che `NEXTAUTH_URL`/`APP_BASE_URL`, se impostate, usino `https://www.veredoc.it`.
10. Misurare installazione e ritorno della PWA prima di valutare wrapper o app native.
11. Valutare notifiche push solo quando esistono alert longitudinali realmente utili e con consenso esplicito.

---

## Variabili d'ambiente principali

- `DATABASE_URL`
- `DIRECT_URL`
- `NEXT_PUBLIC_SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `NEXTAUTH_SECRET`
- `NEXTAUTH_URL`
- `ANTHROPIC_API_KEY`
- `ANTHROPIC_MODEL` (predefinito `claude-haiku-5-5`)
- `AI_PROVIDER`
- `ADMIN_SECRET`
- `JOBS_SECRET`
- `SCRAPERAPI_KEY`
- `BREVO_API_KEY`
- `OPS_ALERT_EMAIL` (opzionale): destinatario degli avvisi operativi
- `APP_BASE_URL` (opzionale) è usato anche per i link delle email account
- `NOTIFICATIONS_ENABLED`, `NOTIFICATION_DELAYED_ENABLED`, `NOTIFICATION_DELAYED_THRESHOLD_SECONDS`, `APP_BASE_URL` (opzionali, vedi "Notifiche email transazionali")
