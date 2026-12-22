// Temporary transcriptions come from the same model. Match the literal
// labels and reconcile the printed amounts before trusting a summary.
type Row = Record<string, unknown>;
function record(x: unknown): Row {
  return x && typeof x === "object" && !Array.isArray(x) ? x as Row : {};
}
function label(x: unknown) {
  return typeof x === "string" ? x.toLowerCase().trim().replace(/\s+/g, " ").replace(/[?:]$/, "").trim() : "";
}

function day(x: unknown) {
  const iso = label(x).replace(/^(\d\d)\/(\d\d)\/(\d{4})$/, "$3-$2-$1");
  return /^(?:19|20)\d\d-\d\d-\d\d$/.test(iso) && Number.isFinite(Date.parse(iso)) &&
    new Date(iso).toISOString().slice(0, 10) === iso ? iso : null;
}

export function dueDate(root: Row) {
  const candidate = day(root.scadenza);
  const items = root.date_documento;
  if (!candidate || !Array.isArray(items)) return null;
  let found = false;
  for (const item of items) {
    const { nome, data } = record(item);
    const title = label(nome);
    const date = day(data);
    if (/^(?:quando scade|scade il|scadenza(?: (?:del |di )?pagamento| (?:della )?(?:bolletta|fattura))?|data (?:di )?scadenza(?: pagamento)?|(?:da )?pagare entro(?: il)?|pagamento entro(?: il)?)$/.test(title)) {
      if (date !== candidate) return null;
      found = true;
    } else if (date === candidate || (date && date > candidate && /emess[ao]|emissione/.test(title))) return null;
  }
  return found ? candidate : null;
}

export const priceKey = "materia_energia.quota_variabile_prezzo_kwh";
export const feeKey = "materia_energia.quota_fissa_eur";
export function gasNeedsReview(value: unknown) {
  const data = record(value);
  if (data.tipo !== "gas") return false;
  const energy = record(data.materia_energia);
  const edited = data.correzioni;
  const doubtful = data.campi_ambigui;
  return [priceKey, feeKey].some((key) =>
    (Array.isArray(doubtful) && doubtful.includes(key)) ||
    typeof energy[key.split(".")[1]] !== "number" ||
    (data.vendita_gas_verificata !== true && !(Array.isArray(edited) && edited.includes(key))));
}

const cents = (x: number) => Math.round(x * 100);
function positiveAmount(x: unknown): x is number {
  return typeof x === "number" && Number.isFinite(x) && x >= 0 && x < 1e10;
}
function money(x: unknown): x is number {
  return positiveAmount(x) && Math.abs(x * 100 - cents(x)) < 0.0001;
}
const sale = /^(?:di cui )?(?:(?:spesa per (?:la )?)?vendita (?:di |del )?gas(?: naturale)?|materia (?:prima )?gas(?: naturale)?)$/;
const fixed = /^(?:quota fissa (?:di )?(?:vendita|materia|commercializzazione)|commercializzazione fissa)(?: (?:di |del )?gas(?: naturale)?)?(?: del periodo)?$/;

export function gasSale(raw: unknown, quantity: number | null, unit: string) {
  const table = record(raw);
  const variable = record(table.consumi);
  const fixedRow = record(table.fissa);
  const rate = variable.prezzo;
  const amount = variable.importo;
  const fee = fixedRow.importo;
  if (!sale.test(label(variable.nome)) || !positiveAmount(quantity) || quantity === 0 || unit.toLowerCase() !== "smc" ||
      !positiveAmount(rate) || !money(amount) || Math.abs(cents(rate * quantity) - cents(amount)) > 1 ||
      !(fixed.test(label(fixedRow.nome)) || sale.test(label(fixedRow.nome))) || !money(fee)) return null;

  // If a printed sale total or the two parent rows are present they
  // must support the split. Never derive a missing value by subtraction.
  const total = (cents(amount) + cents(fee)) / 100;
  const hasTotal = table.totale != null;
  if (hasTotal && (!money(table.totale) || cents(table.totale) !== cents(total))) return null;
  for (const [parent, network, part] of [
    [table.consumo_complessivo, table.rete_consumo, amount],
    [table.fissa_complessiva, table.rete_fissa, fee],
  ] as const) {
    if (parent == null && network == null) continue;
    if (!money(parent) || !money(network) || cents(parent) !== cents(part) + cents(network)) return null;
  }
  // Two identical "di cui" labels require corroborating printed totals.
  if (!hasTotal && !fixed.test(label(fixedRow.nome)) &&
      (table.consumo_complessivo == null || table.fissa_complessiva == null)) return null;
  return { rate, amount, fee, total: hasTotal ? total : null };
}
