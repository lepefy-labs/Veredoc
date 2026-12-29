import { editorialApi } from "@/lib/cms/api";
import { schema, summary, validatePublication, type Content } from "@/lib/pratiche/cms-schema";
import { plans } from "@/lib/pratiche/life-plans";
import { PUBLIC_EDITIONS } from "@/lib/pratiche/editorial-editions";

export const { GET, POST } = editorialApi<Content>({
  id: "guide",
  stamp: (content, reviewedOn) => ({ ...content, reviewedOn }),
  schema,
  summary,
  validatePublication,
  async reserved(tx, slug) {
    if (
      plans.some((p) => p.slug === slug) ||
      PUBLIC_EDITIONS.some((e) => e.slug === slug) ||
      ["temi", "percorsi"].includes(slug)
    )
      return true;
    const [row] = await tx.$queryRaw<
      { present: boolean }[]
    >`SELECT to_regclass('"ProcedureDefinition"') IS NOT NULL AS present`;
    return row.present && Boolean(await tx.procedureDefinition.count({ where: { slug } }));
  },
});
