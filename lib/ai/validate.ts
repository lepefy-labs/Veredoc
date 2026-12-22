import { dueDate, feeKey, gasSale, priceKey } from "./bill-evidence.ts";
import { amountLabel, fixedFee, payrollAmounts } from "./amounts.ts";
import { conflictingDays } from "./review.ts";
import type { BollettaRaw } from "@/types/bolletta";
import type { BustaPagaData, PayrollBalance, PayrollPeriodEvent } from "@/types/bustapaga";

const BILL_TYPES = new Set(["luce", "gas", "internet", "telefonia"]);
const DETECTED_BILL_TYPES = new Set(["luce", "gas", "internet"]);
const PAYROLL_BALANCE_TYPES = new Set(["ferie", "permessi", "rol", "ex_festivita", "altro"]);
const PAYROLL_EVENT_TYPES = new Set(["straordinario", "premio", "assenza", "malattia", "ferie", "permesso", "altro"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requireRecord(value: unknown, path: string): Record<string, unknown> {
  if (!isRecord(value)) throw new Error(`Output AI non valido: ${path} deve essere un oggetto.`);
  return value;
}

function requireString(value: unknown, path: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`Output AI non valido: ${path} deve essere una stringa non vuota.`);
  }
  return value;
}

function requireNumber(value: unknown, path: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`Output AI non valido: ${path} deve essere un numero finito.`);
  }
  return value;
}

// Do not guess the decimal separator in model output. A malformed scalar
// can be reviewed without discarding the rest of the document.
function reading(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) && Math.abs(value) < 1e10 ? value : null;
}

function heading(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function requireArray(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) throw new Error(`Output AI non valido: ${path} deve essere un array.`);
  return value;
}

function nullableSection(value: unknown, path: string): Record<string, unknown> {
  return value == null ? {} : requireRecord(value, path);
}

