import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { checklistProgress, emptyChecklist, parseChecklist, type ChecklistKey } from "../lib/pratiche/checklist-state.ts";
import { editorialGuideIds, practicalGuide } from "../lib/pratiche/guide-content.ts";
import { guidePath } from "../lib/pratiche/guide-paths.ts";
import { safeCallbackPath } from "../lib/security/redirect.ts";

test("le liste accettano i percorsi completi e parziali delle guide correnti", () => {
  for (const edition of editorialGuideIds) {
    const key: ChecklistKey = { edition, slug: "test", mode: "guide" };
    const path = guidePath(edition)!;
    const titles = practicalGuide(edition)!.documents.map(({ title }) => title);
    const base = emptyChecklist(key);
    assert.deepEqual(parseChecklist(base, key, path, titles), base);
    path.options.forEach((option, i) => {
      const partial = { ...base, answers: [i] };
      assert.deepEqual(parseChecklist(partial, key, path, titles), partial);
      const results = "fields" in option ? [option] : option.options;
      results.forEach((result, j) => {
        const state = {
          ...base, answers: results.length === 1 ? [i] : [i, j],
          choice: "ready", showAll: !!result.preparation.other?.length,
        };
        assert.deepEqual(parseChecklist(state, key, path, titles), state);
      });
    });
  }
});

test("risposte incoerenti, campi estranei e testo libero non entrano nella copia salvata", () => {
  const key: ChecklistKey = { edition: "pv_isee_1", slug: "preparazione-dsu-isee", mode: "caf" };
  const path = guidePath(key.edition)!;
  const state = { ...emptyChecklist(key), answers: [0, 1], choice: "ask", items: { average: "missing" } };
  assert.deepEqual(parseChecklist(state, key, path, []), state);
  for (const invalid of [
    { answers: [] }, { answers: [1, 0] }, { answers: [0, 2] }, { answers: ["0"] },
    { answers: [0] }, { answers: [-1] }, { answers: [0, 1, 0] }, { notes: "testo" },
    { showAll: true }, { choice: "unknown" }, { items: { family: "skip" } },
    { items: { path: "ready" } }, { items: { average: "testo" } },
  ]) assert.equal(parseChecklist({ ...state, ...invalid }, key, path, []), null);
  const ordinary: ChecklistKey = { ...key, mode: "guide" };
  for (const items of [["testo"], ["Conto", "Conto"], [1], {}]) {
    assert.equal(parseChecklist({ ...emptyChecklist(ordinary), items }, ordinary, path, ["Conto"]), null);
  }
  const residence = { ...ordinary, edition: "pv_residenza_1" };
  assert.equal(parseChecklist({ ...emptyChecklist(residence), items: { housing: "testo", extras: "unknown", checked: [] } }, residence, guidePath(residence.edition)!, []), null);
});

test("il ritorno dal login ammette solo il passaggio interno della bozza", () => {
  for (const path of ["/guide/cambio-residenza?bozza=1", "/guide/preparazione-dsu-isee?modalita=caf&bozza=1"]) {
    assert.equal(safeCallbackPath(path), path);
  }
  for (const path of ["/guide/esempio?bozza=1&x=1", "/guide/altro/extra?bozza=1", "//example.com/guide/test?bozza=1"]) {
    assert.equal(safeCallbackPath(path), "/dashboard");
  }
});

test("la dashboard conteggia le voci rilevanti e riapre la domanda incompleta", () => {
  const key: ChecklistKey = { edition: "pv_bonus_sociale_1", mode: "guide", slug: "bonus-sociale-luce-gas-acqua" };
  const path = guidePath(key.edition)!;
  const docs = practicalGuide(key.edition)!.documents;
  const base = { ...emptyChecklist(key), answers: [1], items: [docs[2].title] };
  assert.deepEqual(checklistProgress(key, base, path, docs), { ready: 1, total: 3, target: "#percorso" });
  const direct = { ...base, answers: [1, 0], choice: "ready" as const };
  assert.deepEqual(checklistProgress(key, direct, path, docs), { ready: 1, total: 3, target: "#documenti" });
  assert.deepEqual(checklistProgress(key, { ...direct, showAll: true }, path, docs), { ready: 2, total: 4, target: "#documenti" });
});

test("migrazione ripetibile, una lista per versione e modalità, cancellazione a cascata", async () => {
  const db = new PGlite();
  try {
    await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated;
      CREATE TABLE "User" (id text PRIMARY KEY);
      INSERT INTO "User" VALUES ('a'), ('b');`);
    const sql = await readFile(new URL("../supabase/migrations/008_saved_checklists.sql", import.meta.url), "utf8");
    await db.exec(sql);
    await db.exec(sql);
    const add = (user: string, mode: string) => db.query(
      `INSERT INTO "SavedChecklist" ("userId", edition, mode, slug, state, revision) VALUES ($1,'edition',$2,'guide','{}','v1')`, [user, mode]);
    await add("a", "caf");
    await add("a", "guide");
    await add("b", "guide");
    await assert.rejects(add("a", "caf"));
    await db.exec(`DELETE FROM "User" WHERE id='a'`);
    assert.deepEqual((await db.query('SELECT "userId" FROM "SavedChecklist"')).rows, [{ userId: "b" }]);
    await db.exec("SET ROLE anon");
    await assert.rejects(db.query('SELECT * FROM "SavedChecklist"'));
  } finally { await db.close(); }
});
