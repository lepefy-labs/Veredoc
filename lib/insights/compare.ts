import { conflictingDays } from "../ai/review.ts";
import { gapBetween } from "./period.ts";
import { normalized, numeric, record, type Entry, type Fields, type Missing } from "./series.ts";

export type Row = { label: string; before: string; current: string; change: string };
export type Change = {
  id: string;
  period: string;
  currentPeriod: string;
  previous: string;
  current: string;
  delta: number;
  bars: [number, number] | null;
  headline: string;
  percent: string | null;
  explanation: string;
  rows: Row[];
  details: Row[];
  notes: string[];
  question: string;
  reconciled: boolean;
  impact?: { label: string; amount: string; only: boolean };
  dailyUp?: boolean;
  priceUp?: boolean;
};
export type Comparison = {
  changes: Change[];
  reason?: Missing;
  skipped?: boolean;
  newer?: { id: string; period: string };
};

const euros = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR", useGrouping: "always" });
function cents(value: number) {
  return Math.round(value * 100);
}
function money(n: number) {
  return euros.format(n / 100);
}
function number(n: number, precision = 2) {
  return n.toLocaleString("it-IT", { maximumFractionDigits: precision });
}
function signed(n: number, format: (n: number) => string) {
  return (n > 0 ? "+" : n < 0 ? "−" : "") + format(Math.abs(n));
}

type Pair = { label: string; a: number; b: number; direction: 1 | -1 };
function pair(label: string, a: unknown, b: unknown, direction: 1 | -1 = 1): Pair[] {
  const x = numeric(a), y = numeric(b);
  return x == null || y == null ? [] : [{ label, a: cents(x), b: cents(y), direction }];
}
function effect(p: Pair) {
  return (p.b - p.a) * p.direction;
}
function byMagnitude(x: Pair, y: Pair) {
  return Math.abs(effect(y)) - Math.abs(effect(x));
}
function row(p: Pair): Row {
  return { label: p.label, before: money(p.a), current: money(p.b), change: signed(p.b - p.a, money) };
}
function balances(pairs: Pair[], a: number, b: number) {
  return pairs.length > 0 && pairs.reduce((sum, p) => sum + p.a * p.direction, 0) === a &&
    pairs.reduce((sum, p) => sum + p.b * p.direction, 0) === b;
}

type Line = { label: string; value: number; direction: 1 | -1 };
function lines(data: Fields, pay: boolean) {
  const source = pay ? data.voci : data.voci_dettaglio;
  const items = new Map<string, Line>();
  let complete = Array.isArray(source) && source.length > 0;
  if (Array.isArray(source)) for (const raw of source) {
    const item = record(raw);
    const value = numeric(item.importo);
    if (typeof item.nome !== "string" || !item.nome.trim() || value == null ||
      (pay && item.tipo !== "trattenuta" && item.tipo !== "competenza")) {
      complete = false;
      continue;
    }
    const direction = pay && item.tipo === "trattenuta" ? -1 : 1;
    const label = item.nome.trim().slice(0, 90) + (direction === -1 ? " (trattenuta)" : "");
    const key = direction + "|" + normalized(item.nome);
    const amount = direction === -1 ? Math.abs(value) : value;
    items.set(key, { label, direction, value: (items.get(key)?.value ?? 0) + cents(amount) });
  }
  return { items, complete };
}

function itemChanges(a: Fields, b: Fields, pay: boolean) {
  const from = lines(a, pay), to = lines(b, pay);
  const pairs: Pair[] = [];
  const unmatched: Row[] = [];
  for (const key of new Set([...to.items.keys(), ...from.items.keys()])) {
    const left = from.items.get(key), right = to.items.get(key);
    if (left && right) {
      pairs.push({ label: right.label, a: left.value, b: right.value, direction: right.direction });
    } else {
      const known = left ?? right;
      if (known) unmatched.push({ label: known.label, before: left ? money(left.value) : "—",
        current: right ? money(right.value) : "—", change: right ? "Solo ora" : "Solo prima" });
    }
  }
  return { pairs: pairs.sort(byMagnitude), unmatched, complete: from.complete && to.complete && unmatched.length === 0 };
}

