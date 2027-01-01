import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { loadBills } from "@/lib/dashboard/savings-history";
import { todayInRome } from "@/lib/pratiche/checklist-schedule";
import SavingsHistory from "@/components/SavingsHistory";

export const metadata = { title: "I miei risparmi", robots: { index: false, follow: false } };
export default async function SavingsPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=/dashboard/risparmi");
  const userId = session.user.id;
  const bills = await loadBills(userId);
  const { id } = await searchParams;
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 space-y-4 px-4 pb-32 pt-4 text-ink sm:py-8">
      <Link href="/dashboard" className="inline-flex min-h-11 items-center font-semibold text-brand">
        ← Dashboard
      </Link>
      <h1 className="text-3xl font-bold tracking-tight">I miei risparmi</h1>
      <SavingsHistory key={userId} bills={bills} initialDay={todayInRome()} userId={userId} initial={id} />
    </main>
  );
}
