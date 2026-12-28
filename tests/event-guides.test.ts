import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { eventGuides, permitGuides, structuredGuides } from "../lib/pratiche/event-guides.ts";
import { isOfficialUrl, parseWorkflow, progress } from "../lib/pratiche/engine.ts";
import { guideSearch, guideNavigation } from "../lib/pratiche/guide-navigation.ts";
import { preparationList } from "../lib/pratiche/preparation-list.ts";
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

test("seed eventi e permessi con copertura delle fonti e documenti coerenti con le checklist", async () => {
  const db = new PGlite();
  const sql = (name: string) => readFile(new URL("../supabase/" + name, import.meta.url), "utf8");
  try {
    await db.exec('CREATE TABLE "User" ("id" text PRIMARY KEY); CREATE TABLE "AnalysisProfile" ("id" text PRIMARY KEY, "userId" text NOT NULL REFERENCES "User"("id"));');
    for (const file of ["migrations/006_pratiche.sql", "seeds/pratiche_pilots.sql",
      "seeds/pratiche_famiglia_2026-11-22.sql", "seeds/pratiche_guide_2026-11-23.sql",
      "seeds/pratiche_immigrazione_2026-11-23.sql", "seeds/pratiche_eventi_2026-12-27.sql", "seeds/pratiche_permessi_2026-12-28.sql"]) await db.exec(await sql(file));
    for (const guide of structuredGuides) {
      const { rows } = await db.query<{ definition: unknown; url: string; instructionIds: string[] }>(`
        SELECT v.definition, s.url, c."instructionIds" FROM "ProcedureDefinition" d
        JOIN "ProcedureVersion" v ON v."procedureId" = d.id
        JOIN "ProcedureCitation" c ON c."procedureVersionId" = v.id
        JOIN "KnowledgeRevision" r ON r.id = c."revisionId"
        JOIN "KnowledgeSource" s ON s.id = c."sourceId" AND s.id = r."sourceId"
        WHERE d.slug=$1 AND v.id=$2 AND d.title=$3 AND v.status='PUBLISHED' AND d.status='PUBLISHED'
        AND v."approvedAt" IS NOT NULL AND s.status='VERIFIED' AND r.status='VERIFIED' AND s."verifiedAt" IS NOT NULL
      `, [guide.slug, guide.versionId, guide.title]);
      assert.ok(rows.length >= 2, guide.slug);
      assert.ok(rows.every(row => isOfficialUrl(row.url)));
      for (const note of guide.checks) assert.ok(rows.some(row => row.url === note.href), guide.slug);
      const flow = parseWorkflow(rows[0].definition);
      const ids = new Set(rows.flatMap(row => row.instructionIds));
      assert.ok([...flow.steps, ...flow.questions].every(step => ids.has(step.id)));
      if (permitGuides.includes(guide)) {
        const outcomes = guide.path.options.flatMap(o => "fields" in o ? [o] : o.options);
        assert.equal(flow.questions[0].options?.length, 3);
        for (const [i, outcome] of outcomes.entries()) {
          const { items, other } = preparationList(guide.guide.documents, outcome.preparation);
          assert.ok(other.length > 0);
          const expected: Record<string, string> = {
            "In proprio": "Reddito da lavoro autonomo",
            "Primo ingresso autorizzato": "Ingresso e nulla osta",
            "Rinnovo da dipendente": "Buste paga e contributi",
            "Sì, primo rilascio": "Visto e ammissione al corso",
            "Primo anno di laurea": "Prima carriera universitaria",
            "Anno successivo o dottorato": "Iscrizione ed esami degli anni successivi",
            "Anche per familiari": "Familiari, reddito e idoneità alloggiativa",
            "Ho un attestato o un’esenzione": "Attestato di lingua o esenzione",
            "Devo fare il test": "Domanda e risultato del test A2",
            "Per il coniuge": "Matrimonio e rapporto con il coniuge",
            "Figlio minore": "Filiazione e assenso",
            "Genitore a carico": "Genitore a carico",
            "Per lavoro stagionale": "Lavoro stagionale già svolto",
            "Lavoro subordinato": "Studio e proposta di assunzione",
            "Lavoro autonomo": "Studio e progetto autonomo",
          };
          assert.equal(flow.questions[0].options?.[i].label, outcome.choice);
          assert.deepEqual(items.slice(1).map(s => s.title).filter(t => Object.values(expected).includes(t)), [expected[outcome.choice]], outcome.choice);
          const active = progress(flow, { caso: "caso_" + i }, new Set()).steps;
          assert.deepEqual(active.filter(s => s.kind === "document").map(s => s.title), items.slice(1).map(s => s.title), guide.slug);
        }
      } else assert.equal(rows.length, 2);
      assert.deepEqual(flow.steps.filter(step => step.kind === "document").map(step => step.title), guide.guide.documents.map(doc => doc.title));
      assert.equal(flow.steps.find(step => step.kind === "portal")?.url, guide.guide.link.href);
    }
    await assert.rejects(db.exec(await sql("seeds/pratiche_permessi_2026-12-28.sql")), /duplicate key/);
    await assert.rejects(db.exec(await sql("seeds/pratiche_eventi_2026-12-27.sql")), /duplicate key/);
  } finally { await db.close(); }
});

test("i cinque permessi compaiono solo dopo la pubblicazione e rimandano anche al patronato", () => {
  const queries = ["documenti rinnovo permesso lavoro", "documenti rinnovo per studio", "carta di soggiorno", "coesione familiare", "convertire permesso da studio a lavoro"];
  assert.equal(permitGuides.length, queries.length);
  for (const [index, guide] of permitGuides.entries()) {
    const path = "/guide/" + guide.slug;
    const query = queries[index];
    assert.equal(guideNavigation[guide.slug].topic, "immigrazione");
    assert.equal(guideSearch(structuredGuides, query).results[0]?.href, path, query);
    const fallback = guideSearch([], query).results[0]?.href;
    assert.ok(guide.checks.some(note => note.href === fallback), query);
    assert.ok(guide.guide.supportingList && !isOfficialUrl(guide.guide.supportingList.href));
  }
});
