import { plans } from "@/lib/pratiche/life-plans";
import type { MetadataRoute } from "next";
import { praticheEnabled } from "@/lib/pratiche/feature";
import { immigrationTopicPath } from "@/lib/pratiche/guide-navigation";
import { familyPaths, familyTopicPath } from "@/lib/pratiche/family-navigation";
import { publicGuides } from "@/lib/pratiche/public-guides";

export const dynamic = "force-dynamic";

const origin = "https://www.veredoc.it";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = ["/", "/bonus", "/analisi", "/privacy", "/termini"].map((pathname) => ({
    url: new URL(pathname, origin).href,
  }));

  if (praticheEnabled()) {
    const guides = await publicGuides();
    for (const pathname of ["/guide", immigrationTopicPath, ...plans.map(plan => "/guide/" + plan.slug)]) {
      entries.push({ url: new URL(pathname, origin).href });
    }
    if (familyPaths.some(({ slug }) => guides.some((guide) => guide.slug === slug))) {
      entries.push({ url: new URL(familyTopicPath, origin).href });
    }
    for (const { slug, lastModified } of guides) {
      entries.push({
        url: new URL(`/guide/${slug}`, origin).href,
        ...(lastModified ? { lastModified } : {}),
      });
    }
    entries.push({ url: new URL("/per-i-caf", origin).href });
  }

  return entries;
}