function payroll(a: Fields, b: Fields) {
  return {
    totals: [
      ...pair("Competenze totali", a.competenze_totali, b.competenze_totali),
      ...pair("Trattenute totali", a.trattenute_totali, b.trattenute_totali, -1),
    ],
    components: [
      ...pair("Lordo", a.stipendio_lordo, b.stipendio_lordo),
      ...pair("Contributi INPS", a.contributi_inps, b.contributi_inps, -1),
      ...pair("IRPEF", a.irpef, b.irpef, -1),
      ...pair("Addizionali", a.addizionali, b.addizionali, -1),
      ...pair("Detrazioni", a.detrazioni, b.detrazioni),
    ],
  };
}

function bill(a: Fields, b: Fields, energy: boolean) {
  const from = record(a.materia_energia), to = record(b.materia_energia);
  return {
    totals: [
      ...pair(energy ? "Materia energia" : "Costo del piano", from.totale_eur, to.totale_eur),
      ...pair("Rete e oneri", record(a.rete_e_oneri).totale_eur, record(b.rete_e_oneri).totale_eur),
      ...pair("Imposte", record(a.imposte).totale_eur, record(b.imposte).totale_eur),
      ...pair("Canone RAI", record(a.altro).canone_rai_eur, record(b.altro).canone_rai_eur),
      ...pair("Altre voci", record(a.altro).altri_eur, record(b.altro).altri_eur),
    ],
    components: [
      ...pair("Quota variabile", from.quota_variabile_eur, to.quota_variabile_eur),
      ...pair("Quota fissa", from.quota_fissa_eur, to.quota_fissa_eur),
    ],
  };
}

