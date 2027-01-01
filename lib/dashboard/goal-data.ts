import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { DOCUMENTO_LABEL } from "@/lib/config/constants";
import { euros, reportReview } from "@/lib/ai/report-review";
import { savingsView } from "@/lib/insights/savings";
import { outcomes } from "@/lib/insights/outcome";
import { checklistUrl, listAnchor } from "@/lib/pratiche/checklist-state";
import type { dashboardChecklists } from "@/lib/pratiche/saved-checklists";
import type { BollettaAnalysis } from "@/types/bolletta";
import type { DocumentDates } from "./agenda";
import type { readReviewIndex } from "./documents";
import { latestBills, type Goal } from "./goals";

type Index = Awaited<ReturnType<typeof readReviewIndex>>;

export async function activeAnalyses(userId: string, profileId?: string): Promise<Goal[]> {
  const rows = await prisma.document.findMany({
    where: {
      userId,
      profileId, deletedAt: null,
      status: { in: ["ERROR", "PROCESSING", "PENDING", "AWAITING_CONFIRMATION"] },
    },
    select: { id: true, type: true, status: true, createdAt: true },
    orderBy: { createdAt: "desc" },
    take: 5,
  });
  return rows.map((row) => ({
    key: row.id,
    title:
      DOCUMENTO_LABEL[row.type] + " · " + row.createdAt.toLocaleDateString("it-IT", { timeZone: "Europe/Rome" }),
    category: "documents",
    label:
      row.status === "ERROR"
        ? "Analisi interrotta"
        : row.status === "AWAITING_CONFIRMATION"
          ? "Da confermare"
          : "In elaborazione",
    detail:
      row.status === "ERROR"
        ? "Controlla se puoi riprovare l’analisi."
        : "Controlla lo stato prima di inviare di nuovo il documento.",
    priority: row.status === "PROCESSING" || row.status === "PENDING" ? 55 : 24,
    action: "Vedi stato",
    href: "/analyze?id=" + encodeURIComponent(row.id),
  }));
}

// Only fetch market data for the latest eligible period per profile and service.
// No raw document, offer URL or extracted line items are sent to the client.
export async function savingsGoals(userId: string, index: Index): Promise<Goal[]> {
  const ids = new Set(latestBills(index));
  const candidates = index.filter((row) => ids.has(row.id));
  if (!candidates.length) return [];
  const pricing = await prisma.$queryRaw<
    { id: string; market: BollettaAnalysis["confronto_mercato"]; units: number | null }[]
  >`SELECT id,analysis->'confronto_mercato' AS market,analysis#>'{consumi,mensile_stimato}' AS units
    FROM "Document" WHERE "userId"=${userId} AND "deletedAt" IS NULL AND status='DONE' AND id IN (${Prisma.join(candidates.map((row) => row.id))})`;
  const byId = new Map(pricing.map((row) => [row.id, row]));
  const now = new Date();
  const goals: Goal[] = [];
  for (const row of candidates) {
    const price = byId.get(row.id);
    if (
      !price ||
      (price.market &&
        (!Array.isArray(price.market.offerte) ||
          price.market.offerte.some((offer) => !offer || typeof offer !== "object")))
    )
      continue;
    const data = row.analysis as unknown as BollettaAnalysis;
    const title = DOCUMENTO_LABEL[row.type] + " · " + data.periodo + " · " + row.profileLabel;
    const base = {
      key: row.id,
      title,
      category: "savings" as const,
      href: "/analyze?id=" + encodeURIComponent(row.id),
    };
    if (row.review || (row.type === "BOLLETTA_LUCE" ? data.tipo !== "luce" : data.tipo !== "gas")) {
      goals.push({
        ...base,
        priority: 68,
        label: "Prima controlla la bolletta",
        detail: row.review?.reason ?? "Verifica il tipo di bolletta.",
        action: "Verifica i dati",
      });
      continue;
    }
    const bill = {
      ...data,
      consumi: data.consumi && { ...data.consumi, mensile_stimato: price.units },
      confronto_mercato: price.market,
    };
    const view = savingsView(bill, now, reportReview(row.type, row.analysis as Record<string, unknown>).issues);
    const result = view.result;
    goals.push({
      ...base,
      href: base.href + "#risparmio",
      priority: !result ? 67 : result.monthly > 0 ? 47 : 70,
      label: !result
        ? "Stima sospesa"
        : result.monthly > 0
          ? "Risparmio potenziale · " + euros(result.monthly) + "/mese"
          : "Il piano attuale resta conveniente",
      detail: result
        ? "Solo vendita su 30 giorni a consumi invariati · " +
          result.count +
          (result.count === 1 ? " offerta esaminata." : " offerte esaminate.")
        : (view.reason ?? "Verifica i dati della bolletta."),
      action: result ? "Confronta le condizioni" : "Controlla la stima",
    });
  }
  return goals;
}

