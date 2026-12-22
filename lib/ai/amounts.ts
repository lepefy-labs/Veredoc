type Entry = { nome: string; importo: number; tipo?: string; categoria?: string };
type Amount = number | null;
type Totals = { competenze_totali: Amount; trattenute_totali: Amount };
const cents = (n: number) => Math.round(n * 100);
const clean = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

export function amountLabel(label: string) {
  const name = clean(label).replace(/:$/, "").trim();
  if (/^(?:retribuzione lorda|stipendio lordo|lordo)(?: del mese| mese| mensile| del periodo)$/.test(name) ||
      /^(?:retribuzione mensile lorda|stipendio mensile lordo)$/.test(name)) return "stipendio_lordo";
  if (/^(?:contributi? )?inps (?:a carico (?:del )?)?(?:dipendente|lavoratore)$/.test(name)) return "contributi_inps";
  if (/^irpef netta(?: del mese| mensile| dopo detrazioni| a debito)?$/.test(name)) return "irpef";
  const feeName = name.replace(/ \d{1,2} mes[ei] [x×] \d+,\d{2} €$/, "");
  if (/^(?:quota fissa (?:di )?(?:vendita|materia|commercializzazione)|commercializzazione fissa)(?: (?:del |di )?(?:gas(?: naturale)?|energia(?: elettrica)?|luce))?(?: del periodo)?$/.test(feeName))
    return "materia_energia.quota_fissa_eur";
  return null;
}

function money(n: unknown): n is number {
  return typeof n === "number" && Number.isFinite(n) && Math.abs(n) < 1e10 && Math.abs(n * 100 - cents(n)) <= 0.0001;
}

// These are literal readings, not independent votes. Repeated evidence
// never overrides a disagreement or a missing printed amount.
function evidence(raw: unknown, key: string, rows: Entry[]) {
  const selected = rows.filter((row) => amountLabel(row.nome) === key);
  const proof = Array.isArray(raw) ? raw.filter((row) =>
    typeof row?.nome === "string" && amountLabel(row.nome) === key) : [];
  const values = [...selected, ...proof].map((row) => row.importo as unknown);
  const distinct = new Set(values.filter(money).map(cents));
  const conflict = distinct.size > 1;
  const amount = !conflict && selected.length <= 1 && proof.length <= 1 &&
    values.length > 0 && values.every(money) ? values[0] : null;
  return { amount, conflict };
}

export function payrollColumn(label: string): keyof Totals | null {
  const name = clean(label).replace(/^(?:totale|totali|tot\.?) /, "").replace(/ (?:del mese|mese|mensili)$/, "");
  if (name === "competenze") return "competenze_totali";
  if (name === "trattenute" || name === "ritenute") return "trattenute_totali";
  return null;
}

function printedTotals(columns: unknown): Totals | null {
  if (!Array.isArray(columns) || columns.length !== 2) return null;
  const pair: Totals = { competenze_totali: null, trattenute_totali: null };
  for (const cell of columns) {
    if (!cell || typeof cell.intestazione !== "string") return null;
    const key = payrollColumn(cell.intestazione);
    const n = cell.importo;
    if (!key || pair[key] != null || typeof n !== "number" || !Number.isFinite(n) ||
        Math.abs(n) >= 1e10 || Math.abs(n * 100 - cents(n)) > 0.0001) return null;
    pair[key] = n;
  }
  return pair;
}

