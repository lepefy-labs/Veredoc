import FamilySwitch from "@/components/FamilySwitch";
import { familyScope } from "@/lib/dashboard/family";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { loadBills } from "@/lib/dashboard/savings-history";
import { todayInRome } from "@/lib/pratiche/checklist-schedule";
import SavingsHistory from "@/components/SavingsHistory";

export const metadata = { title: "I miei risparmi", robots: { index: false, follow: false } };
export default async function SavingsPage({ searchParams }: { searchParams: Promise<{ id?: string; profilo?: string }> }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=/dashboard/risparmi");
  const userId = session.user.id;
  const { id, profilo } = await searchParams;
  const { profiles, profileId, query } = await familyScope(userId, profilo);
  const bills = await loadBills(userId, profileId);
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 space-y-4 px-4 pb-32 pt-4 text-ink sm:py-8">
      <Link href={"/dashboard" + query} className="inline-flex min-h-11 items-center font-semibold text-brand">
        ← Dashboard
      </Link>
      <h1 className="text-3xl font-bold tracking-tight">I miei risparmi</h1>
      <FamilySwitch path="/dashboard/risparmi" profiles={profiles} profileId={profileId} />
      <SavingsHistory profileId={profileId} key={userId + query} bills={bills} initialDay={todayInRome()} userId={userId} initial={id} />
    </main>
  );
}