function usage(a: Fields, b: Fields, service: string, notes: string[]) {
  const rows: Row[] = [];
  function measure(label: string, x: number, y: number, unit: string, precision = 2) {
    const fmt = (n: number) => number(n, precision) + " " + unit;
    const delta = Number((y - x).toFixed(precision));
    rows.push({ label, before: fmt(x), current: fmt(y), change: signed(delta, fmt) });
  }
  const daysA = numeric(a.periodo_giorni), daysB = numeric(b.periodo_giorni);
  const invalidDays = conflictingDays(a.periodo, daysA) || conflictingDays(b.periodo, daysB);
  if (invalidDays) notes.push("Durata da verificare. Medie giornaliere e proiezioni sospese.");
  const days = !invalidDays && daysA != null && daysB != null && daysA > 0 && daysB > 0;
  if (days) {
    measure("Giorni fatturati", daysA, daysB, "gg");
    if (daysA !== daysB) {
      notes.push(`Durate diverse, ${daysA} e ${daysB} giorni. Il totale medio al giorno passa da ${euros.format(Number(a.importo_totale) / daysA)} a ${euros.format(Number(b.importo_totale) / daysB)}. Include anche costi fissi e rettifiche.`);
    }
  }
  if (service !== "luce" && service !== "gas") return rows;
  const from = record(a.consumi), to = record(b.consumi);
  const unit = service === "luce" ? "kWh" : "Smc";
  if (normalized(from.unita) !== unit.toLowerCase() || normalized(to.unita) !== unit.toLowerCase()) {
    notes.push("Unità di consumo assenti o diverse. Non confrontiamo quantità e prezzo unitario.");
    return rows;
  }
  const x = numeric(from.valore), y = numeric(to.valore);
  const px = numeric(record(a.materia_energia).quota_variabile_prezzo_kwh);
  const py = numeric(record(b.materia_energia).quota_variabile_prezzo_kwh);
  if ((x != null && x < 0) || (y != null && y < 0) || (px != null && px < 0) || (py != null && py < 0)) {
    notes.push("Quantità o prezzo negativi. Verifica eventuali rettifiche prima di confrontare i consumi.");
    return rows;
  }
  if (x != null && y != null) {
    measure("Consumi", x, y, unit, 3);
    if (days) measure("Consumo medio al giorno", x / daysA, y / daysB, unit, 3);
    if (days && daysA === daysB && x !== y) notes.push(`A parità di giorni fatturati, i consumi passano da ${number(x, 3)} a ${number(y, 3)} ${unit}.`);
    if (days && daysA !== daysB && x !== y) {
      const daily = Number((y / daysB - x / daysA).toFixed(3));
      notes.push(daily === 0 ? "Il consumo giornaliero è invariato." :
        "Il consumo medio giornaliero è " + (daily > 0 ? "aumentato" : "diminuito") + " di " + number(Math.abs(daily), 3) + " " + unit + ".");
    }
    if (!invalidDays && !days) notes.push("Durata non disponibile per entrambi i periodi. I consumi totali potrebbero coprire un numero diverso di giorni.");
  }
  const estimatedA = numeric(from.mensile_stimato), estimatedB = numeric(to.mensile_stimato);
  if (!invalidDays && !days && estimatedA != null && estimatedB != null) {
    measure("Consumi stimati su 30 giorni", estimatedA, estimatedB, unit, 3);
    if (estimatedA !== estimatedB) notes.push(`A parità di 30 giorni risultano consumi ${estimatedB > estimatedA ? "più alti" : "più bassi"} di ${number(Math.abs(estimatedB - estimatedA), 3)} ${unit} (stima).`);
  }
  if (px != null && py != null) {
    measure("Prezzo unitario", px, py, "€/" + unit, 5);
    // Split the variable charge only when both products reproduce the printed amounts.
    const va = numeric(record(a.materia_energia).quota_variabile_eur);
    const vb = numeric(record(b.materia_energia).quota_variabile_eur);
    if (x != null && y != null && va != null && vb != null && cents(x * px) === cents(va) && cents(y * py) === cents(vb) && (x !== y || px !== py)) {
      const volume = cents(y * px) - cents(va);
      const price = cents(vb) - cents(y * px);
      notes.push(`Quota variabile · ${signed(volume, money)} per la quantità al vecchio prezzo e ${signed(price, money)} per la tariffa sui nuovi consumi.`);
    } else if (px !== py) {
      notes.push(`La tariffa passa da ${number(px, 5)} a ${number(py, 5)} €/${unit}. Il solo prezzo non spiega il totale.`);
    }
  }
  return rows;
}

