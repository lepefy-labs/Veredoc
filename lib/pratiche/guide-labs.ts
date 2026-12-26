type Input = { label: string; initial: string; integer?: boolean; signed?: boolean };
type Model = { title: string; inputs: Input[]; note: string };

export const labs = {
  rent: {
    title: "Da mensile ad annuo",
    inputs: [{ label: "Canone mensile (€)", initial: "550" }],
    note: "L’esempio considera dodici mensilità uguali. Per la DSU verifica il contratto registrato e le eventuali variazioni con il CAF.",
  },
  fees: {
    title: "Confronta fattura e pagamento",
    inputs: [{ label: "Fattura (€)", initial: "310" }, { label: "Bonifico eseguito (€)", initial: "310" }],
    note: "Controlla anche il mese di frequenza e il riferimento alla fattura. La corrispondenza degli importi da sola non garantisce il rimborso.",
  },
  gas: {
    title: "Quanto costa la sola vendita variabile?",
    inputs: [{ label: "Vendita variabile (€)", initial: "36" }, { label: "Consumo (Smc)", initial: "80" }],
    note: "Escludi quota fissa, rete, oneri e imposte. Questa media non basta per confrontare il costo complessivo di due offerte.",
  },
  daily: {
    title: "Confronta due periodi",
    inputs: [{ label: "Prima bolletta (kWh)", initial: "120" }, { label: "Giorni del primo periodo", initial: "30", integer: true },
      { label: "Seconda bolletta (kWh)", initial: "180" }, { label: "Giorni del secondo periodo", initial: "45", integer: true }],
    note: "Le medie sono arrotondate. Controlla se le letture sono stimate o effettive prima di interpretare la differenza.",
  },
  adjustment: {
    title: "Ricalcolo a debito o a credito",
    inputs: [{ label: "Altre voci (€)", initial: "68" }, { label: "Ricalcolo (€), negativo se a credito", initial: "12", signed: true }],
    note: "Inserisci ad esempio −12 per un credito di 12 €. Controlla a quale periodo si riferisce il ricalcolo.",
  },
  adults: {
    title: "Quante convalide mancano?",
    inputs: [{ label: "Adulti incluso il dichiarante", initial: "3", integer: true }, { label: "Altri adulti che hanno confermato", initial: "1", integer: true }],
    note: "Simulazione della procedura online. Controlla lo stato effettivo nella sezione Le tue richieste di ANPR.",
  },
} satisfies Record<string, Model>;
export type Lab = keyof typeof labs;

const money = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR", useGrouping: "always" });
const number = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 4, minimumFractionDigits: 2 });
const euros = (cents: number) => money.format(cents / 100);

export function calculate(lab: Lab, values: string[]): { error: string } | { result: string } {
  const inputs: Input[] = labs[lab].inputs;
  const parsed: number[] = [];
  for (const [i, input] of inputs.entries()) {
    const raw = values[i]?.trim().replace("−", "-").replace(",", ".") ?? "";
    if (!(input.integer ? /^\d{1,4}$/ : /^-?\d{1,7}(?:\.\d{1,2})?$/).test(raw) || (!input.signed && raw.startsWith("-")))
      return { error: input.label + (input.integer ? " richiede un numero intero da 0 a 9999." : " richiede un valore " + (input.signed ? "" : "non negativo ") + "con massimo 7 cifre intere e 2 decimali.") };
    parsed.push(input.integer ? Number(raw) : Math.round(Number(raw) * 100));
  }
  const [a, b, c, d] = parsed;
  switch (lab) {
    case "rent": return { result: euros(a) + " × 12 = " + euros(a * 12) + " all’anno" };
    case "fees": return { result: a === b ? "Gli importi coincidono (" + euros(a) + ")."
      : b < a ? "Il bonifico è inferiore alla fattura di " + euros(a - b) + "."
      : "Il bonifico supera la fattura di " + euros(b - a) + "." };
    case "gas": return b === 0 ? { error: "Il consumo deve essere maggiore di zero." }
      : { result: euros(a) + " ÷ " + number.format(b / 100) + " Smc = " + number.format(a / b) + " €/Smc" };
    case "daily": {
      if (!b || !d) return { error: "Entrambi i periodi devono avere almeno un giorno." };
      const change = a * d === c * b ? "uguale" : a * d < c * b ? "più alto" : "più basso";
      return { result: number.format(a / (100 * b)) + " e " + number.format(c / (100 * d)) +
        " kWh al giorno. Nel secondo periodo il consumo medio è " + change + "." };
    }
    case "adjustment": return { result: euros(a) + (b < 0 ? " − " : " + ") + euros(Math.abs(b)) + " = " + euros(a + b) };
    case "adults": {
      if (!a || b >= a) return { error: "Conta il dichiarante tra gli adulti, ma escludilo dalle conferme degli altri." };
      const left = a - 1 - b;
      return { result: left === 0 ? "Nessun’altra convalida da raccogliere. Verifica l’invio al Comune."
        : left === 1 ? "Manca 1 convalida." : "Mancano " + left + " convalide." };
    }
  }
}
