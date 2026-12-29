import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { outcomes, schema, validatePublication, type Content } from "../lib/pratiche/cms-schema.ts";
import { emptyChecklist, parseChecklist } from "../lib/pratiche/checklist-state.ts";
import { preparationList } from "../lib/pratiche/preparation-list.ts";
import { sourceReport } from "../lib/cms/validation.ts";
import { differences } from "../lib/cms/changes.ts";
import { approved } from "../lib/cms/monitor/probe.ts";

const sql = (name: string) => readFileSync(new URL("../supabase/" + name + ".sql", import.meta.url), "utf8");
const seed = sql("seeds/editorial_26");
const audit = sql("seeds/editorial_audit_36");
type Patch = { slug: string; docs: { title: string; paths?: number[] }[] };
const patches: Patch[] = JSON.parse(audit.split("$changes$")[1]);

test("Audit 36 · 26 bozze, 78 percorsi, liste salvate e conflitti atomici", async () => {
  const db = new PGlite();
  try {
    await db.exec(sql("migrations/011_editorial"));
    await db.exec(seed.replace(/IF NOT EXISTS[\s\S]*?END IF;/, ""));
    await db.exec(sql("migrations/012_editorial_quality"));
    await db.exec(sql("migrations/013_editorial_review"));
    await db.exec(
      `UPDATE "EditorialEntry" SET draft='{"test":true}' WHERE slug='voltura-o-subentro-luce-gas'`,
    );
    await assert.rejects(db.exec(audit), /Review changed guide before import: voltura/);
    await db.exec("ROLLBACK");
    assert.equal((await db.query('SELECT FROM "EditorialEntry" WHERE draft IS NOT NULL')).rows.length, 1);
    await db.exec('UPDATE "EditorialEntry" SET draft=NULL');
    await db.exec(audit);
    const rows = (
      await db.query<{ slug: string; edition: string; content: Content; draft: Content }>(
        `SELECT e.slug,e.edition,p.content,e.draft FROM "EditorialEntry" e JOIN "EditorialPublication" p USING(module,slug) WHERE e.live=1 AND p.revision=1 AND e.revision=2`,
      )
    ).rows;
    assert.equal(rows.length, 26);
    assert.equal((await db.query('SELECT FROM "EditorialAudit"')).rows.length, 26);
    assert.equal((await db.query('SELECT FROM "EditorialReference"')).rows.length, 110);
    assert.equal((await db.query('SELECT FROM "EditorialPublication"')).rows.length, 26);
    for (const { slug, edition, content, draft } of rows) {
      const patch = patches.find((p) => p.slug === slug)!;
      assert.ok(schema.safeParse(draft).success, slug + " " + schema.safeParse(draft).error?.message);
      assert.equal(validatePublication(draft, content), undefined, slug);
      const report = sourceReport(draft, new Map(), new Map());
      assert.equal(report.blocked, false, slug);
      assert.ok(report.manual > 0, slug);
      assert.ok(differences(content, draft).length > 0, slug);
      assert.equal(draft.reviewedOn, content.reviewedOn);
      assert.equal(draft.guide.steps.length, content.guide.steps.length + 1);
      const ref = draft.guide.steps.at(-1)?.source;
      if (ref) assert.ok(approved(ref.href), slug);
      const titles = draft.guide.documents.map((d) => d.title);
      assert.equal(titles.length, content.guide.documents.length + patch.docs.length);
      if (edition === "pv_residenza_1") assert.equal(titles.length, 5);
      const key = { slug, edition, mode: "guide" as const };
      const paths = content.path.options.flatMap((o, i) =>
        "fields" in o
          ? [[i]]
          : [
              [i, 0],
              [i, 1],
            ],
      );
      outcomes(draft.path).forEach(({ preparation }, i) => {
        const state = emptyChecklist(key);
        state.answers = paths[i];
        state.choice = "ready";
        const checked = content.guide.documents.map((d) => d.title);
        state.items = edition === "pv_residenza_1" ? { housing: null, extras: "unknown", checked } : checked;
        assert.ok(parseChecklist(state, key, draft.path, titles), slug);
        const visible = preparationList(draft.guide.documents, preparation).items.map((d) => d.title);
        for (const doc of patch.docs)
          assert.equal(visible.includes(doc.title), doc.paths?.includes(i) ?? true, slug);
      });
    }
    await assert.rejects(db.exec(audit), /Review changed guide/);
    await db.exec("ROLLBACK");
  } finally {
    await db.close();
  }
});