export function compare(current: Entry, previous: Entry): Change | null {
  if (current.key !== previous.key || current.doc.id === previous.doc.id || previous.period.end >= current.period.start) return null;
  const pay = current.service === "cedolino";
  const a = record(previous.doc.analysis), b = record(current.doc.analysis);
  const old = cents(previous.amount), amount = cents(current.amount);
  const delta = amount - old;
  const energy = current.service === "luce" || current.service === "gas";
  const { totals, components } = pay ? payroll(a, b) : bill(a, b, energy);
  const { pairs, unmatched, complete } = itemChanges(a, b, pay);
  const linesBalance = complete && balances(pairs, old, amount);
  const totalsBalance = (!pay || totals.length === 2) && balances(totals, old, amount);
  const reconciled = linesBalance || totalsBalance;
  const basis = linesBalance ? pairs : totalsBalance ? totals : [...totals, ...components, ...pairs];
  const changed = basis.filter((p) => effect(p) !== 0).sort(byMagnitude);
  const main = changed.find((p) => Math.sign(effect(p)) === Math.sign(delta)) ?? changed[0];
  const other = changed.find((p) => p !== main);
  const metric = pay ? "Netto" : "Totale";
  const headline = metric + (delta === 0 ? " invariato" : " " + money(Math.abs(delta)) + (delta > 0 ? " in più" : " in meno"));
  const ratio = old > 0 ? delta / old * 100 : null;
  const percent = ratio == null || amount < 0 ? null : delta && Math.abs(ratio) < 0.05
    ? "meno dello 0,1%" : signed(Number(ratio.toFixed(1)), (v) => number(v, 1) + "%");
  const notes: string[] = [];
  const measures = pay ? [] : usage(a, b, current.service, notes);
  if (pay && !reconciled) {
    const gross = components.find((p) => p.label === "Lordo");
    const tax = components.filter((p) => p.label === "Contributi INPS" || p.label === "IRPEF");
    if (gross && gross.a === gross.b && tax.length === 2) {
      const increase = tax.reduce((sum, p) => sum + p.b - p.a, 0);
      if (increase) notes.push(`A lordo invariato, contributi e IRPEF sono ${increase > 0 ? "aumentati" : "diminuiti"} di ${money(Math.abs(increase))} in totale.`);
    }
  }
  let explanation = "Le voci confrontabili non mostrano differenze.";
  if (main) {
    const describe = (item: Pair) => item.label + " " + signed(item.b - item.a, money);
    explanation = describe(main) + (other ? " · " + describe(other) : "") + ".";
    if (reconciled) {
      if (!delta) explanation += " Le variazioni si compensano.";
      else if (!other) explanation += " Questa voce spiega la differenza " + (pay ? "nel netto." : "nel totale.");
      else if (changed.length > 2) explanation += " Anche altre voci incidono sulla differenza.";
      if (pay && (main.direction === -1 || other?.direction === -1)) explanation += " Più trattenute riducono il netto, meno trattenute lo aumentano.";
    }
  } else if (!reconciled) {
    explanation = "I dati comuni non bastano per individuare una voce che spieghi la differenza.";
  }
  if (reconciled && !linesBalance && unmatched.length) explanation += " Controlla anche le voci presenti in un solo documento.";
  if (gapBetween(current.period, previous.period)) notes.push("I due periodi non sono consecutivi. Il confronto copre solo i documenti indicati.");
  if (!reconciled) notes.push("Confronto parziale. Le voci lette non ricostruiscono entrambi i totali. Verifica gli originali prima di attribuire una causa.");
  if (unmatched.length) {
    const first = unmatched[0];
    notes.push(`«${first.label}» compare solo ${first.before === "—" ? "nel documento attuale" : "nel precedente"}. Una voce non letta non equivale a zero.`);
  }
  const focus = main?.label ?? unmatched[0]?.label;
  const question = focus ? `«Come è stata calcolata la voce “${focus}” rispetto a ${previous.period.label}? La ritroverò anche nel prossimo periodo?»` :
    `«Quali voci devo controllare per verificare l’importo rispetto a ${previous.period.label}?»`;
  const detail = [...pairs.filter((p) => effect(p) !== 0).map(row), ...unmatched, ...pairs.filter((p) => effect(p) === 0).map(row)];
  if (detail.length > 12) notes.push("Mostriamo fino a 12 voci di dettaglio. Apri i due documenti per la lettura completa.");
  return {
    id: previous.doc.id, period: previous.period.label, currentPeriod: current.period.label,
    previous: money(old), current: money(amount), delta, headline, percent, explanation,
    bars: old >= 0 && amount >= 0 && Math.max(old, amount) > 0
      ? [100 * old / Math.max(old, amount), 100 * amount / Math.max(old, amount)] : null,
    rows: [...totals.sort(byMagnitude).map(row), ...components.sort(byMagnitude).map(row), ...measures],
    impact: reconciled && main ? {label:main.label, amount:signed(effect(main), money), only:changed.length === 1} : undefined,
    dailyUp: measures.some(r => r.label === "Consumo medio al giorno" && r.change.startsWith("+")),
    priceUp: measures.some(r => r.label === "Prezzo unitario" && r.change.startsWith("+")),
    details: detail.slice(0, 12), notes, question, reconciled,
  };
}