export function validateBollettaOutput(raw: unknown): BollettaRaw & { tipo_rilevato: "luce" | "gas" | "internet" } {
  const root = requireRecord(raw, "root");
  const detected = requireString(root.tipo_rilevato, "tipo_rilevato");
  if (!DETECTED_BILL_TYPES.has(detected)) {
    throw new Error("Output AI non valido: tipo_rilevato non è una bolletta supportata.");
  }

  const tipo = requireString(root.tipo, "tipo");
  if (!BILL_TYPES.has(tipo)) throw new Error("Output AI non valido: tipo bolletta non supportato.");

  if ((tipo === "telefonia" ? "internet" : tipo) !== detected) {
    throw new Error("Output AI non valido: tipo di fornitura incoerente.");
  }
  const c = nullableSection(root.consumi, "consumi");
  const amount = reading(c.valore);
  const unit = heading(c.unita);
  const consumi = amount == null || !unit ? null : {
    valore: amount, unita: unit, mensile_stimato: reading(c.mensile_stimato),
  };

  const materia = nullableSection(root.materia_energia, "materia_energia");
  const rete = nullableSection(root.rete_e_oneri, "rete_e_oneri");
  const imposte = nullableSection(root.imposte, "imposte");
  const altro = nullableSection(root.altro, "altro");

  const rows = requireArray(root.voci_dettaglio ?? [], "voci_dettaglio");
  const voci = rows.filter((item) => isRecord(item) && heading(item.nome) && reading(item.importo) != null).map((item, index) => {
    const voce = requireRecord(item, `voci_dettaglio[${index}]`);
    const categoria = voce.categoria;
    if (categoria !== undefined && !["materia_energia", "rete_oneri", "imposte", "altro"].includes(String(categoria))) {
      throw new Error(`Output AI non valido: voci_dettaglio[${index}].categoria non supportata.`);
    }
    return {
      nome: requireString(voce.nome, `voci_dettaglio[${index}].nome`),
      importo: requireNumber(voce.importo, `voci_dettaglio[${index}].importo`),
      categoria: categoria as "materia_energia" | "rete_oneri" | "imposte" | "altro" | undefined,
      spiegazione: heading(voce.spiegazione),
    };
  });

  if (reading(root.importo_totale) == null && !consumi && !voci.length &&
      reading(materia.totale_eur) == null && !(heading(root.fornitore) && heading(root.periodo))) {
    throw new Error("Output AI non valido: bolletta senza dati leggibili.");
  }

  const printed = reading(materia.quota_fissa_eur);
  const energy = tipo === "gas" || tipo === "luce";
  const blocked = energy && printed == null && Array.isArray(root.campi_ambigui) &&
    root.campi_ambigui.includes("materia_energia.quota_fissa_eur");
  const { value: basicFee, conflict: uncertainFee } = energy && !blocked
    ? fixedFee(printed, reading(rete.trasporto_rete_eur), voci, root.riscontri)
    : { value: printed, conflict: blocked };
  const days = reading(root.periodo_giorni);
  const monthlyValue = (n: number | null) => n != null && days != null && !conflictingDays(root.periodo, days)
    ? Math.round(n * 3000 / days) / 100 : null;
  const gas = tipo === "gas";
  const sale = gas ? gasSale(root.vendita_gas, amount, unit) : null;
  const price = reading(materia.quota_variabile_prezzo_kwh);
  const confirmedFee = gas && !blocked && !root.vendita_gas
    ? fixedFee(null, null, voci, root.riscontri).value : null;
  const fee = sale ? sale.fee : gas ? (confirmedFee === basicFee ? basicFee : null) : basicFee;
  const monthly = gas || (printed == null && fee != null)
    ? monthlyValue(fee) : uncertainFee ? null : reading(materia.quota_fissa_mensile_eur);
  const deadline = dueDate(root);
  const doubtful: string[] = [];
  if (root.scadenza && !deadline) doubtful.push("scadenza");
  if (!sale && (uncertainFee || (gas && fee == null && printed != null))) doubtful.push(feeKey);
  if (gas && !sale && (price != null || root.vendita_gas)) doubtful.push(priceKey);
  return {
    ...(gas ? { vendita_gas_verificata: !!sale } : {}),
    ...(doubtful.length ? { campi_ambigui: doubtful } : {}),
    tipo_rilevato: detected as "luce" | "gas" | "internet",
    tipo: tipo as BollettaRaw["tipo"],
    fornitore: heading(root.fornitore),
    offerta_nome: heading(root.offerta_nome) || undefined,
    periodo: heading(root.periodo),
    periodo_giorni: reading(root.periodo_giorni),
    scadenza: deadline,
    ...(deadline ? { scadenza_verificata: true } : {}),
    potenza_impegnata_kw:
      root.potenza_impegnata_kw === undefined
        ? undefined
        : reading(root.potenza_impegnata_kw),
    consumi: gas && consumi ? { ...consumi, mensile_stimato: monthlyValue(amount) } : consumi,
    materia_energia: {
      quota_variabile_eur: gas ? sale?.amount ?? null : reading(materia.quota_variabile_eur),
      quota_variabile_prezzo_kwh: gas ? sale?.rate ?? null : price,
      quota_fissa_eur: fee,
      quota_fissa_mensile_eur: monthly,
      totale_eur: gas ? sale?.total ?? null : reading(materia.totale_eur),
    },
    rete_e_oneri: {
      trasporto_rete_eur: reading(rete.trasporto_rete_eur),
      oneri_sistema_eur: reading(rete.oneri_sistema_eur),
      quota_potenza_eur: reading(rete.quota_potenza_eur),
      totale_eur: reading(rete.totale_eur),
    },
    imposte: {
      accise_eur: reading(imposte.accise_eur),
      iva_eur: reading(imposte.iva_eur),
      totale_eur: reading(imposte.totale_eur),
    },
    altro: {
      canone_rai_eur: reading(altro.canone_rai_eur),
      altri_eur: reading(altro.altri_eur),
    },
    importo_totale: reading(root.importo_totale),
    voci_dettaglio: voci,
    righe_incomplete: rows.length - voci.length,
  };
}

// A broken optional row should not invalidate independent monthly totals.
function optionalRows(value: unknown): unknown[] {
  return value == null ? [] : Array.isArray(value) ? value : [null];
}

