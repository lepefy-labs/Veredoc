import "server-only";
import { savedPlan, parsePlan, planProgress } from "./life-plans";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { publicGuide, checklistGuides } from "./public-guides";
import { checklistProgress, parseChecklist, type ChecklistAccount, type ChecklistKey } from "./checklist-state";
import { splitSavedChecklist } from "./checklist-schedule";

export function missingChecklistTable(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && ["P2021", "P2022"].includes(error.code);
}

export async function checklistAccount(key: ChecklistKey): Promise<ChecklistAccount> {
  const userId = (await auth())?.user?.id;
  if (!userId) return null;
  try {
    const profiles = await prisma.analysisProfile.findMany({
      where: { userId }, orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
      select: { id: true, label: true, isDefault: true },
    });
    const profile = profiles.find(p => key.profileId ? p.id === key.profileId : p.isDefault);
    if (!profile) return "unavailable";
    const row = await prisma.savedChecklist.findUnique({
      where: { userId_edition_mode_profileId: { userId, profileId: profile.id, edition: key.edition, mode: key.mode } },
    });
    if (!row) return { userId, profiles, saved: null };
    const edition = await publicGuide(key.slug);
    const path = edition?.path;
    const guide = edition?.versionId === key.edition ? edition.guide : undefined;
    const plan = savedPlan(key);
    const input = splitSavedChecklist(row.state).state;
    const state = row.slug === key.slug && (plan ? parsePlan(input, plan) : path && guide &&
      parseChecklist(input, key, path, guide.documents.map(({ title }) => title)));
    if (!state) return "unavailable";
    return { userId, profiles, saved: { state, revision: row.revision, updatedAt: row.updatedAt.toISOString() } };
  } catch (error) {
    if (missingChecklistTable(error)) return "unavailable";
    throw error;
  }
}

export async function dashboardChecklists(userId: string, profileId?: string, showNames = false) {
  try {
    const rows = await prisma.savedChecklist.findMany({
      where: { userId, profileId }, orderBy: { updatedAt: "desc" },
      select: { profile: { select: { id: true, label: true, isDefault: true } }, edition: true, mode: true, slug: true, updatedAt: true, revision: true, state: true },
    });
    if (!rows.length) return [];
    const guides = await checklistGuides(rows.map(r => r.slug));
    return rows.map(({ mode, updatedAt, profile, ...row }) => {
      const suffix = showNames || !profile.isDefault ? " · " + profile.label : "";
      const current = guides.find((g) => g.versionId === row.edition && g.slug === row.slug);
      const key: ChecklistKey = { ...(!profile.isDefault && { profileId: profile.id }), edition: row.edition, slug: row.slug, mode: mode === "caf" ? "caf" : "guide" };
      const path = current?.path;
      const saved = splitSavedChecklist(row.state);
      const plan = savedPlan(key);
      if (plan) {
        const state = parsePlan(saved.state, plan);
        return { key, revision: row.revision, updatedAt: updatedAt.toISOString(), schedule: saved.schedule,
          title: plan.title + suffix, progress: state ? planProgress(plan, state) : null };
      }
      const state = current && path && parseChecklist(saved.state, key, path, current.guide.documents.map(({ title }) => title));
      return {
        key, revision: row.revision, updatedAt: updatedAt.toISOString(),
        schedule: saved.schedule,
        progress: current && state && path ? checklistProgress(key, state, path, current.guide.documents) : null,
        title: current ? (mode === "caf" ? "Appuntamento ISEE al CAF" : current.title) + suffix : null,
      };
    });
  } catch (error) {
    if (missingChecklistTable(error)) return [];
    throw error;
  }
}
