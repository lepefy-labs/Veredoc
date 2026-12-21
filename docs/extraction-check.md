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

## Prova futura sui file completi

1. In un ambiente di prova autorizzato usare un insieme indipendente con fornitori e impaginazioni differenti, PDF nativi, scansioni e foto. Controllare ogni pagina, livello testuale, metadati, codici e QR. Escludere i campioni dubbi.
2. Prima dell’analisi annotare separatamente i dati visibili, quelli assenti e quelli illeggibili. Verificare i riferimenti con un secondo lettore. Registrare versione del modello, prompt, tipo di file e famiglia di documento.
3. Confrontare la prima estrazione validata in `rawExtracted` con i riferimenti prima delle modifiche manuali. Contare a parte errori di elaborazione e classificazione. Per importi usare centesimi, per prezzi la precisione stampata, per date e periodi gli estremi normalizzati e per consumi anche l’unità.
4. Per famiglia e campo riportare corretti, errati e omessi su tutti i valori leggibili, includendo omissioni dovute a errori di elaborazione. Riportare separatamente valori inventati sui campi assenti e campi non valutabili. Pubblicare solo conteggi aggregati e dimensioni del campione.