export function personalGoals(
  index: Index,
  documents: DocumentDates[],
  lists: Awaited<ReturnType<typeof dashboardChecklists>>,
) {
  const goals: Goal[] = [];
  for (const list of lists) {
    const { progress: p, key, schedule } = list;
    const anchor = listAnchor(key);
    const base = {
      key: anchor,
      title: (list.title ?? "Guida non più disponibile") + (p?.year ? " · " + p.year : ""),
    };
    if (schedule && !schedule.done)
      goals.push({
        ...base,
        category: "dates",
        priority: 60,
        label: "Data salvata",
        schedule,
        detail:
          p?.outcome === "done"
            ? "Hai concluso la pratica. Verifica se serve ancora questa data."
            : "Controlla cosa manca e aggiorna la data della checklist.",
        action: "Gestisci data",
        href: "#" + anchor,
      });
    if (p?.outcome === "done") continue;
    goals.push({
      ...base,
      category: "practices",
      label: !p
        ? "Lista da rivedere"
        : p.outcome === "more"
          ? "Integrazione richiesta"
          : p.outcome === "waiting"
            ? "In attesa di risposta"
            : "Checklist",
      priority: p?.outcome === "more" ? 22 : p?.outcome === "waiting" ? 50 : 32,
      detail: p?.next ?? "Controlla la versione della guida salvata.",
      progress: p && p.total && !p.outcome ? [p.ready, p.total] : undefined,
      missing:
        p && !p.outcome && p.target === "#documenti" && p.groups[0]?.titles.length
          ? p.groups[0].label + " · " + p.groups[0].titles[0]
          : undefined,
      action: !p
        ? "Vedi lista"
        : p.target === "#esito"
          ? "Controlla l’esito"
          : p.target === "#documenti"
            ? "Riprendi la lista"
            : p.target === "#promemoria"
              ? "Rivedi il promemoria"
              : "Continua la guida",
      href: p ? checklistUrl(key) + p.target : "#" + anchor,
    });
  }
  const byId = new Map(index.map((row) => [row.id, row]));
  for (const doc of documents) {
    const row = byId.get(doc.id);
    const data = row?.analysis as Record<string, unknown> | undefined;
    const period = data?.[row?.type === "BUSTA_PAGA" ? "competenza" : "periodo"];
    const title = row
      ? DOCUMENTO_LABEL[row.type] +
        " · " +
        (typeof period === "string" && period.trim()
          ? period.slice(0, 120)
          : "Caricato il " + row.createdAt.toLocaleDateString("it-IT", { timeZone: "Europe/Rome" })) +
        " · " +
        row.profileLabel
      : doc.title;
    const base = { key: doc.id, title };
    const href = "/analyze?id=" + encodeURIComponent(doc.id);
    if ((doc.schedule && !doc.schedule.done) || (!doc.schedule && doc.suggested && !doc.uncertain)) {
      goals.push({
        ...base,
        category: "dates",
        priority: 60,
        schedule: doc.schedule,
        proposed: doc.schedule ? undefined : (doc.suggested ?? undefined),
        label: "Data salvata",
        detail: doc.schedule
          ? (row?.review?.reason ?? "Controlla lo stato e aggiorna il promemoria.")
          : "Data letta dalla bolletta. Verificala sull’originale prima di aggiungerla.",
        href: "#documento-" + doc.id,
        action: doc.schedule ? "Gestisci data" : "Rivedi proposta",
      });
    }
    const review = row?.review;
    if (review || doc.outcome === outcomes.pending) {
      goals.push({
        ...base,
        category: "checks",
        priority: review?.uncertainAmount ? 3 : review?.kind === "verifica" ? 20 : review ? 38 : 29,
        label:
          review?.kind === "verifica" ? "Anomalia da verificare" : review ? "Dati incompleti" : "Da approfondire",
        detail: review?.reason ?? "Riprendi la domanda e verifica la risposta ricevuta.",
        href,
        action: "Apri il report",
      });
    }
    if (row)
      goals.push({
        ...base,
        category: "documents",
        priority: 90,
        label: doc.outcome ?? "Analisi disponibile",
        detail: review?.reason ?? "Rivedi il risultato e il confronto tra periodi.",
        href,
        action: "Leggi il report",
      });
  }
  return goals;
}
