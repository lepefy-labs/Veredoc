import test from "node:test";
import { canEdit } from "../lib/cms/modules.ts";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { exercises, schema, summary, validatePublication, type Content } from "../lib/pratiche/cms-schema.ts";
import { practicalGuide } from "../lib/pratiche/guide-content.ts";
import { PUBLIC_EDITIONS } from "../lib/pratiche/editorial-editions.ts";
import { guidePath } from "../lib/pratiche/guide-paths.ts";
import { guideChecks } from "../lib/pratiche/guide-checks.ts";
import { guideExercises } from "../lib/pratiche/guide-exercises.ts";
import { emptyChecklist, parseChecklist, checklistProgress } from "../lib/pratiche/checklist-state.ts";

const sql = (name: string) => readFile(new URL("../supabase/" + name + ".sql", import.meta.url), "utf8");
const seed = await sql("seeds/editorial_26");
const entries = JSON.parse(seed.split("$guides$")[1]) as { slug: string; id: string; content: Content }[];

test("CMS · migrazione atomica e liste preesistenti, comprese le scadenze", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      'CREATE TABLE "User" (id text PRIMARY KEY); INSERT INTO "User" VALUES (\'u\'); CREATE TABLE "AnalysisProfile" (id text PRIMARY KEY,"userId" text);',
    );
    for (const f of [
      "migrations/006_pratiche",
      "migrations/008_saved_checklists",
      "seeds/pratiche_pilots",
      "seeds/pratiche_famiglia_2026-11-22",
      "seeds/pratiche_guide_2026-11-23",
      "seeds/pratiche_immigrazione_2026-11-23",
      "seeds/pratiche_eventi_2026-12-27",
      "seeds/pratiche_permessi_2026-12-28",
    ])
      await db.exec(await sql(f));
    for (const { slug, versionId } of PUBLIC_EDITIONS) {
      const key = { slug, edition: versionId, mode: "guide" as const };
      const state = emptyChecklist(key);
      const path = guidePath(versionId)!;
      state.answers = ["fields" in path.options[0] ? 0 : 1];
      if (Array.isArray(state.items)) state.items.push(practicalGuide(versionId)!.documents[0].title);
      await db.query(
        'INSERT INTO "SavedChecklist" ("userId",slug,edition,mode,state,revision) VALUES ($1,$2,$3,$4,$5,$6)',
        [
          "u",
          slug,
          versionId,
          "guide",
          JSON.stringify({ ...state, schedule: { deadline: "2027-01-02" } }),
          "saved",
        ],
      );
    }
    const saved = async () => (await db.query('SELECT * FROM "SavedChecklist" ORDER BY slug')).rows;
    const before = await saved();
    await db.exec(await sql("migrations/011_editorial"));
    await db.exec(seed);
    assert.deepEqual(await saved(), before);
    const rows = await db.query<{
      slug: string;
      edition: string;
      content: Content;
      summary: unknown;
      state: ReturnType<typeof emptyChecklist> & { schedule: unknown };
    }>(
      'SELECT g.slug,g.edition,g.summary,p.content,s.state FROM "EditorialEntry" g JOIN "EditorialPublication" p ON p.module=g.module AND p.slug=g.slug AND p.revision=g.live JOIN "SavedChecklist" s ON s.edition=g.edition AND s.slug=g.slug',
    );
    assert.equal(rows.rows.length, 26);
    await db.exec(`INSERT INTO "EditorialEntry"(module, slug, edition)
      SELECT 'other', slug, edition FROM "EditorialEntry" WHERE module='guide' LIMIT 1`);
    await assert.rejects(
      db.exec(`UPDATE "EditorialEntry" SET live=1,summary='{}' WHERE module='other'`),
      /foreign key/,
    );
    for (const { edition, content: c, slug, summary: card, state } of rows.rows) {
      assert.deepEqual(schema.parse(c), c);
      assert.equal(validatePublication(c, c), undefined);
      assert.deepEqual(summary(c), card);
      assert.deepEqual(c.guide, JSON.parse(JSON.stringify(practicalGuide(edition))));
      assert.deepEqual(c.checks, guideChecks(edition));
      assert.deepEqual(c.path, JSON.parse(JSON.stringify(guidePath(edition))));
      assert.equal(exercises(c).length, 3);
      for (const item of guideExercises(edition, c.path))
        assert.deepEqual(
          exercises(c).find((s) => s.caseName === item.caseName),
          JSON.parse(JSON.stringify(item)),
        );
      const key = { edition, slug, mode: "guide" as const };
      const { schedule, ...input } = state;
      assert.ok(schedule);
      const parsed = parseChecklist(
        input,
        key,
        c.path,
        c.guide.documents.map((d) => d.title),
      );
      assert.ok(parsed);
      assert.deepEqual(
        checklistProgress(key, parsed, c.path, c.guide.documents),
        checklistProgress(key, input, guidePath(edition)!, practicalGuide(edition)!.documents),
      );
    }
    await assert.rejects(db.exec(seed), /duplicate key/);
    assert.deepEqual(await saved(), before);
  } finally {
    await db.close();
  }
});

test("CMS · rifiuta modifiche incompatibili, campi estranei e collegamenti pericolosi", () => {
  const original = entries[0].content;
  const c = structuredClone(original);
  c.guide.documents.shift();
  assert.ok(validatePublication(c, original));
  assert.equal(schema.safeParse({ ...original, script: "x" }).success, false);
  for (const href of ["javascript:alert(0)", "https://www.inps.it.example.com/", "https://fake@www.inps.it/"]) {
    c.guide.link.href = href;
    assert.equal(schema.safeParse(c).success, false);
  }
  const changed = structuredClone(original);
  changed.path.options.reverse();
  assert.ok(validatePublication(changed, original));
  const broken = structuredClone(original);
  broken.simulations[1].field = 90;
  assert.ok(validatePublication(broken, original));
});

test("CMS · accesso alle guide con permesso indipendente e revoca esplicita", () => {
  const env = {
    NODE_ENV: "test",
    PRATICHE_REVIEWER_IDS: "old",
    CMS_GUIDE_EDITOR_IDS: "redazione, editor",
  } as const;
  assert.equal(canEdit("old", "guide", env), false);
  assert.equal(canEdit("editor", "guide", env), true);
  assert.equal(canEdit("editor", "guide", { ...env, CMS_GUIDE_EDITOR_IDS: "" }), false);
  assert.equal(canEdit("old", "guide", { ...env, CMS_GUIDE_EDITOR_IDS: undefined }), true);
  assert.equal(canEdit("", "guide", env), false);
});
