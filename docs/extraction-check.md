# Verifica della lettura dei dati

Il test in [extraction-review.test.ts](../tests/extraction-review.test.ts) invoca la stessa funzione del pannello di correzione. Gli estratti sono trascrizioni brevi senza identificativi, con separatori e spazi normalizzati. I riferimenti sono stati letti a mano dalle fonti. I file e i dati anagrafici non fanno parte del repository.

| Fonte | Valori da trovare | Campi |
| --- | --- | ---: |
| [Etway, scontrino di una bolletta domestica](https://etway.it/2026/11/21/come-leggere-bolletta-luce/) | Canone 9,00 € e totale 197,56 €. Il subtotale di 188,56 € non è il saldo. | 2 |
| [DDG, Argos](https://ddg.solutions/guide-bolletta/luce-casa/argos-luce-casa/) | Vendita energia 0,228879 €/kWh | 1 |
| [DDG, Sorgenia](https://ddg.solutions/guide-bolletta/luce-azienda/sorgenia-luce-azienda/) | Vendita energia 0,194708 €/kWh | 1 |
| [Cedolino di gennaio](https://www.leotuccari.it/wp-content/uploads/2026/01/CEDOLINO-GENNAIO-2026.pdf) | Gennaio 2026, ritenute 568,28 €, competenze 2.609,66 €, netto 2.041,38 € | 4 |
| [Cedolino di febbraio](https://www.leotuccari.it/wp-content/uploads/2026/02/cedolino_FEBBRAIO_2026.pdf) | Febbraio 2026, ritenute 642,80 €, competenze 2.659,05 €, netto 2.016,25 € | 4 |

La prova confronta l’insieme esatto dei campi proposti con i valori attesi. Un valore omesso, diverso o aggiunto fa fallire il test. Per entrambi i mesi si controlla anche lo scostamento in centesimi dopo la validazione. Queste due quadrature sono controlli derivati e non entrano nel conteggio dei dodici campi. I casi sintetici verificano separatamente i rifiuti e i dati mancanti.

## Limiti

Le tre bollette sono estratti pubblicati in guide. I due cedolini condividono il formato. Il campione ha guidato lo sviluppo delle regole. È una prova di regressione su input selezionati. Non misura la capacità di leggere un documento completo, scansioni, altre impaginazioni o la precisione del modello. Le pagine integrali non sono state certificate come anonime né inviate al provider.

## Facsimili completi · confronto tra fase 5 e fase 6

Quattro documenti sintetici di una pagina, ciascuno in PDF e JPEG con inclinazione, prospettiva, illuminazione, rumore e compressione simulati. Il test di anteprima ha verificato l’identità degli otto file di ingresso tramite SHA-256, dei riferimenti e del modello configurato `claude-haiku-4-5`. Tutti e otto sono stati riconosciuti e validati. Una lettura per file per versione, senza correzioni umane. Le quattro immagini sono state raddrizzate nella versione finale. Le due scadenze assenti sul gas sono rimaste vuote e sono escluse dal denominatore.

| Facsimile | Fase 5 | Prova intermedia | Fase 6 prima dei nuovi controlli | Fase 6 validata |
| --- | ---: | ---: | ---: | ---: |
| Luce PDF | 9/9 | 9/9 | 9/9 | 9/9 |
| Luce JPEG | 9/9 | 9/9 | 8/9 | 8/9 |
| Gas PDF | 7/7 | 7/7 | 7/7 | 7/7 |
| Gas JPEG | 6/7 | 5/7 | 7/7 | 7/7 |
| Straordinari PDF | 7/8 | 8/8 | 8/8 | 8/8 |
| Straordinari JPEG | 6/8 | 8/8 | 6/8 | 7/8 |
| Rimborso PDF | 7/8 | 8/8 | 8/8 | 8/8 |
| Rimborso JPEG | 3/8 | 5/8 | 5/8 | 6/8 |
| **Totale** | **54/64** | **59/64** | **58/64** | **60/64** |

La [prova intermedia](https://veredoc-oo8tw01td-robertinsmartinvestor-3745s-projects.vercel.app/) con il nuovo prompt e i primi controlli, senza raddrizzamento, dava quattro valori errati e un’omissione. Due trattenute erano state recuperate da righe disallineate con totali incoerenti. Per questo la versione finale richiede la quadratura esatta per completare questi campi. La penultima colonna applica il validatore precedente alle stesse risposte IA della versione finale.

I [risultati per campo](https://veredoc-azwlmghyg-robertinsmartinvestor-3745s-projects.vercel.app/) e il [JSON con le impronte](https://veredoc-azwlmghyg-robertinsmartinvestor-3745s-projects.vercel.app/risultati.json) sono nell’anteprima Vercel ad accesso riservato. Il totale passa dall’84,4% al 93,8%. I due valori errati e le otto omissioni della fase 5 diventano zero valori errati e quattro omissioni dopo la validazione.

- Sulle foto dei cedolini i campi corretti passano da 9/16 a 13/16. Le competenze e le trattenute sono corrette in entrambe, anche quando il rimborso porta le competenze a 1.220,90 € e il lordo è inferiore. I controlli recuperano l’IRPEF di 311,90 € e lo zero esplicito. Sul cedolino con rimborso escludono l’INPS discordante di 226,70 € invece dei 99,75 € attesi.
- Tre campi prima corretti restano vuoti sulle foto. Sono i lordi di 2.342,80 € e 1.085,40 € e la quota fissa luce di 16,00 €. Sul gas torna corretta la quota di 11,50 € prima confusa con 21,80 € di trasporto.
- Tutti i netti e i totali da pagare erano e rimangono corretti. Cinque file su otto hanno tutti i campi leggibili corretti nella verifica finale.

Il lotto ha guidato le modifiche. I formati condividono gli stessi contenuti, il modello può variare tra esecuzioni e le singole modifiche non sono isolate sperimentalmente. Questa verifica di regressione riguarda solo i facsimili. Non stima l’affidabilità su foto da telefono o file reali.

## Fase 7 · regressione senza chiamate IA

[La suite degli otto facsimili](../tests/extraction-facsimiles.test.ts) gira in GitHub Actions insieme ai test unitari. Il [generatore](../tests/fixtures/facsimiles.mjs) ricrea i quattro PDF e le quattro foto JPEG della prova precedente senza scrivere file. I test confrontano le impronte SHA-256 e registrano nei log eventuali differenze di rendering JPEG tra piattaforme. Preparano i blocchi della richiesta, compreso l’ingrandimento delle foto, senza istanziare il client Anthropic.

[La base di confronto](../tests/fixtures/phase6.json) contiene i campi valutati dopo la validazione della fase 6. Il test esegue due verifiche per file.

1. Ripassa i soli campi archiviati nel validatore. In assenza di nuove letture devono rimanere 60 campi corretti su 64 e quattro omissioni.
2. Aggiunge sulle foto riscontri simulati dalle righe che il generatore ha disegnato. Gli importi provengono dalle celle stampate, separatamente dalla tabella dei valori attesi. Il test verifica anche i suggerimenti sulle righe incollate.

| Foto | Dati mancanti da recuperare se la riga è leggibile |
| --- | --- |
| Luce | Quota fissa del periodo di 16,00 €, distinta dal prezzo mensile di 8,00 € |
| Cedolino con straordinari | Lordo di 2.342,80 € |
| Cedolino con rimborso | Lordo di 1.085,40 € e INPS di 99,75 € |

[I controlli aggiuntivi](../tests/extraction-evidence.test.ts) verificano separatamente il conflitto INPS con l’IRPEF lorda, i totali discordanti, l’esclusione di dati ambigui e il percorso di testo oscurato. Il recupero dei quattro valori dipende dalla presenza di righe leggibili. La suite non misura la precisione della lettura IA. La fase 6 è il riferimento per la successiva prova con il modello.

## Fase 8 · verifica IA sugli stessi facsimili

La [verifica dedicata](https://github.com/lepefy-labs/Veredoc/blob/679d15c74a1d19e5cefa3dfb57d4f2457a7458c7/scripts/extraction/verify-facsimiles.mjs) era circoscritta a un singolo rilascio di produzione e a una breve finestra temporale. Nessun caricamento, percorso esterno o documento reale è ammesso. Prima di contattare Anthropic controlla il modello configurato, il formato, le otto impronte e i risultati archiviati della fase 6. Per ciascun file invoca una volta il provider applicativo, con la sua normale politica di retry tecnico. I valori attesi e le righe del generatore restano fuori dal prompt.

Nei log della build, `QA8 verified` conferma i controlli preliminari. Le otto righe `QA8 file` riportano i campi corretti prima e dopo, le quattro omissioni precedenti, le variazioni di validazione e gli errori. In `details` ogni voce indica l’esito, la lettura numerica del campo principale e il valore numerico dopo la validazione. Non si registrano le risposte integrali. Controllare le quattro righe `QA8 group` e la presenza di `QA8 complete 8` per distinguere una prova completa da una interruzione. L’esito della pubblicazione è indipendente dai risultati del modello.

## Fase 9 · nuove impaginazioni e qualità fotografica

La fase 8 ha ottenuto 64 campi corretti su 64 dopo la validazione sul lotto precedente. Il nuovo lotto cambia le impaginazioni e i contenuti. Il confronto a parità di documento è possibile tra le quattro versioni della stessa pagina.

- Gas con riepilogo e scontrino su un foglio. Prezzo medio e quota fissa complessiva includono la rete. Il riferimento per la vendita è 0,415000 €/Smc e 17,00 € nel bimestre.
- Luce con consumi nella fascia laterale e canone TV separato. La data del pagamento precedente è visibile, la scadenza corrente è assente.
- Cedolino con premio, netto in alto e due tabelle affiancate.
- Cedolino con rimborso esente, ritenute prima delle competenze e IRPEF netta pari a zero.

Le [pagine](../tests/fixtures/layouts9.json) sono disegnate da zero con dati inventati. Il [generatore](../tests/fixtures/variants.mjs) rende ogni pagina con gli stessi testi in PDF e come foto simulata. I [valori attesi](../tests/fixtures/phase9.json) sono separati dalle immagini e dal prompt.

| Versione | Larghezza | Rotazione | JPEG | Sfocatura sigma |
| --- | ---: | ---: | ---: | ---: |
| Nitida | 1800 px | 0,8° | 94 | 0 |
| Media | 1230 px | −3,2° | 70 | 0,55 |
| Difficile | 870 px | 5,6° | 42 | 0,85 |

Anche rumore e ombra aumentano insieme. Il layout resta intero. I livelli simulano condizioni combinate e non isolano la causa di un errore. L’unità di misura è il campo presente sul facsimile di riferimento, anche se la degradazione ne ostacola la lettura. Sono 128 campi su 16 prove, oltre alle quattro scadenze assenti da controllare a parte. Riportare anche gli esiti per singolo file. Si tratta di quattro documenti distinti e di una sola lettura per versione.

La [verifica della fase 9](https://github.com/lepefy-labs/Veredoc/blob/6297feaf1163ef4d59d057a22d974c2d0612a16b/scripts/extraction/verify-facsimiles.mjs) richiede 16 file distinti e il modello configurato `claude-haiku-4-5`. Non accetta allegati esterni. Per controllare una sessione confrontare le impronte `Corpus9` della [CI](../tests/extraction-variants.test.ts) con `QA9 file` nei log della build. Verificare che siano presenti le sedici righe, i quattro gruppi e `QA9 complete 16`. La chiave `details` conserva esito e importi numerici prima e dopo i controlli per le sole differenze e anomalie. La CI verifica la costruzione dei file senza invocare il provider. Il rilascio della fase 9 è limitato nel tempo e non modifica il prompt o le regole di estrazione.

## Fase 10 · verifica sullo stesso lotto

Riferimento della fase 9 dopo i controlli, con 109 campi corretti su 128, 8 errati e 11 omessi. La luce presenta anche due date inventate su quattro casi di assenza. Sette versioni sono prive di errori nei campi esaminati.

| Documento | PDF | Nitida | Media | Difficile |
| --- | ---: | ---: | ---: | ---: |
| Gas | 8 | 6 | 6 | 6 |
| Luce | 7 | 8 | 8 | 7 |
| Premio | 8 | 8 | 8 | 8 |
| Rimborso | 8 | 6 | 0 | 7 |

Il [lotto di verifica](https://github.com/lepefy-labs/Veredoc/blob/b5332023c4eeb9c8cef0629497e3c05affea44ba/scripts/extraction/verify-facsimiles.mjs) usa gli stessi input, riferimenti, modello e [criteri](../scripts/extraction/score.ts). Confrontare le 16 impronte `QA10 file` con `Corpus9` in CI e con la sessione precedente. Richiedere i quattro gruppi e `QA10 complete 16`. Contare a parte le date inventate e le risposte interamente escluse. `gasVerified` indica se il controllo sulla sola vendita è superato. `dateCandidate` segnala la presenza di una proposta di scadenza prima dei controlli. Consumo di token, durata in millisecondi e numero di righe scartate riguardano solo questi facsimili. Le righe temporanee del modello non vengono pubblicate.

Le [regressioni](../tests/extraction-safeguards.test.ts) includono aggregati con rete, conferme parziali, date contraddittorie, ritenute confuse con l’imposta lorda e righe facoltative malformate. Nei test sul vecchio archivio della fase 6 si misurano separatamente l’astensione senza riscontri e l’uso di trascrizioni simulate. Queste simulazioni non entrano nelle 16 letture IA.

Per confrontare altri modelli, congelare il lotto e le annotazioni, usare il medesimo validatore e separare i risultati per modello, tipo e formato. Registrare errori, omissioni, dati inventati, costo e latenza per documento. Verificare su nuovi layout indipendenti prima di decidere una sostituzione. I moduli OpenAI e Gemini sono ancora segnaposto.

## Fase 11 · confronto dei modelli Haiku

Il [riferimento 4.5](../tests/fixtures/haiku45.json) riporta i risultati del commit [b533202](https://github.com/lepefy-labs/Veredoc/commit/b5332023c4eeb9c8cef0629497e3c05affea44ba) per ciascuna delle 16 varianti sintetiche. Tutte le risposte erano utilizzabili. Su 128 valori presenti, 122 corretti, uno errato e cinque omessi. Nessuna scadenza aggiunta. Le letture hanno richiesto 109.532 token in ingresso e 16.605 in uscita, con mediana di 8,651 secondi.

La [prova 5.5](https://github.com/lepefy-labs/Veredoc/blob/7978d0615505412623b9acd7c59e2451a4eb7467/scripts/extraction/verify-facsimiles.mjs) richiede la corrispondenza di tutti i nomi e SHA-256 prima di inviare file. Stesso ordine, prompt, trattamento delle foto, limite di 4.096 token in uscita, validazione e punteggio. Il programma usa le impostazioni di ragionamento predefinite del modello e disattiva i tentativi automatici per limitare il lotto a 16 richieste. Se il modello non è disponibile, si interrompe senza sostituirlo. Nessun cambio di modello nel percorso utenti.

Verificare nei log della build il modello restituito in `QA11 resolved`, sedici record `QA11 file`, quattro gruppi, le metriche `QA11 candidate` e `QA11 complete 16`. Controllare anche le impronte `Corpus9` della CI. Le risposte non valide contano come omissioni sui campi leggibili. Una mancata disponibilità del servizio non costituisce una misura della precisione del modello. Riportare gli errori rispetto ai campi assenti separatamente e le versioni senza anomalie. Confrontare i casi peggiorati oltre al punteggio complessivo.

Le [metriche](../scripts/extraction/haiku-metrics.mjs) usano il listino standard in USD per milione di token del 22 dicembre 2026. Per [4.5](https://platform.claude.com/docs/en/models/haiku-4-5/overview) 1 in ingresso e 5 in uscita. Per [5.5](https://platform.claude.com/docs/en/models/haiku-5-5/overview) 0,10 e 0,50 fino a 100.000 token di ingresso per richiesta, poi 0,50 e 2,50. Nessuna cache esplicita né tariffa Batch. Sommare i costi per file usando le quantità effettive di ciascun modello. Escludere infrastruttura e imposte.

I tempi vanno dall’inizio della preparazione dell’input fino al controllo della risposta. Sono misure di due build distinte, con una sola lettura per versione. Latenza e accuratezza osservate su questi quattro layout non garantiscono gli stessi risultati su nuovi documenti.

### Risultato sul lotto sintetico

| Modello | Campi esatti | File senza anomalie | Date aggiunte | Tempo medio | Mediana | Costo API stimato |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Haiku 4.5 | 122/128 | 11/16 | 0/4 | 9,17 s | 8,65 s | 0,19256 USD |
| Haiku 5.5 | 128/128 | 16/16 | 0/4 | 9,29 s | 8,43 s | 0,03442 USD |

Haiku 5.5 ha usato 148.192 token in ingresso e 39.204 in uscita. Il massimo in uscita è stato 3.697 token. Le 16 risposte sono terminate regolarmente. Il miglioramento comprende le due quote di vendita gas, il fornitore della luce e tre trattenute. I risultati si riferiscono a questi soli facsimili.

## Fase 12 · modello applicativo

Le nuove analisi usano `claude-haiku-5-5` con lo stesso prompt, la stessa preparazione delle immagini e gli stessi controlli. Il limite di risposta è passato da 4.096 a 8.192 token per lasciare spazio al ragionamento nei documenti lunghi, come indicato nella [guida alla migrazione](https://platform.claude.com/docs/en/models/haiku-5-5/migration-guide). La misura precedente riguarda la configurazione da 4.096 token.

La [verifica in build](../scripts/extraction/check-model.mjs) controlla la selezione del modello senza inviare file. Il [test del provider](../tests/anthropic-migration.test.ts) simula il trasporto HTTP, incluse risposte interrotte. Per verificare l’esecuzione dei nuovi lavori usare modello, durata e token in `ai.analysis_completed`. Le riprese da checkpoint riusano l’estrazione già validata.

## Prova su documenti integrali e fotografie

1. In un ambiente di prova autorizzato usare un insieme indipendente con fornitori e impaginazioni differenti, PDF nativi, scansioni e foto. Controllare ogni pagina, livello testuale, metadati, codici e QR. Escludere i campioni dubbi.
2. Prima dell’analisi annotare separatamente i dati visibili, quelli assenti e quelli illeggibili. Verificare i riferimenti con un secondo lettore. Registrare versione del modello, prompt, tipo di file e famiglia di documento.
3. Confrontare la prima estrazione validata in `rawExtracted` con i riferimenti prima delle modifiche manuali. Contare a parte errori di elaborazione e classificazione. Per importi usare centesimi, per prezzi la precisione stampata, per date e periodi gli estremi normalizzati e per consumi anche l’unità.
4. Per famiglia e campo riportare corretti, errati e omessi su tutti i valori leggibili, includendo omissioni dovute a errori di elaborazione. Riportare separatamente valori inventati sui campi assenti e campi non valutabili. Pubblicare solo conteggi aggregati e dimensioni del campione.
### Esecuzione in ambiente di prova riservato

La prova resta senza misurazioni reali finché mancano campioni idonei ed esiti IA verificabili. I test CI di `tests/extraction-score.test.ts` simulano il trasporto senza credenziali reali. Non producono dati sulla qualità del modello.

Il programma `scripts/extraction/run.ts` è separato dall’applicazione. Non richiede accesso a utenti, archivio di produzione o database. Usare un volume privato, esterno al repository. Conservare separatamente il verbale di revisione, la provenienza e la versione del codice. Non inserire file, etichette o risposte in Git, log o artefatti CI.

- Includere PDF integrali e vere foto ottenute con fotocamera. Per le foto il percorso applicativo accetta un singolo JPEG o PNG per analisi. Usare un documento interamente visibile in una foto. Una pagina esportata dal PDF non conta come fotografia.
- Verificare che ogni pagina, livello OCR, annotazione, metadato e immagine residua sia privo di identificativi. Controllare anche barcode, QR, firme, riferimenti di fornitura, ubicazioni, testi liberi, indirizzi, dati bancari e dettagli che consentano di riconoscere una persona. Verificare sfondi, riflessi e miniature delle foto. Escludere versioni con oscuramenti reversibili. Le verifiche tecniche sul file sono parziali e non attestano l’anonimato.
- Usare un identificatore SHA-256 dei byte già anonimizzati come nome del file, senza estensione. Il formato viene letto dal contenuto. I duplicati identici sono rifiutati. Separare manualmente documenti distinti e varianti dello stesso documento nel disegno del campione.
- Preparare `manifest.json` con i campi booleani `independentReview`, `realDocuments`, `anonymizationReviewed`, `completeDocuments` confermati soltanto a revisione conclusa. `approvedForModel` è separato e resta falso fino ad autorizzazione esplicita. Ogni elemento di `items` richiede `sha256`, `pages`, `format` (pdf o photo), `type` (tipo Veredoc), `expected` e, per le foto, `cameraOriginal` vero.
- In `expected` riportare tutte le chiavi restituite da [reviewFields](../lib/ai/review.ts) per il tipo. Usare chiavi piatte anche per `consumi.valore`. Riferimenti leggibili in stringhe, con virgola decimale e precisione stampata. Elettricità in kWh e gas in Smc. Periodi con anno esplicito, date GG/MM/AAAA. Usare `null` per assente, `"?"` per illeggibile e `"#"` per oscurato. Lo zero esplicito è `"0"`. Un caso senza alcun riferimento leggibile non riceve un punteggio.

L’operatore dell’ambiente cloud usa Node 22 con le dipendenze del progetto. Ogni modalità controlla l’intero lotto prima di elaborarlo.

```sh
node --experimental-strip-types scripts/extraction/run.ts check /private/batch
node --experimental-strip-types scripts/extraction/run.ts replay /private/batch
node --experimental-strip-types scripts/extraction/run.ts live /private/batch 4
```

- `check` controlla manifest, impronte, dimensione, formato, numero di pagine e alcuni metadati senza contattare il modello.
- `replay` usa solo le prime estrazioni già disponibili. In `first-pass.json`, `results` associa ogni impronta a un oggetto con `rawExtracted` oppure `failed` vero. Verificare esternamente provenienza, versione e corrispondenza dei risultati. Le analisi già corrette non sono ammesse.
- `live` richiede la configurazione Anthropic di prova, con lo stesso modello della versione in esame. L’ultimo argomento è il numero esatto di documenti autorizzati, quattro nell’esempio. Il client può effettuare un nuovo tentativo tecnico. La modalità usa il provider applicativo con il file completo, senza trascrizioni o valori attesi nel prompt. Registra il modello configurato e l’impronta del sorgente del provider. Non avviare in CI o produzione.

### Interpretazione del risultato

I gruppi `bill_pdf`, `bill_photo`, `payroll_pdf` e `payroll_photo` restano distinti. `accuracy` è la quota dei campi leggibili corretti sul totale dei leggibili, comprese le omissioni. Senza riferimenti leggibili è null. Il denominatore riguarda i campi, non il numero di file. Controllare sempre anche i risultati per singola voce.

`failed` conta gli errori di esecuzione, `wrongType` i tipi diversi da quello atteso, `invalid` gli output non validabili. `classified` comprende i tipi riconosciuti anche se la validazione fallisce. `validated` misura gli output utilizzabili. Per campi assenti distinguere `absent` (lasciato vuoto), `invented` (valorizzato) e `unavailable` (risposta inutilizzabile). Riportare `filledRedacted` separatamente. La verifica riguarda i valori esposti dalla prima estrazione validata, prima dei controlli di coerenza e delle correzioni umane.
