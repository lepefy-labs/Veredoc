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
  const partial = checklistProgress(key, base, path, docs);
  assert.equal(partial.target, "#percorso");
  assert.equal(partial.groups[0].label, "Percorso da completare");
  assert.deepEqual(partial.groups[1].titles, docs.slice(0, 2).map(item => item.title));
  const direct = { ...base, answers: [1, 0], choice: "ready" as const };
  const selected = checklistProgress(key, direct, path, docs);
  assert.deepEqual([selected.ready, selected.total, selected.target], [1, 3, "#documenti"]);
  assert.equal(selected.next, docs[0].detail);
  const all = checklistProgress(key, { ...direct, showAll: true }, path, docs);
  assert.deepEqual([all.ready, all.total, all.groups], [2, 4, selected.groups]);
  const hidden = checklistProgress(key, { ...direct, items: [docs[0].title, docs[1].title] }, path, docs);
  assert.deepEqual(hidden.groups, []);
  assert.equal(hidden.target, "#passaggi");
  const expanded = checklistProgress(key, { ...direct, showAll: true, items: [docs[0].title, docs[1].title] }, path, docs);
  assert.deepEqual(expanded.groups[0].titles, [docs[2].title]);
});

test("residenza con tutte le spunte resta da verificare finché mancano titolo o allegati", () => {
  const key: ChecklistKey = { edition: "pv_residenza_1", mode: "guide", slug: "cambio-residenza" };
  const path = guidePath(key.edition)!;
  const docs = practicalGuide(key.edition)!.documents;
  const checked = [docs[0].title, docs[1].title];
  const base = emptyChecklist(key);
  const pending = checklistProgress(key, { ...base, items: { housing: null, extras: "unknown", checked } }, path, docs);
  assert.equal(pending.ready, pending.total);
  assert.equal(pending.groups[0].titles.length, 2);
  assert.match(pending.next, /titolo/);
  const home = { housing: "Casa di proprietà" as const, checked };
  const unknown = checklistProgress(key, { ...base, items: { ...home, extras: "unknown" } }, path, docs);
  assert.equal(unknown.target, "#documenti");
  assert.match(unknown.next, /allegati/);
  const needed = checklistProgress(key, { ...base, items: { ...home, extras: "needed" } }, path, docs);
  assert.deepEqual(needed.groups[0].titles, [docs[4].title]);
  const done = checklistProgress(key, { ...base, items: { ...home, extras: "none" } }, path, docs);
  assert.deepEqual(done.groups, []);
  assert.equal(done.target, "#dove");
});

test("il CAF distingue recuperi, domande, esclusioni rilevanti e controlli senza alterare i totali", () => {
  const key: ChecklistKey = { edition: "pv_isee_1", mode: "caf", slug: "preparazione-dsu-isee" };
  const path = guidePath(key.edition)!;
  const base = { ...emptyChecklist(key), answers: [1], choice: "ask" as const };
  const items = { family: "ready", lease: "skip", assets: "skip", average: "missing" } as const;
  const list = checklistProgress(key, { ...base, items }, path, []);
  assert.deepEqual([list.ready, list.total, list.target], [1, 6, "#documenti"]);
  assert.deepEqual(list.groups.map(group => group.titles), [
    ["Giacenza media"], ["Contratto registrato ed eventuali variazioni"], ["Contratto di affitto e canone"],
    ["Documenti sui redditi", "Saldo al 31 dicembre", "Altre richieste della sede"],
  ]);
  const ready = { ...items, average: "ready", income: "ready", balance: "ready", extra: "ready" } as const;
  const ask = checklistProgress(key, { ...base, items: ready }, path, []);
  assert.equal(ask.target, "#promemoria");
  assert.match(ask.next, /Quale canone annuo/);
  const excluded = checklistProgress(key, { ...base, choice: "ready", items: ready }, path, []);
  assert.equal(excluded.ready, excluded.total);
  assert.equal(excluded.target, "#documenti");
  assert.match(excluded.next, /esclusa/);
  const done = checklistProgress(key, { ...base, choice: "ready", items: { ...ready, lease: "ready" } }, path, []);
  assert.deepEqual(done.groups, []);
  assert.equal(done.target, "#promemoria");
});

test("le guide propongono la prima voce del percorso e consentono di terminare senza percorso", () => {
  for (const edition of editorialGuideIds) {
    const key: ChecklistKey = { edition, mode: "guide", slug: "test" };
    const path = guidePath(edition)!;
    const docs = practicalGuide(edition)!.documents;
    const checked = docs.map(item => item.title);
    const items = edition === "pv_residenza_1"
      ? { housing: "Casa di proprietà" as const, extras: "none" as const, checked } : checked;
    const base = { ...emptyChecklist(key), items };
    assert.deepEqual(checklistProgress(key, base, path, docs).groups, []);
    path.options.forEach((option, i) => {
      const outcomes = "fields" in option ? [option] : option.options;
      outcomes.forEach((result, j) => {
        const answers = outcomes.length === 1 ? [i] : [i, j];
        const progress = checklistProgress(key, { ...base, answers }, path, docs);
        assert.deepEqual(progress.groups[0].titles, [result.preparation.title]);
        assert.equal(progress.next, result.preparation.detail);
        assert.equal(progress.ready + 1, progress.total);
      });
    });
  }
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

test("Anno DSU e stato dichiarato restano facoltativi e distinti dalla lista pronta", () => {
  const key: ChecklistKey = { edition: "pv_isee_1", slug: "preparazione-dsu-isee", mode: "caf" };
  const path = guidePath(key.edition)!;
  const state = emptyChecklist(key);
  const parse = (patch:object) => parseChecklist({...state,...patch},key,path,[]);
  assert.deepEqual(parse({}),state);
  for(const patch of [{year:2025},{year:"2027"},{year:2027.1},{outcome:"submitted"},{outcome:"constructor"},{note:"test"}])
    assert.equal(parse(patch),null);
  assert.equal(parseChecklist({...state,items:[],year:2027},{edition:"pv_other",slug:"test",mode:"guide"},path,[]),null);
  for(const outcome of ["more","waiting","done"] as const){
    const value=parse({outcome,year:2027})!;
    const p=checklistProgress(key,value,path,[]);
    assert.equal(p.year,2027);
    assert.equal(p.outcome,outcome);
    assert.equal(p.ready,0);
    assert.equal(p.target,outcome==="more"?"#documenti":"#esito");
  }
});
