import Link from "next/link";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { familyScope } from "@/lib/dashboard/family";
import { benefitValidity, currentPolicy } from "@/lib/opportunities/server";
import { parseAnswers, parseResults } from "@/lib/opportunities/engine";
import { ids, isBenefit } from "@/lib/opportunities/benefits";
import { todayInRome } from "@/lib/pratiche/checklist-schedule";
import { praticheEnabled } from "@/lib/pratiche/feature";
import { publicGuides } from "@/lib/pratiche/public-guides";
import BenefitFinder from "@/components/BenefitFinder";

export const metadata = {
  title: "Bonus e agevolazioni per la famiglia",
  description:
    "Verifica quali sostegni approfondire per figli, bollette e TARI. Consulta requisiti, fonti INPS e ARERA e prossimi passi.",
  alternates: { canonical: "https://www.veredoc.it/bonus" },
};
export default async function Bonus({
  searchParams,
}: {
  searchParams: Promise<{ profilo?: string; misura?: string }>;
}) {
  const { profilo, misura } = await searchParams;
  const userId = (await auth())?.user?.id;
  const [scope, policy, guides, validity] = await Promise.all([
    userId ? familyScope(userId, profilo) : null,
    currentPolicy(),
    praticheEnabled() ? publicGuides() : [],
    benefitValidity(),
  ]);
  const profile = scope?.selected ?? scope?.profiles.find((p) => p.isDefault);
  const row =
    userId && profile
      ? await prisma.profileCheckup.findFirst({ where: { profileId: profile.id, profile: { userId } } })
      : null;
  const available = ids.filter((id) => policy.rules[id]);
  const focus = isBenefit(misura) && available.includes(misura) ? misura : null;
  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 px-4 pb-32 pt-3 text-ink">
      <header>
        <Link
          href={scope ? "/dashboard/opportunita" + scope.query : "/guide"}
          className="inline-flex min-h-11 items-center text-sm font-bold text-brand"
        >
          ← {scope ? "Opportunità" : "Guide"}
        </Link>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Bonus e agevolazioni</h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          Scegli cosa ti interessa e verifica i requisiti. Solo l’ente può confermare il diritto all’agevolazione.
        </p>
      </header>
      <BenefitFinder
        key={JSON.stringify([profile?.id, focus])}
        today={todayInRome()}
        validity={validity}
        available={available}
        focus={focus}
        guides={praticheEnabled() ? [...guides.map((g) => g.slug), "percorso-nascita"] : []}
        account={
          userId && profile && scope
            ? {
                userId,
                profiles: scope.profiles,
                profileId: profile.id,
                answers: parseAnswers(row?.answers) ?? [],
                results: parseResults(row?.results),
                revision: row?.revision ?? null,
              }
            : null
        }
      />
    </main>
  );
}
