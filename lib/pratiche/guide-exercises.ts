import { structuredGuides } from "./event-guides.ts";
import type { GuideOutcome, GuidePath } from "./guide-paths.ts";
import type { Lab } from "./guide-labs.ts";

// Each exercise omits one field of a reviewed example. The solution and its
// explanation come from the same outcome as the user's preparation sheet.
type Prompt = [choice: string, caseName: string, context: string, fieldLabel: string, alternative: string, lab?: Lab];
const prompts: Record<string, Prompt[]> = {
  ...Object.fromEntries(structuredGuides.map(entry => [entry.versionId, entry.prompts])),
  pv_isee_1: [
    ["Sì, ho entrambi", "Conto corrente", "La banca indica un saldo finale di 1.240 € e una media annua di 2.035,60 €. Quale cifra indica la giacenza media?", "Giacenza media 2024", "1.240,00 €"],
    ["Mi manca un dato", "Certificazione incompleta", "Il prospetto mostra solo il saldo. Come completi la scheda di preparazione?", "Giacenza media 2024", "680,00 € come il saldo"],
    ["Casa in affitto", "Affitto", "Il canone è costante per dodici mesi. Quale valore annuo ottieni?", "Canone annuo", "550 €", "rent"],
  ],
  pv_isee_corrente_1: [
    ["No o devo controllare", "Attestazione scaduta", "L’attestazione non copre il giorno del controllo. Da dove riparti?", "Da preparare", "Solo ricevuta della vecchia DSU"],
    ["Lavoro o redditi", "Fine del lavoro", "Quale documento dimostra quando è terminato il rapporto?", "Prova", "Prima busta paga del rapporto"],
    ["Patrimonio, anche insieme ai redditi", "Variazione patrimoniale", "Il CAF deve confrontare la situazione dell’intero nucleo. Che cosa raccogli?", "Da raccogliere", "Solo il saldo del conto principale"],
  ],
  pv_assegno_unico_1: [
    ["No o non ne sono sicuro", "Prima domanda", "Il genitore ha controllato il portale e non trova richieste. Quale stato annoti?", "Domanda", "Domanda accolta"],
    ["È nato un altro figlio", "Secondo figlio", "Una famiglia con una domanda già accolta ha un altro bambino. Cosa cambia nella scheda?", "Variazione", "Nessuna variazione da comunicare"],
    ["Un figlio compie 18 anni", "Maggiore età", "Il figlio frequenta ancora le superiori. Quale situazione descrive il caso?", "Situazione", "Percorso scolastico concluso"],
  ],
  pv_bonus_nido_1: [
    ["Devo ancora fare domanda", "Prima richiesta", "Un solo genitore sostiene direttamente le rette. Chi indichi in questo esempio?", "Richiedente", "Genitore che non sostiene la spesa"],
    ["Ho fattura e ricevuta", "Pagamento a novembre", "La fattura è per la frequenza di ottobre. A quale mese abbini il pagamento?", "Retta", "Novembre 2026", "fees"],
    ["Ho solo la fattura", "Fattura senza ricevuta", "Il genitore ha pagato con bonifico ma ha salvato solo la fattura. Quale prova manca?", "Da recuperare", "Copia della stessa fattura"],
  ],
  pv_bonus_nuovi_nati_2026_1: [
    ["Sì, prima dell’apertura", "Nascita a gennaio", "Caso storico del 2026, prima dell’apertura del servizio. Qual era il termine speciale?", "Termine speciale", "31 dicembre 2026"],
    ["Sì", "Genitori conviventi", "Entrambi i genitori vogliono presentare la richiesta per lo stesso figlio. Come si organizzano?", "Richiedente scelto", "Due domande separate"],
    ["No", "Genitori non conviventi", "Nell’esempio il bambino vive con un solo genitore. Quale scegli?", "Richiedente", "Genitore B"],
  ],
  pv_bonus_sociale_1: [
    ["Gas centralizzato del condominio", "Gas condominiale", "L’avviso riguarda il riscaldamento comune. Quale dato chiedi?", "Dato richiesto", "PDR della cucina privata"],
    ["Luce o gas", "Bonus elettrico", "Considera circa tre o quattro mesi dall’attestazione. Quando ricontrolli le fatture?", "Periodo indicativo di controllo", "Febbraio 2026"],
    ["Acqua", "Bonus idrico", "Considera circa sei o sette mesi dall’attestazione. Quando ricontrolli le fatture?", "Periodo indicativo di controllo", "Giugno–luglio 2026"],
  ],
  pv_lettura_bolletta_1: [
    ["Il prezzo dell’offerta gas", "Prezzo del gas", "Il totale è 76 €, ma solo 36 € sono vendita variabile. Quale rapporto usi?", "Media per la sola vendita variabile", "76 € ÷ 80 Smc = 0,95 €/Smc", "gas"],
    ["I periodi hanno durate diverse", "Consumi di luce", "I periodi hanno durate diverse. Qual è la media giornaliera comune?", "Media in entrambi i periodi", "6 kWh al giorno", "daily"],
    ["C’è un ricalcolo", "Ricalcolo", "La fattura aggiunge un importo a debito. Quanto paghi nell’esempio?", "Totale dell’esempio", "56 €", "adjustment"],
  ],
  pv_voltura_subentro_1: [
    ["Sì, cambia solo il titolare", "Cambio di titolare", "Il gas è ancora attivo e cambia l’intestatario. Quale operazione chiedi?", "Operazione", "Subentro con riattivazione"],
    ["Sì, la fornitura è cessata", "Contratto cessato", "Il contatore è già stato usato ma la fornitura è stata chiusa. Come la riattivi?", "Operazione", "Voltura senza riattivazione"],
    ["Mai attivata o stato incerto", "Casa nuova", "Vedi il contatore ma non conosci lo storico. Cosa resta da chiarire?", "Da confermare", "Solo il nome del venditore"],
  ],
  pv_residenza_1: [
    ["No, sono l’unico adulto", "Data del trasloco", "Il contratto è firmato il primo ottobre, ma la persona inizia ad abitare nella casa l’8. Quale data indica il trasferimento?", "Trasferimento effettivo", "1 ottobre 2026"],
    ["Manca una convalida", "Convalide ANPR", "Il dichiarante aspetta la conferma degli altri due adulti. Cosa manca?", "Da fare", "Nessuna convalida", "adults"],
    ["Sì, hanno convalidato", "Invio al Comune", "La richiesta risulta inviata. Non è arrivato alcun esito degli accertamenti. Come annoti lo stato?", "Verifiche comunali", "Già concluse con esito positivo"],
  ],
  pv_certificati_1: [
    ["Ente pubblico o gestore di servizio pubblico", "Richiesta del Comune", "Quale alternativa al certificato controlli per prima?", "Da verificare", "Acquisto immediato del bollo"],
    ["Sì, è previsto per il mio uso", "Esenzione confermata", "L’uso è compreso fra le esenzioni applicabili. Quale modalità selezioni?", "Modalità", "In bollo"],
    ["No o non lo so", "Consegna del certificato", "Il destinatario chiede il certificato digitale. Quale file consegni?", "File da consegnare", "Solo ricevuta del pagamento"],
  ],
  pv_permesso_famiglia_1: [
    ["Sì, ho la ricevuta", "Dopo la consegna", "La ricevuta è al sicuro. Cosa controlli sulla convocazione?", "Prossimo controllo", "Solo il giorno della spedizione"],
    ["Primo rilascio dopo il ricongiungimento", "Primo rilascio", "Dopo il ricongiungimento, quale ufficio contatti per il modulo dell’esempio?", "Modulo 1", "Ufficio tributi del Comune"],
    ["Rinnovo", "Rinnovo", "La copia del titolo è pronta ma manca la dichiarazione. Quale stato annoti?", "Dichiarazione del familiare", "Già allegata"],
  ],
  pv_ricongiungimento_1: [
    ["Sì, il familiare è ancora all’estero", "Nulla osta rilasciato", "Il coniuge è ancora all’estero. Qual è il passaggio successivo?", "Passo successivo", "Rinnovo del permesso in Italia"],
    ["Figlio minorenne", "Figlio minorenne", "Hai già l’atto di nascita. Quale altro aspetto familiare verifichi?", "Da verificare", "Solo la scadenza del contratto di casa"],
    ["Coniuge", "Coniuge", "Hai il titolo attuale e quello precedente. Cosa ricostruisci confrontando le date?", "Controllo", "Solo la data del matrimonio"],
  ],
  pv_controllo_permesso_1: [
    ["No o la ricerca non dà esito", "Ricerca senza esito", "Serve assistenza per il kit postale. A chi puoi rivolgerti?", "Alternativa", "All’ufficio tributi"],
    ["Pratica di 10 caratteri", "Numero pratica", "Conta i caratteri del codice mascherato, senza inserire codici veri.", "Lunghezza", "12 caratteri"],
    ["Assicurata di 12 caratteri", "Assicurata postale", "Conta i caratteri del codice mascherato, senza inserire codici veri.", "Lunghezza", "10 caratteri"],
  ],
  pv_cittadinanza_residenza_1: [
    ["Conoscenza dell’italiano", "Prova linguistica", "Hai solo l’attestato di frequenza. Come annoti lo stato della certificazione?", "Certificazione B1", "Già verificata"],
    ["Cittadino di un Paese UE", "Periodo di residenza UE", "Calcola la durata fra le due date, senza dedurre il diritto alla cittadinanza.", "Durata da documentare", "4 anni"],
    ["Caso ordinario di cittadino extra UE", "Periodo di residenza extra UE", "Calcola gli anni trascorsi tra le date indicate, senza contare due volte gli estremi.", "Durata", "10 anni"],
  ],
};

export type Exercise = {
  caseName: string; context: string; field: number; alternative: string; lab?: Lab;
  outcome: GuideOutcome;
};

export function guideExercises(edition: string, path: GuidePath): Exercise[] {
  if (!Object.hasOwn(prompts, edition)) return [];
  const outcomes = path.options.flatMap(option => "fields" in option ? [option] : option.options);
  return prompts[edition].flatMap(([choice, caseName, context, fieldLabel, alternative, lab]) => {
    const outcome = outcomes.find(item => item.choice === choice);
    if (!outcome) return [];
    const field = outcome.fields.findIndex(([label]) => label === fieldLabel);
    return field < 0 ? [] : [{ caseName, context, field, alternative, lab, outcome }];
  });
}