function payrollBalance(item: unknown): PayrollBalance[] {
  if (!isRecord(item) || typeof item.tipo !== "string" || !PAYROLL_BALANCE_TYPES.has(item.tipo)) return [];
  const { maturato, goduto, residuo } = item;
  const cells = [maturato, goduto, residuo];
  if (cells.every((v) => v == null) || cells.some((v) => v != null && reading(v) == null)) return [];
  return [{ tipo: item.tipo as PayrollBalance["tipo"], maturato: reading(maturato),
    goduto: reading(goduto), residuo: reading(residuo), unita: heading(item.unita) || null }];
}

function payrollEvent(item: unknown): PayrollPeriodEvent[] {
  if (!isRecord(item) || typeof item.tipo !== "string" || !PAYROLL_EVENT_TYPES.has(item.tipo) ||
      !heading(item.descrizione) || [item.quantita, item.importo].some((v) => v != null && reading(v) == null)) return [];
  return [{ tipo: item.tipo as PayrollPeriodEvent["tipo"], descrizione: heading(item.descrizione),
    quantita: reading(item.quantita), importo: reading(item.importo), unita: heading(item.unita) || null }];
}

export function validateBustaPagaOutput(raw: unknown): BustaPagaData & { tipo_rilevato: "busta_paga" } {
  const root = requireRecord(raw, "root");
  if (root.tipo_rilevato !== "busta_paga") {
    throw new Error("Output AI non valido: tipo_rilevato non è una busta paga supportata.");
  }

  const balances = optionalRows(root.saldi_assenze);
  const events = optionalRows(root.eventi_periodo);
  const saldi_assenze = balances.flatMap(payrollBalance);
  const eventi_periodo = events.flatMap(payrollEvent);
  const rows = optionalRows(root.voci);
  const entries = rows.flatMap((item): BustaPagaData["voci"] => {
    if (!isRecord(item) || !heading(item.nome) || (item.tipo !== "competenza" && item.tipo !== "trattenuta")) return [];
    const importo = reading(item.importo);
    if (importo == null || Math.abs(importo * 100 - Math.round(importo * 100)) > 0.0001) return [];
    const nome = heading(item.nome);
    if (/^(?:irpef lorda|detrazioni|irpef progressiva|imponibile)\b/i.test(nome)) return [];
    const key = amountLabel(nome);
    if ((key === "irpef" || key === "contributi_inps") && item.tipo !== "trattenuta") return [];
    return [{ nome, importo, tipo: item.tipo, spiegazione: heading(item.spiegazione) }];
  });

  const amounts = payrollAmounts({
    stipendio_lordo: reading(root.stipendio_lordo),
    competenze_totali: reading(root.competenze_totali),
    trattenute_totali: reading(root.trattenute_totali),
    contributi_inps: reading(root.contributi_inps),
    irpef: reading(root.irpef),
  }, reading(root.stipendio_netto), root.colonne_totali, entries, root.campi_ambigui,
    root.riscontri, [reading(root.irpef_lorda), reading(root.detrazioni)]);
  const voci = entries.filter((row) => {
    const key = amountLabel(row.nome);
    if (key === "irpef" || key === "contributi_inps") return amounts[key] === row.importo;
    return true;
  });
  if (!voci.length && [root.stipendio_netto, amounts.stipendio_lordo, amounts.competenze_totali,
      amounts.trattenute_totali, amounts.contributi_inps, amounts.irpef].every((v) => reading(v) == null)) {
    throw new Error("Output AI non valido: cedolino senza importi leggibili.");
  }
  return {
    tipo_rilevato: "busta_paga",
    datore_lavoro: heading(root.datore_lavoro),
    competenza: heading(root.competenza),
    stipendio_netto: reading(root.stipendio_netto),
    voci,
    righe_incomplete: rows.length - voci.length + balances.length - saldi_assenze.length + events.length - eventi_periodo.length,
    ...amounts,
    tfr_maturato: reading(root.tfr_maturato),
    tfr_progressivo: reading(root.tfr_progressivo),
    saldi_assenze,
    eventi_periodo,
    imponibile_previdenziale: reading(root.imponibile_previdenziale),
    imponibile_fiscale: reading(root.imponibile_fiscale),
    irpef_lorda: reading(root.irpef_lorda),
    detrazioni: reading(root.detrazioni),
    addizionali: reading(root.addizionali),
  };
}
