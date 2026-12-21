type Entry = { nome: string; importo: number; tipo?: string; categoria?: string };
type Amount = number | null;
type Totals = { competenze_totali: Amount; trattenute_totali: Amount };
const cents = (n: number) => Math.round(n * 100);
const clean = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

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
  primary: Totals & { contributi_inps: Amount; irpef: Amount },
  net: Amount, columns: unknown, rows: Entry[], previous: unknown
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

  const balanced = net != null && values.competenze_totali != null && values.trattenute_totali != null &&
    cents(values.competenze_totali) - cents(values.trattenute_totali) === cents(net);
  for (const key of ["irpef", "contributi_inps"] as const) {
    if (values[key] == null && Array.isArray(previous) && previous.includes(key)) {
      ambiguous.push(key);
      continue;
    }
    const explicit = key === "irpef"
      ? /^irpef netta(?: del mese| mensile| dopo detrazioni| a debito)?$/
      : /^(?:contributi? )?inps (?:a carico (?:del )?)?(?:dipendente|lavoratore)$/;
    const matches = rows.filter((row) => row.tipo === "trattenuta" && explicit.test(clean(row.nome)));
    // Multiple deductions may be partial amounts. Do not select or add them.
    if (matches.length !== 1) continue;
    const amount = matches[0].importo;
    if (amount < 0 || amount >= 1e10 || Math.abs(amount * 100 - cents(amount)) > 0.0001) continue;
    if (values[key] == null) {
      if (balanced) values[key] = amount;
    } else if (cents(values[key]) !== cents(amount)) {
      values[key] = null;
      ambiguous.push(key);
    }
  }
  return { ...values, ...(ambiguous.length ? { campi_ambigui: ambiguous } : {}) };
}

export function ambiguousFee(fee: Amount, transport: Amount, rows: Entry[]) {
  if (fee == null) return false;
  const labelled = rows.filter((row) => row.categoria !== "rete_oneri" &&
    /^(?:quota fissa (?:di )?(?:vendita|materia|commercializzazione)|commercializzazione fissa)\b/.test(clean(row.nome)) &&
    !/\b(?:rete|trasporto|potenza|contatore|mensile)\b/.test(clean(row.nome)));
  if (labelled.length === 1) return cents(labelled[0].importo) !== cents(fee);
  return fee !== 0 && ((transport != null && cents(transport) === cents(fee)) ||
    rows.some((row) => /^trasporto\b/.test(clean(row.nome)) && cents(row.importo) === cents(fee)));
}
