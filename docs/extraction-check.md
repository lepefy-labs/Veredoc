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
