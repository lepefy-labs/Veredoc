import { archiveSeries } from "./series.ts";
import { compare, type Comparison } from "./compare.ts";

// Fictional documents use the same matcher and calculations as saved reports.
export function exampleHistory(pay: boolean): Comparison {
  const documents = [2, 3, 4].map((month) => {
    const period = month + "/2026";
    const name = "Esempio";
    const adjustment = month === 4 ? 60 : 0;
    const gross = month === 2 ? 2050 : 2100;
    const inps = month === 2 ? 188 : 193;
    const tax = month === 2 ? 280 : 298.75;
    const energy = month === 2 ? 43.2 : 48.6;
    const correction = month === 4 ? 12 : 0;
    const analysis = pay ? {
      datore_lavoro: name, competenza: period, stipendio_netto: gross - inps - tax - adjustment,
      stipendio_lordo: gross, competenze_totali: gross, trattenute_totali: inps + tax + adjustment,
      contributi_inps: inps, irpef: tax,
      voci: [
        { nome: "Competenze lorde", importo: gross, tipo: "competenza" },
        { nome: "Contributi", importo: inps, tipo: "trattenuta" },
        { nome: "Trattenute fiscali", importo: tax, tipo: "trattenuta" },
        { nome: "Conguaglio a debito", importo: adjustment, tipo: "trattenuta" },
      ],
    } : {
      tipo: "luce", fornitore: name, periodo: period, periodo_giorni: [28, 31, 30][month - 2],
      importo_totale: energy + 18 + 7.8 + correction,
      consumi: { valore: month === 2 ? 160 : 180, unita: "kWh" },
      materia_energia: { quota_variabile_prezzo_kwh: 0.27, quota_variabile_eur: energy },
      voci_dettaglio: [
        { nome: "Spesa per i consumi", importo: energy },
        { nome: "Quote fisse e potenza", importo: 18 },
        { nome: "Ricalcolo", importo: correction },
        { nome: "Imposte e IVA", importo: 7.8 },
      ],
    };
    return { id: period, profileId: "demo", type: pay ? "BUSTA_PAGA" : "BOLLETTA_LUCE",
      status: "DONE", analysis, createdAt: "" };
  });
  const [current, ...previous] = archiveSeries(documents)[0];
  return { changes: previous.map((entry) => compare(current, entry)!) };
}
