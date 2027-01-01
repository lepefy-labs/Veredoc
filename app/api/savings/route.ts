import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { apiError, smallJson } from "@/lib/pratiche/api";
import { todayInRome } from "@/lib/pratiche/checklist-schedule";
import { loadBills } from "@/lib/dashboard/savings-history";
import { benefit, history, refundCents, type RecordValue } from "@/lib/insights/realized";

const fail = (status: number) => new Response(null, { status });
export async function PATCH(request: Request) {
  const userId = (await auth())?.user?.id;
  if (!userId) return fail(401);
  if (
    request.headers.get("x-checklist-account") !== userId ||
    request.headers.get("content-type")?.split(";")[0] !== "application/json"
  )
    return fail(403);
  try {
    const body = await smallJson(request);
    const bills = await loadBills(userId);
    const current = bills.find((b) => b.id === body.id);
    if (!current) return fail(404);
    if (current.revision !== body.revision) return fail(409);
    const today = todayInRome();
    let value: RecordValue | null = null;
    if (body.mode !== "remove") {
      if (body.confirmed !== true || !current.period || current.period.end > Date.parse(today)) return fail(400);
      const base = bills.find((b) => b.id === body.baseline);
      const refund = typeof body.amount === "string" ? refundCents(body.amount) : null;
      if (body.mode === "plan" && base && base.stamp === body.reference && benefit(base, current)) {
        value = { baseline: base.id, reference: base.stamp, stamp: current.stamp, confirmed: today, refund: 0 };
      } else if (body.mode === "refund" && refund) {
        value = { baseline: "", reference: "", stamp: current.stamp, confirmed: today, refund };
      } else return fail(400);
      current.saved = value;
      const entry = history(bills, today).entries.find((e) => e.bill.id === current.id);
      if (!entry?.valid || entry.conflict) return fail(409);
    }
    // Compare-and-swap only our field. Do not overwrite agenda dates or the report outcome.
    const count = await prisma.$executeRaw`
 UPDATE "Document" SET agenda=NULLIF((COALESCE(agenda,'{}'::jsonb) - 'tracking') ||
 ${JSON.stringify(value ? { tracking: value } : {})}::jsonb,'{}'::jsonb)
 WHERE "userId"=${userId} AND id=${current.id} AND xmin::text=${current.revision}
 AND status='DONE' AND "deletedAt" IS NULL`;
    return fail(count ? 204 : 409);
  } catch (error) {
    return apiError(error);
  }
}
