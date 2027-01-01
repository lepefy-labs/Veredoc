import "server-only";
import { createHash } from "node:crypto";
import { parsePeriod } from "../insights/period";
import { reading, type Bill, type RecordValue } from "../insights/realized";
import type { BollettaAnalysis } from "@/types/bolletta";
import { readReviewIndex } from "./documents";

export function energyBills(rows: Awaited<ReturnType<typeof readReviewIndex>>): Bill[] {
  const bills: Bill[] = [];
  for (const row of rows) {
    if (row.type !== "BOLLETTA_LUCE" && row.type !== "BOLLETTA_GAS") continue;
    const service = row.type === "BOLLETTA_GAS" ? "gas" : "luce";
    const d = row.analysis as unknown as BollettaAnalysis;
    const period = parsePeriod(d.periodo);
    const usage = reading(
      { ...d, materia_energia: { ...d.materia_energia, quota_variabile_eur: row.variable, totale_eur: row.sale } },
      service,
    );
    const supplier = typeof d.fornitore === "string" ? d.fornitore.slice(0, 120) : "";
    // Only comparison inputs affect a confirmation. Reminders and offer refreshes must not invalidate it.
    const stamp = createHash("sha256")
      .update(JSON.stringify([row.id, row.profileId, service, supplier, period, usage, d.importo_totale]))
      .digest("hex");
    bills.push({
      id: row.id,
      profileId: row.profileId,
      profile: row.profileLabel,
      service,
      period,
      reading: usage,
      supplier,
      stamp,
      revision: row.revision,
      saved: row.tracking as RecordValue | null,
    });
  }
  return bills.sort((a, b) => (b.period?.end ?? 0) - (a.period?.end ?? 0));
}
export async function loadBills(userId: string, profileId?: string) {
  return energyBills(await readReviewIndex(userId, undefined, true, profileId));
}
