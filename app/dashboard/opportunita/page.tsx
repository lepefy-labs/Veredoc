import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { familyScope } from "@/lib/dashboard/family";
import { readReviewIndex } from "@/lib/dashboard/documents";
import { dashboardChecklists } from "@/lib/pratiche/saved-checklists";
import { praticheEnabled } from "@/lib/pratiche/service";
import { opportunities } from "@/lib/opportunities/server";
import FamilySwitch from "@/components/FamilySwitch";
import { ProfileOpportunities } from "@/components/OpportunityControls";

export const metadata = { title: "Opportunità e check-up", robots: { index: false, follow: false } };
export default async function OpportunitiesPage({
  searchParams,
}: {
  searchParams: Promise<{ profilo?: string }>;
}) {
  const userId = (await auth())?.user?.id;
  if (!userId) redirect("/login?callbackUrl=/dashboard/opportunita");
  const { profiles, profileId, query } = await familyScope(userId, (await searchParams).profilo);
  const [index, lists] = await Promise.all([
    readReviewIndex(userId, undefined, false, profileId),
    praticheEnabled() ? dashboardChecklists(userId, profileId) : [],
  ]);
  const groups = await opportunities(userId, profiles, profileId, index, lists);
  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 px-4 pb-32 pt-3 text-ink">
      <header>
        <Link className="inline-flex min-h-11 items-center font-semibold text-brand" href={"/dashboard" + query}>
          ← Dashboard
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Opportunità per te</h1>
        <p className="mt-2 text-sm leading-6">
          Il check-up è facoltativo. I suggerimenti aiutano a scegliere il prossimo passo. Verifica nelle guide i
          requisiti per eventuali agevolazioni.
        </p>
        <Link href={"/bonus"+query} className="mt-3 flex min-h-12 items-center justify-between rounded-xl bg-teal-50 px-3 font-semibold text-brand-dark">Trova bonus e agevolazioni →</Link>
        <FamilySwitch path="/dashboard/opportunita" profiles={profiles} profileId={profileId} />
      </header>
      {groups ? (
        groups.map((group) => (
          <ProfileOpportunities
            key={query + ":" + group.profile.id + ":" + group.revision}
            userId={userId}
            {...group}
            expanded={groups.length === 1}
          />
        ))
      ) : (
        <p>Check-up temporaneamente non disponibile.</p>
      )}
    </main>
  );
}
