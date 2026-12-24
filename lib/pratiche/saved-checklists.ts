import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { publicGuides } from "./public-guides";
import { guidePath } from "./guide-paths";
import { practicalGuide } from "./guide-content";
import { checklistProgress, parseChecklist, type ChecklistAccount, type ChecklistKey } from "./checklist-state";
import { splitSavedChecklist } from "./checklist-schedule";

export function missingChecklistTable(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && ["P2021", "P2022"].includes(error.code);
}

export async function checklistAccount(key: ChecklistKey): Promise<ChecklistAccount> {
  const userId = (await auth())?.user?.id;
  if (!userId) return null;
  try {
    const row = await prisma.savedChecklist.findUnique({
      where: { userId_edition_mode: { userId, edition: key.edition, mode: key.mode } },
    });
    if (!row) return { userId, saved: null };
    const path = guidePath(key.edition);
    const guide = practicalGuide(key.edition);
    const state = path && guide && row.slug === key.slug &&
      parseChecklist(splitSavedChecklist(row.state).state, key, path, guide.documents.map(({ title }) => title));
    if (!state) return "unavailable";
    return { userId, saved: { state, revision: row.revision, updatedAt: row.updatedAt.toISOString() } };
  } catch (error) {
    if (missingChecklistTable(error)) return "unavailable";
    throw error;
  }
}

export async function dashboardChecklists(userId: string) {
  try {
    const rows = await prisma.savedChecklist.findMany({
      where: { userId }, orderBy: { updatedAt: "desc" },
      select: { edition: true, mode: true, slug: true, updatedAt: true, revision: true, state: true },
    });
    if (!rows.length) return [];
    const guides = await publicGuides();
    return rows.map(({ mode, updatedAt, ...row }) => {
      const current = guides.find((g) => g.versionId === row.edition && g.slug === row.slug);
      const key: ChecklistKey = { edition: row.edition, slug: row.slug, mode: mode === "caf" ? "caf" : "guide" };
      const path = guidePath(row.edition);
      const saved = splitSavedChecklist(row.state);
      const state = current && path && parseChecklist(saved.state, key, path, current.guide.documents.map(({ title }) => title));
      return {
        key, revision: row.revision, updatedAt: updatedAt.toISOString(),
        schedule: saved.schedule,
        progress: current && state && path ? checklistProgress(key, state, path, current.guide.documents) : null,
        title: current ? (mode === "caf" ? "Appuntamento ISEE al CAF" : current.title) : null,
      };
    });
  } catch (error) {
    if (missingChecklistTable(error)) return [];
    throw error;
  }
}