// Only use a complete, explicitly labelled pair. A subtraction is a check,
// never a substitute for one of the printed amounts.
export function payrollAmounts(
  primary: Totals & { stipendio_lordo: Amount; contributi_inps: Amount; irpef: Amount },
  net: Amount, columns: unknown, rows: Entry[], previous: unknown,
  proof: unknown, taxes: Amount[]
) {
  const values = { ...primary };
  const ambiguous: string[] = [];
  const pair = printedTotals(columns);
  if (pair && pair.competenze_totali != null && pair.trattenute_totali != null) {
    const earned = pair.competenze_totali, held = pair.trattenute_totali;
    const keys = ["competenze_totali", "trattenute_totali"] as const;
    const conflicts = keys.filter((k) => primary[k] != null && cents(primary[k]) !== cents(pair[k]!));
    const inverted = primary.competenze_totali === held && primary.trattenute_totali === earned;
    const exact = net != null && cents(earned) - cents(held) === cents(net);
    if (!conflicts.length && net != null && !exact) {
      // The detail cannot safely complete an inconsistent summary.
      for (const key of keys) if (primary[key] == null) ambiguous.push(key);
    } else if (!conflicts.length || (inverted && exact)) {
      Object.assign(values, pair);
    } else {
      for (const key of conflicts) {
        values[key] = null;
        ambiguous.push(key);
      }
    }
  }

  const gross = evidence(proof, "stipendio_lordo", rows.filter((row) => row.tipo === "competenza"));
  if (gross.conflict || (gross.amount != null && primary.stipendio_lordo != null &&
      cents(gross.amount) !== cents(primary.stipendio_lordo)) ||
      (primary.stipendio_lordo == null && Array.isArray(previous) && previous.includes("stipendio_lordo"))) {
    values.stipendio_lordo = null;
    ambiguous.push("stipendio_lordo");
  } else if (values.stipendio_lordo == null) values.stipendio_lordo = gross.amount;

  const held = rows.filter((row) => row.tipo === "trattenuta");
  const balanced = net != null && values.competenze_totali != null && values.trattenute_totali != null &&
    cents(values.competenze_totali) - cents(values.trattenute_totali) === cents(net);
  const reconciled = balanced && values.trattenute_totali != null &&
    held.every((row) => money(row.importo) && row.importo >= 0) &&
    held.reduce((sum, row) => sum + cents(row.importo), 0) === cents(values.trattenute_totali);
  for (const key of ["irpef", "contributi_inps"] as const) {
    if (values[key] == null && Array.isArray(previous) && previous.includes(key)) {
      ambiguous.push(key);
      continue;
    }
    const detail = evidence(proof, key, held);
    if (detail.conflict) {
      values[key] = null;
      ambiguous.push(key);
      continue;
    }
    const amount = detail.amount;
    const current = values[key];
    const excessive = (n: Amount) => n != null && values.trattenute_totali != null &&
      values.trattenute_totali >= 0 && cents(n) > cents(values.trattenute_totali);
    const misplacedTax = current != null && excessive(current) &&
      taxes.some((t) => t != null && cents(t) === cents(current));
    if (excessive(amount) || (excessive(current) && !(misplacedTax && reconciled &&
        money(amount) && held.some((row) => amountLabel(row.nome) === key)))) {
      values[key] = null;
      ambiguous.push(key);
      continue;
    }
    if (!money(amount) || amount < 0) continue;
    if (current == null) {
      if (balanced && values.trattenute_totali != null && cents(amount) <= cents(values.trattenute_totali))
        values[key] = amount;
    } else if (cents(current) !== cents(amount)) {
      // Only discard a clearly misplaced tax figure when every printed
      // deduction reconciles. Never solve for a missing contribution.
      if (misplacedTax && reconciled && held.some((row) => amountLabel(row.nome) === key)) {
        values[key] = amount;
        continue;
      }
      values[key] = null;
      ambiguous.push(key);
    }
  }
  if (balanced && values.trattenute_totali != null && values.irpef != null && values.contributi_inps != null &&
      cents(values.irpef) + cents(values.contributi_inps) > cents(values.trattenute_totali) &&
      !held.some((row) => row.importo < 0)) {
    for (const key of ["irpef", "contributi_inps"] as const) {
      values[key] = null;
      ambiguous.push(key);
    }
  }
  return { ...values, ...(ambiguous.length ? { campi_ambigui: ambiguous } : {}) };
}

export function fixedFee(fee: Amount, transport: Amount, rows: Entry[], proof: unknown) {
  const detail = evidence(proof, "materia_energia.quota_fissa_eur",
    rows.filter((row) => !row.categoria || row.categoria === "materia_energia"));
  const value = fee ?? detail.amount;
  const conflict = detail.conflict || (value != null && (detail.amount != null
    ? cents(detail.amount) !== cents(value)
    : value !== 0 && ((transport != null && cents(transport) === cents(value)) ||
      rows.some((row) => /^trasporto\b/.test(clean(row.nome)) && cents(row.importo) === cents(value)))));
  return { value: conflict ? null : value, conflict };
}
