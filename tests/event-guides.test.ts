import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { eventGuides } from "../lib/pratiche/event-guides.ts";
import { isOfficialUrl, parseWorkflow } from "../lib/pratiche/engine.ts";
import { guideSearch, guideNavigation } from "../lib/pratiche/guide-navigation.ts";
import { plans } from "../lib/pratiche/life-plans.ts";

test("le sette guide sono raggiungibili dai piani, dalla ricerca e dai temi", () => {
  const links = new Set<string>();
  for (const plan of plans) {
    const cases = plan.questions.reduce<number[][]>((prev, [, ...choices]) =>
      prev.flatMap(row => choices.map((_, i) => [...row, i])), [[]]);
    for (const answers of cases) for (const task of plan.tasks(answers)) if (task.guide) links.add(task.guide);
  }
  for (const guide of eventGuides) {
    assert.ok(links.has(guide.slug), guide.slug);
    assert.ok(guideNavigation[guide.slug], guide.slug);
    for (const source of guide.checks) assert.ok(isOfficialUrl(source.href));
  }
  const queries = ["tari trasloco", "come cambio medico di base", "registrare la nascita", "codice fiscale neonato", "NASpI", "dis coll", "errore su SIISL"];
  assert.equal(queries.length, eventGuides.length);
  for (const [i, query] of queries.entries()) {
    const href = "/guide/" + eventGuides[i].slug;
    assert.equal(guideSearch(eventGuides, query).results[0]?.href, href, query);
    assert.ok(!guideSearch([], query).results.some(r => r.href === href));
  }
  assert.equal(isOfficialUrl("https://www.comune.torino.it/altra-pagina"), false);
  assert.equal(isOfficialUrl("https://siisl.lavoro.gov.it.evil.example/"), false);
});

test("seed eventi: due fonti verificate, copertura e checklist coerenti con ogni guida", async () => {
  const db = new PGlite();
  const sql = (name: string) => readFile(new URL("../supabase/" + name, import.meta.url), "utf8");
  try {
    await db.exec('CREATE TABLE "User" ("id" text PRIMARY KEY); CREATE TABLE "AnalysisProfile" ("id" text PRIMARY KEY, "userId" text NOT NULL REFERENCES "User"("id"));');
    for (const file of ["migrations/006_pratiche.sql", "seeds/pratiche_pilots.sql",
      "seeds/pratiche_famiglia_2026-11-22.sql", "seeds/pratiche_guide_2026-11-23.sql",
      "seeds/pratiche_immigrazione_2026-11-23.sql", "seeds/pratiche_eventi_2026-12-27.sql"]) await db.exec(await sql(file));
    for (const guide of eventGuides) {
      const { rows } = await db.query<{ definition: unknown; url: string; instructionIds: string[] }>(`
        SELECT v.definition, s.url, c."instructionIds" FROM "ProcedureDefinition" d
        JOIN "ProcedureVersion" v ON v."procedureId" = d.id
        JOIN "ProcedureCitation" c ON c."procedureVersionId" = v.id
        JOIN "KnowledgeRevision" r ON r.id = c."revisionId"
        JOIN "KnowledgeSource" s ON s.id = c."sourceId" AND s.id = r."sourceId"
        WHERE d.slug=$1 AND v.id=$2 AND d.title=$3 AND v.status='PUBLISHED' AND d.status='PUBLISHED'
        AND v."approvedAt" IS NOT NULL AND s.status='VERIFIED' AND r.status='VERIFIED' AND s."verifiedAt" IS NOT NULL
      `, [guide.slug, guide.versionId, guide.title]);
      assert.equal(rows.length, 2, guide.slug);
      assert.deepEqual(rows.map(row => row.url).sort(), guide.checks.map(note => note.href).sort());
      const flow = parseWorkflow(rows[0].definition);
      const ids = new Set(rows.flatMap(row => row.instructionIds));
      assert.ok(flow.steps.every(step => ids.has(step.id)));
      assert.deepEqual(flow.steps.filter(step => step.kind === "document").map(step => step.title), guide.guide.documents.map(doc => doc.title));
      assert.equal(flow.steps.find(step => step.kind === "portal")?.url, guide.guide.link.href);
    }
    await assert.rejects(db.exec(await sql("seeds/pratiche_eventi_2026-12-27.sql")), /duplicate key/);
  } finally { await db.close(); }
});
