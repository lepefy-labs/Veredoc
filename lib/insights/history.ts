import { archiveSeries, type HistoryDocument } from "./series.ts";
import { compare } from "./compare.ts";
export type { HistoryDocument } from "./series.ts";

export type LongitudinalTone = "positive" | "warning" | "neutral";

export interface LongitudinalInsight {
  id: string;
  kind: "bill" | "payroll";
  title: string;
  headline: string;
  summary: string;
  tone: LongitudinalTone;
  currentDocumentId: string;
  previousDocumentId: string;
  metrics: { label: string; value: string }[];
}

export function buildLongitudinalInsights(documents: HistoryDocument[]): LongitudinalInsight[] {
  const insights: LongitudinalInsight[] = [];
  for (const [current, previous] of archiveSeries(documents)) {
    const change = compare(current, previous);
    if (!change) continue;
    const pay = current.service === "cedolino";
    const unfavorable = pay ? change.delta < 0 : change.delta > 0;
    const metrics = [
      { label: change.period, value: change.previous },
      { label: change.currentPeriod, value: change.current },
    ];
    if (change.percent) metrics.push({ label: "Variazione", value: change.percent });
    const context = change.notes[0] ?? (change.reconciled ? "" : "Verifica le voci nel report.");
    insights.push({
      id: current.doc.id + ":" + previous.doc.id, kind: pay ? "payroll" : "bill",
      title: (pay ? "Busta paga" : "Bolletta " + current.service) + " · " + current.party,
      headline: change.headline, metrics,
      summary: change.explanation + (context ? " " + context : ""),
      tone: change.delta === 0 ? "neutral" : unfavorable ? "warning" : "positive",
      currentDocumentId: current.doc.id, previousDocumentId: previous.doc.id,
    });
  }
  const priority: Record<LongitudinalTone, number> = { warning: 0, positive: 1, neutral: 2 };
  return insights.sort((a, b) => priority[a.tone] - priority[b.tone]);
}
