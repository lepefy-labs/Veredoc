import "server-only";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { inspectSource } from "./probe";
import { claimSources, completeSource } from "./sql";
import { logOperationalEvent } from "@/lib/observability/operations";

export async function monitorSources() {
  const token = randomUUID();
  const work = await prisma.$queryRawUnsafe<{ id: string; url: string }[]>(claimSources, token);
  const stats = { claimed: work.length, checked: 0, errors: 0, lost: 0 };
  // Separate rounds keep both memory and the number of simultaneous remote calls bounded.
  for (let offset = 0; offset < work.length; offset += 2) {
    await Promise.all(
      work.slice(offset, offset + 2).map(async (source) => {
        const r = await inspectSource(source.url);
        const n = await prisma.$executeRawUnsafe(
          completeSource,
          source.id,
          token,
          r.status,
          r.error,
          r.digest,
          r.format,
          r.excerpt ?? null,
        );
        if (!n) stats.lost++;
        else if (r.error) stats.errors++;
        else stats.checked++;
      }),
    );
  }
  if (stats.claimed) logOperationalEvent("cms.sources.checked", stats, stats.errors ? "warn" : "info");
  return stats;
}
