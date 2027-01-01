import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PolicyForm } from "@/components/OpportunityControls";
import { canManage, currentPolicy } from "@/lib/opportunities/server";
import { beforeDeadline, todayInRome } from "@/lib/pratiche/checklist-schedule";
import { labels } from "@/lib/opportunities/engine";

export const metadata = { title: "Opportunità ed esiti", robots: { index: false, follow: false } };
export default async function Manage() {
  const userId = (await auth())?.user?.id;
  if (!userId || !canManage(userId)) notFound();
  const today = todayInRome();
  const start = beforeDeadline(today, 89);
  const [policy, metrics] = await Promise.all([
    currentPolicy(),
    prisma.$queryRaw<{ outcome: string; total: number }[]>`
 SELECT e.value->>'value' AS outcome, count(*)::int AS total
 FROM "ProfileCheckup" c JOIN "AnalysisProfile" p ON p.id=c."profileId"
 CROSS JOIN LATERAL jsonb_each(c.results) e
 WHERE e.value->>'day' BETWEEN ${start} AND ${today}
 GROUP BY e.value->>'value' HAVING count(DISTINCT p."userId") >= 5`,
  ]);
  return (
    <main className="mx-auto w-full max-w-3xl space-y-5 px-4 pb-32 pt-4 text-ink">
      <Link href="/cms" className="inline-flex min-h-11 items-center font-semibold text-brand">
        ← Centro editoriale
      </Link>
      <h1 className="text-3xl font-bold">Opportunità ed esiti</h1>
      <section className="space-y-3 rounded-2xl border border-line bg-white p-4">
        <h2 className="text-xl font-bold">Esiti dichiarati · ultimi 90 giorni</h2>
        <p className="text-sm leading-6 text-muted">
          Conta l’ultima risposta per profilo e tema, inclusi i temi sospesi. Le risposte rimosse escono dal
          conteggio. Le righe con meno di cinque account distinti restano nascoste.
        </p>
        {metrics.length ? (
          <dl>
            {Object.entries(labels).map(([outcome, label]) => {
              const row = metrics.find((m) => m.outcome === outcome);
              return row ? (
                <div key={outcome} className="flex justify-between gap-3 border-t border-line py-3">
                  <dt>{label}</dt>
                  <dd className="font-bold">{row.total}</dd>
                </div>
              ) : null;
            })}
          </dl>
        ) : (
          <p className="rounded-xl bg-page p-3">Dati aggregati ancora insufficienti.</p>
        )}
      </section>
      <section className="space-y-4 rounded-2xl border border-line bg-white p-4">
        <h2 className="text-xl font-bold">Priorità dei suggerimenti</h2>
        <p className="text-sm leading-6">
          Si applicano a tutti i profili alla prossima apertura. I controlli sui dati e le integrazioni hanno
          precedenza. Sospendere una voce conserva le scelte e gli esiti.
        </p>
        <PolicyForm key={policy.revision} userId={userId} {...policy} />
      </section>
    </main>
  );
}
