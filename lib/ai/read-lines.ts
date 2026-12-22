import { amountLabel, payrollColumn } from "./amounts.ts";
import { parseInput, reviewFields } from "./review.ts";

// Browser-only second reading of explicitly labelled rows. Never infer a
// missing value by subtraction or choose between conflicting occurrences.
export function readLines(type: string, text: string) {
  const fields = reviewFields(type);
  const hits = new Map<string, Set<string>>();
  const ambiguous = new Set<string>();
  const add = (key: string, token: string) => {
    const field = fields.find((f) => f.key === key);
    if (!field) return;
    const value = parseInput(field, token);
    if (value == null || value === "") {
      ambiguous.add(key);
      return;
    }
    const options = hits.get(key) ?? new Set<string>();
    options.add(typeof value === "number" ? String(value).replace(".", ",") : value);
    hits.set(key, options);
    if (options.size > 1) ambiguous.add(key);
  };

  const rows = text.slice(0, 12000).split(/\r?\n/).map((s) => s.replace(/[|:\s]+/g, " ").trim());
  const headers = rows.flatMap((s) => {
    const m = /\b(competenze|trattenute|ritenute) (competenze|trattenute|ritenute)$/i.exec(s);
    if (!m) return [];
    return [[payrollColumn(m[1]), payrollColumn(m[2])] as const];
  });
  const columns = headers[0];
  const conflicting = columns && (columns[0] === columns[1] ||
    headers.some(([a, b]) => a !== columns[0] || b !== columns[1]));
  for (const row of rows) {
    const labelled = /^([a-zà-ü ]+(?: \d{1,2} mes[ei] [x×] \d+,\d{2} €)?) €? *(-?[\d.,]+) *€?$/i.exec(row);
    if (labelled) {
      const field = amountLabel(labelled[1]);
      if (field) add(field, labelled[2]);
    }
    if (type === "BUSTA_PAGA") {
      const pair = /^(?:totale|totali)(?: del mese)? €? *(-?[\d.,]+) *€? +€? *(-?[\d.,]+) *€?$/i.exec(row);
      if (pair && conflicting) {
        ambiguous.add("trattenute_totali");
        ambiguous.add("competenze_totali");
      } else if (pair && columns?.[0] && columns[1]) {
        add(columns[0], pair[1]);
        add(columns[1], pair[2]);
      }
      const single = /^(?:totale|totali) (competenze|trattenute|ritenute) €? *(-?[\d.,]+) *€?$/i.exec(row);
      if (single) {
        const key = payrollColumn(single[1]);
        if (key) add(key, single[2]);
      }
      const net = /^(?:totale netto|netto (?:in busta|a pagare|da pagare)) €? *(-?[\d.,]+) *€?$/i.exec(row);
      if (net) add("stipendio_netto", net[1]);
      const month = /^(?:rata|mese di competenza) ([a-z]+ \d{4}|\d{1,2}\/\d{4})(?: id cedolino.*)?$/i.exec(row);
      if (month) add("competenza", month[1]);
      continue;
    }
    const total = /^(totale da pagare|importo da pagare|canone (?:tv|rai)) €? *(-?[\d.,]+) *€?$/i.exec(row);
    if (total) add(/^canone/i.test(total[1]) ? "altro.canone_rai_eur" : "importo_totale", total[2]);
    const due = /^(?:scadenza|scade il|quando scade\?) (\d\d\/\d\d\/\d{4}|\d{4}-\d\d-\d\d)$/i.exec(row);
    if (due) add("scadenza", due[1]);
    const price = /^di cui spesa per (?:la )?vendita (?:di )?(energia elettrica|gas(?: naturale)?) (?:qui )?([\d.,]+) *€ *(?:\/|per ) *(kwh|smc)\.?$/i.exec(row);
    const unit = type === "BOLLETTA_LUCE" ? "kwh" : "smc";
    if (price && price[3].toLowerCase() === unit && /^energia/i.test(price[1]) === (unit === "kwh"))
      add("materia_energia.quota_variabile_prezzo_kwh", price[2]);
    if (type === "BOLLETTA_GAS") {
      const split = /^di cui spesa per (?:la )?vendita (?:di )?gas(?: naturale)? ([\d.,]+) *€ *\/ *(smc|mese) +([\d.,]+) *€$/i.exec(row);
      if (split) {
        if (split[2].toLowerCase() === "smc") add("materia_energia.quota_variabile_prezzo_kwh", split[1]);
        else add("materia_energia.quota_fissa_eur", split[3]);
      }
    }
    const use = /^consumo (?:fatturato|del periodo) ([\d.,]+) (kwh|smc)$/i.exec(row);
    if (use && use[2].toLowerCase() === unit) add("consumi.valore", use[1]);
  }
  if (type === "BUSTA_PAGA" && (ambiguous.has("competenze_totali") || ambiguous.has("trattenute_totali"))) {
    ambiguous.add("competenze_totali");
    ambiguous.add("trattenute_totali");
  }
  const values: Record<string, string> = {};
  for (const [key, options] of hits) if (!ambiguous.has(key)) values[key] = [...options][0];
  return { values, ambiguous: [...ambiguous] };
}
