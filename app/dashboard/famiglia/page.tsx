import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import ProfileManager from "@/components/ProfileManager";
import ProfileSettings from "@/components/account/ProfileSettings";
import { OPEN_PRACTICE_STATUSES } from "@/lib/pratiche/status";

export const metadata = { title: "Famiglia", robots: { index: false, follow: false } };
export default async function FamilyPage() {
  const userId = (await auth())?.user?.id;
  if (!userId) redirect("/login?callbackUrl=/dashboard/famiglia");
  const rows = await prisma.analysisProfile.findMany({
    where: { userId },
    orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
    select: {
      id: true,
      label: true,
      kind: true,
      isDefault: true,
      _count: {
        select: {
          documents: { where: { userId, status: { not: "DELETED" }, deletedAt: null } },
          lists: { where: { userId } },
          cases: { where: { userId } },
        },
      },
      cases: { where: { userId, status: { in: OPEN_PRACTICE_STATUSES } }, select: { id: true } },
    },
  });
  const profiles = rows.map(({ id, label, kind, isDefault, _count }) => ({
    id,
    label,
    kind,
    isDefault,
    linked: _count.lists + _count.cases,
    documentCount: _count.documents,
  }));
  return (
    <main className="mx-auto w-full max-w-3xl space-y-5 px-4 pb-32 pt-3 text-ink">
      <header>
        <Link href="/dashboard" className="inline-flex min-h-11 items-center font-semibold text-brand">
          ← Tutti i profili
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Famiglia</h1>
        <p className="mt-2">Scegli per chi vuoi fare una pratica o controllare le prossime scadenze.</p>
        <div className="mt-3"><ProfileManager profiles={profiles} variant="inline" /></div>
      </header>
      <ul className="grid gap-3 sm:grid-cols-2">
        {rows.map((p) => {
          const query = "?profilo=" + encodeURIComponent(p.id);
          return (
            <li key={p.id} className="flex flex-col rounded-2xl border border-line bg-white p-4">
              <Link href={"/dashboard" + query} className="group flex-1">
                <div className="flex items-center gap-3">
                  <span
                    aria-hidden
                    className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-soft text-xl font-bold uppercase text-brand-dark"
                  >
                    {Array.from(p.label)[0]}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-lg font-bold wrap-anywhere group-hover:underline">{p.label}</h2>
                    <p className="text-xs text-muted">
                      {p.isDefault
                        ? "Profilo principale"
                        : p.kind === "HOUSEHOLD"
                          ? "Casa / nucleo"
                          : p.kind === "PERSON"
                            ? "Persona"
                            : "Attività"}
                    </p>
                  </div>
                  <span className="font-bold text-brand">Apri →</span>
                </div>
                <dl className="my-4 grid grid-cols-3 text-xs text-muted">
                  {[
                    ["Pratiche aperte", p.cases.length],
                    ["Checklist", p._count.lists],
                    ["Documenti", p._count.documents],
                  ].map(([label, n]) => (
                    <div key={label} className="flex flex-col-reverse justify-end">
                      <dt>{label}</dt>
                      <dd className="text-xl font-bold tabular-nums text-ink">{n}</dd>
                    </div>
                  ))}
                </dl>
              </Link>
              <div className="flex flex-wrap justify-between gap-x-2 border-t border-line text-sm font-semibold text-brand [&>a]:inline-flex [&>a]:min-h-11 [&>a]:items-center [&>a]:hover:underline">
                <Link href={"/dashboard/documenti" + query}>Archivio</Link>
                <Link href={"/dashboard" + query + "#scadenzario"}>Scadenze</Link>
                <Link href={"/dashboard/risparmi" + query}>Risparmi</Link>
              </div>
              <Link className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand-soft text-sm font-bold text-brand-dark" href={"/dashboard/opportunita"+query}>Check-up e opportunità →</Link>
            </li>
          );
        })}
      </ul>
      <section className="space-y-3 rounded-2xl border border-line bg-white p-4">
        <h2 className="text-xl font-bold">Gestisci i profili</h2>
        <p className="text-sm leading-6">
          Usa anche un soprannome. Per le bollette comuni crea un profilo Casa. Inserisci solo dati che sei
          autorizzato a gestire.
        </p>
        <p className="rounded-xl bg-brand-soft p-3 text-sm text-brand-dark">
          Tutto resta nel tuo account. I profili non hanno accessi separati e gli avvisi arrivano alla tua email
          secondo le tue preferenze.
        </p>
        <ProfileSettings profiles={profiles} />
      </section>
    </main>
  );
}
