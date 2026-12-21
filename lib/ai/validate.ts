import { fixedFee, payrollAmounts } from "./amounts.ts";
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

function requireNullableNumber(value: unknown, path: string): number | null {
  if (value == null) return null;
  return requireNumber(value, path);
}

// Do not guess the decimal separator in model output. A malformed scalar
// can be reviewed without discarding the rest of the document.
function reading(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) && Math.abs(value) < 1e10 ? value : null;
}

function heading(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function requireNullableString(value: unknown, path: string): string | null {
  if (value === null) return null;
  if (typeof value !== "string") throw new Error(`Output AI non valido: ${path} deve essere una stringa o null.`);
  return value;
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
  const { value: fee, conflict: uncertainFee } = energy && !blocked
    ? fixedFee(printed, reading(rete.trasporto_rete_eur), voci, root.riscontri)
    : { value: printed, conflict: blocked };
  const days = reading(root.periodo_giorni);
  const monthly = printed == null && fee != null
    ? days != null && !conflictingDays(root.periodo, days) ? Math.round(fee * 3000 / days) / 100 : null
    : reading(materia.quota_fissa_mensile_eur);
  return {
    ...(uncertainFee ? { campi_ambigui: ["materia_energia.quota_fissa_eur"] } : {}),
    tipo_rilevato: detected as "luce" | "gas" | "internet",
    tipo: tipo as BollettaRaw["tipo"],
    fornitore: heading(root.fornitore),
    offerta_nome: heading(root.offerta_nome) || undefined,
    periodo: heading(root.periodo),
    periodo_giorni: reading(root.periodo_giorni),
    scadenza: heading(root.scadenza) || null,
    potenza_impegnata_kw:
      root.potenza_impegnata_kw === undefined
        ? undefined
        : reading(root.potenza_impegnata_kw),
    consumi,
    materia_energia: {
      quota_variabile_eur: reading(materia.quota_variabile_eur),
      quota_variabile_prezzo_kwh: reading(materia.quota_variabile_prezzo_kwh),
      quota_fissa_eur: fee,
      quota_fissa_mensile_eur: uncertainFee ? null : monthly,
      totale_eur: reading(materia.totale_eur),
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

function validatePayrollBalances(value: unknown): PayrollBalance[] {
  if (value === undefined || value === null) return [];
  return requireArray(value, "saldi_assenze").map((item, index) => {
    const balance = requireRecord(item, `saldi_assenze[${index}]`);
    const tipo = requireString(balance.tipo, `saldi_assenze[${index}].tipo`);
    if (!PAYROLL_BALANCE_TYPES.has(tipo)) {
      throw new Error(`Output AI non valido: saldi_assenze[${index}].tipo non supportato.`);
    }
    return {
      tipo: tipo as PayrollBalance["tipo"],
      maturato: requireNullableNumber(balance.maturato ?? null, `saldi_assenze[${index}].maturato`),
      goduto: requireNullableNumber(balance.goduto ?? null, `saldi_assenze[${index}].goduto`),
      residuo: requireNullableNumber(balance.residuo ?? null, `saldi_assenze[${index}].residuo`),
      unita: requireNullableString(balance.unita ?? null, `saldi_assenze[${index}].unita`),
    };
  });
}

function validatePayrollEvents(value: unknown): PayrollPeriodEvent[] {
  if (value === undefined || value === null) return [];
  return requireArray(value, "eventi_periodo").map((item, index) => {
    const event = requireRecord(item, `eventi_periodo[${index}]`);
    const tipo = requireString(event.tipo, `eventi_periodo[${index}].tipo`);
    if (!PAYROLL_EVENT_TYPES.has(tipo)) {
      throw new Error(`Output AI non valido: eventi_periodo[${index}].tipo non supportato.`);
    }
    return {
      tipo: tipo as PayrollPeriodEvent["tipo"],
      descrizione: requireString(event.descrizione, `eventi_periodo[${index}].descrizione`),
      quantita: requireNullableNumber(event.quantita ?? null, `eventi_periodo[${index}].quantita`),
      unita: requireNullableString(event.unita ?? null, `eventi_periodo[${index}].unita`),
      importo: requireNullableNumber(event.importo ?? null, `eventi_periodo[${index}].importo`),
    };
  });
}

export function validateBustaPagaOutput(raw: unknown): BustaPagaData & { tipo_rilevato: "busta_paga" } {
  const root = requireRecord(raw, "root");
  if (root.tipo_rilevato !== "busta_paga") {
    throw new Error("Output AI non valido: tipo_rilevato non è una busta paga supportata.");
  }

  const rows = requireArray(root.voci ?? [], "voci");
  const voci = rows.filter((item) => isRecord(item) && heading(item.nome) && reading(item.importo) != null).map((item, index) => {
    const voce = requireRecord(item, `voci[${index}]`);
    const tipo = voce.tipo;
    if (tipo !== "competenza" && tipo !== "trattenuta") {
      throw new Error(`Output AI non valido: voci[${index}].tipo non supportato.`);
    }
    return {
      nome: requireString(voce.nome, `voci[${index}].nome`),
      importo: requireNumber(voce.importo, `voci[${index}].importo`),
      tipo: tipo as "competenza" | "trattenuta",
      spiegazione: heading(voce.spiegazione),
    };
  });

  const amounts = payrollAmounts({
    stipendio_lordo: reading(root.stipendio_lordo),
    competenze_totali: reading(root.competenze_totali),
    trattenute_totali: reading(root.trattenute_totali),
    contributi_inps: reading(root.contributi_inps),
    irpef: reading(root.irpef),
  }, reading(root.stipendio_netto), root.colonne_totali, voci, root.campi_ambigui,
    root.riscontri, [reading(root.irpef_lorda), reading(root.detrazioni)]);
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
    righe_incomplete: rows.length - voci.length,
    ...amounts,
    tfr_maturato: reading(root.tfr_maturato),
    tfr_progressivo: reading(root.tfr_progressivo),
    saldi_assenze: validatePayrollBalances(root.saldi_assenze),
    eventi_periodo: validatePayrollEvents(root.eventi_periodo),
    imponibile_previdenziale: reading(root.imponibile_previdenziale),
    imponibile_fiscale: reading(root.imponibile_fiscale),
    irpef_lorda: reading(root.irpef_lorda),
    detrazioni: reading(root.detrazioni),
    addizionali: reading(root.addizionali),
  };
}
