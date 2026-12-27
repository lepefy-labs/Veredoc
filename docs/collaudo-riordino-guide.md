# Collaudo del riordino delle guide pubbliche

Il riordino riceve un argomento predefinito o una domanda ricostruita dal lessico pubblico e un elenco numerato di istruzioni pubblicate. L’ordine di riferimento è quello editoriale delle prime tre istruzioni. I test automatici fissano le edizioni e simulano gli indici restituiti dal provider.

| Guida | Argomento | Candidati | Risultato da valutare con il provider |
|---|---|---:|---|
| Preparazione DSU | Passaggi | 4 | Conservare accesso, apertura della DSU e verifica prima dell’invio. |
| Bonus nido | Documenti | 5 | Includere sia il documento di spesa sia la prova del pagamento tracciabile. |
| Bonus nido | Passaggi | 4 | Conservare l’ordine fra verifica del richiedente, domanda e allegati. |

Controlli deterministici con al massimo tre candidati. Preparazione DSU per documenti e presentazione, ISEE corrente per passaggi e assegno unico per documenti. Il mock prova quali istruzioni il sistema mostra per un determinato risultato e il rifiuto degli indici non validi.

Per la prova con Anthropic, concordare prima il budget, scegliere il modello e usare un ambiente isolato con account di prova. Registrare adeguatezza delle prime tre istruzioni, ordine dei prerequisiti, fallback, latenza e token. Confrontare i risultati con l’ordine editoriale e promuovere il riordino solo se mantiene la copertura delle istruzioni essenziali e rispetta il budget concordato.

## Fase 31 · Criteri della regressione locale

Per le domande libere, controllare le prime tre istruzioni anche con selezioni incomplete. Quando i termini da mostrare occupano già tutti i posti disponibili o tutti i candidati sono necessari, il server evita la chiamata al modello. Se il modello restituisce un riferimento inesistente si recupera l’ordine locale dell’intero insieme. Non correggere automaticamente un indice fuori intervallo sottraendo uno.

| Domanda | Criterio |
|---|---|
| Di quale anno serve la giacenza media? | La scheda con l’anno esplicito precede le indicazioni generali sui conti. |
| Entro quando devo presentare la domanda NASpI? | Il termine ordinario e il successivo obbligo SIISL restano visibili. |
| Quali sono le scadenze DIS-COLL? | Restano visibili sia la domanda sia il PAD, con i rispettivi eventi di partenza. |
| Come controllo i consumi? | La voce su kWh e Smc precede il confronto economico. |
| Come funziona il subentro? | Con indice inesistente, la distinzione tra utenza attiva e disattivata è recuperata dalla guida. |
| Quali documenti servono per l’assegno unico? | Verificare dati dei figli, pagamento e rimando alla lista in caso di selezione parziale. |

Le prove locali verificano il comportamento del prodotto con risposte simulate. Non misurano il tasso di selezioni valide di Claude in produzione.
