// Server-controlled registry. Each module has its own allowlist.
export const modules = {
  guide: {
    title: "Guide e checklist",
    description: "Gestisci documenti, percorsi decisionali, simulazioni e fonti.",
    permission: "CMS_GUIDE_EDITOR_IDS",
  },
} as const;

export type ModuleId = keyof typeof modules;

export function canEdit(userId: string, id: ModuleId, env: NodeJS.ProcessEnv = process.env) {
  if (!userId || !Object.hasOwn(modules, id)) return false;
  const list = env[modules[id].permission] ?? (id === "guide" ? env.PRATICHE_REVIEWER_IDS : undefined);
  return Boolean(list?.split(",").some((entry) => entry.trim() === userId));
}

export function visibleModules(userId: string) {
  return (Object.keys(modules) as ModuleId[]).filter((id) => canEdit(userId, id));
}
