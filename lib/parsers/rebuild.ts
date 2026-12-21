import type { BollettaRaw } from "@/types/bolletta";
import type { BustaPagaData } from "@/types/bustapaga";
import { arricchisciConFrontoMercato } from "./bolletta";
import { verificaBustaPaga } from "./bustapaga";

export function effectiveBill(raw: unknown, analysis: unknown) {
  const values = analysis as Record<string, unknown> | null;
  const source = Array.isArray(values?.correzioni) ? values : raw;
  const bill = { ...source as Record<string, unknown> };
  delete bill.confronto_mercato;
  delete bill.confronto_mercato_stato;
  delete bill.ultimo_aggiornamento_mercato;
  return bill as unknown as BollettaRaw;
}

export async function rebuild(type: string, values: Record<string, unknown>) {
  if (type === "BUSTA_PAGA") {
    return { ...values, verifica: verificaBustaPaga(values as unknown as BustaPagaData) };
  }
  const bill = effectiveBill(values, values);
  try {
    return await arricchisciConFrontoMercato(bill);
  } catch {
    return { ...bill, confronto_mercato: null, confronto_mercato_stato: "non_disponibile" };
  }
}
