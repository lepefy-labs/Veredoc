import "server-only";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";

export async function familyScope(userId: string, profileId?: string) {
  const profiles = await prisma.analysisProfile.findMany({
    where: { userId },
    orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
    select: { id: true, label: true, isDefault: true },
  });
  const selected = profiles.find((p) => p.id === profileId);
  if (profileId !== undefined && !selected) notFound();
  const query = selected ? "?profilo=" + encodeURIComponent(selected.id) : "";
  return { profiles, selected, profileId, query };
}
