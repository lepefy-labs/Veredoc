import "server-only";
import { prisma } from "@/lib/prisma";
import { praticheEnabled } from "@/lib/pratiche/service";
import { publicGuides } from "@/lib/pratiche/public-guides";
import { plans } from "@/lib/pratiche/life-plans";
import { missingChecklistTable, type dashboardChecklists } from "@/lib/pratiche/saved-checklists";
import type { readReviewIndex } from "@/lib/dashboard/documents";
import { defaults, parseAnswers, parseResults, parsePolicy, suggest } from "./engine";

export function canManage(userId: string) {
  return (
    !!userId && Boolean(process.env.CMS_OPPORTUNITY_EDITOR_IDS?.split(",").some((id) => id.trim() === userId))
  );
}
export async function currentPolicy() {
  const row = await prisma.opportunityPolicy.findUnique({ where: { id: "current" } });
  return { revision: row?.revision ?? null, rules: parsePolicy(row?.rules) ?? defaults };
}
export async function opportunities(
  userId: string,
  profiles: { id: string; label: string; isDefault: boolean }[],
  profileId: string | undefined,
  index: Awaited<ReturnType<typeof readReviewIndex>>,
  lists: Awaited<ReturnType<typeof dashboardChecklists>>,
) {
  try {
    const rows = await prisma.profileCheckup.findMany({ where: { profileId, profile: { userId } } });
    const enabled = rows.length && praticheEnabled();
    const [policy, cards] = await Promise.all([
      rows.length ? currentPolicy() : { rules: defaults },
      enabled ? publicGuides() : [],
    ]);
    const published = new Set([...cards.map((g) => g.slug), ...(enabled ? plans.map((p) => p.slug) : [])]);
    return profiles
      .filter((p) => !profileId || p.id === profileId)
      .map((profile) => {
        const row = rows.find((r) => r.profileId === profile.id);
        const answers = parseAnswers(row?.answers) ?? [];
        const results = parseResults(row?.results);
        const items = suggest(
          answers,
          results,
          policy.rules,
          profile.id,
          index.filter((d) => d.profileId === profile.id),
          lists.filter((l) => (l.key.profileId ? l.key.profileId === profile.id : profile.isDefault)),
          published,
        );
        return { profile, answers, results, revision: row?.revision ?? null, items };
      });
  } catch (error) {
    if (missingChecklistTable(error)) return null;
    throw error;
  }
}
