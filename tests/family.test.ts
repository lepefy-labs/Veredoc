import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { checklistUrl, listAnchor, type ChecklistKey } from "../lib/pratiche/checklist-state.ts";

test("Indirizzo e ancoraggio distinti per la stessa lista CAF", () => {
  const key: ChecklistKey = { slug: "isee", edition: "v1", mode: "caf" };
  assert.equal(checklistUrl(key), "/guide/isee?modalita=caf");
  assert.equal(listAnchor(key), "lista-v1-caf");
  const other = { ...key, profileId: "c2" };
  assert.equal(checklistUrl(other), "/guide/isee?modalita=caf&profilo=c2");
  assert.equal(listAnchor(other), "lista-v1-caf-c2");
});

test("014 conserva le liste esistenti, separa i profili e impedisce spostamenti tra account", async () => {
  const db = new PGlite();
  const migration = (name: string) =>
    readFile(new URL("../supabase/migrations/" + name + ".sql", import.meta.url), "utf8");
  try {
    await db.exec(`CREATE TABLE "User"(id text PRIMARY KEY);
 CREATE TABLE "AnalysisProfile"(id text PRIMARY KEY, "userId" text REFERENCES "User" ON DELETE CASCADE, "isDefault" boolean);
 INSERT INTO "User" VALUES ('a'),('b');
 INSERT INTO "AnalysisProfile" VALUES ('a1','a',true),('a2','a',false),('b1','b',true);`);
    await db.exec(await migration("008_saved_checklists"));
    const add = `INSERT INTO "SavedChecklist" ("userId",edition,mode,slug,state,revision) VALUES ('a','v','caf','isee','{"schedule":{"due":"2030-01-01"}}','old')`;
    await db.exec(add);
    await db.exec(await migration("014_family_checklists"));
    assert.deepEqual((await db.query('SELECT "profileId",revision,state FROM "SavedChecklist"')).rows, [
      { profileId: "a1", revision: "old", state: { schedule: { due: "2030-01-01" } } },
    ]);
    await assert.rejects(db.exec(add));
    await assert.rejects(db.exec(`UPDATE "SavedChecklist" SET "profileId"='b1'`));
    await db.exec(`UPDATE "SavedChecklist" SET "profileId"='a2'`);
    await db.exec(add);
    await assert.rejects(db.exec(`DELETE FROM "AnalysisProfile" WHERE id='a2'`));
    await db.exec(`DELETE FROM "User" WHERE id='a'`);
    assert.equal((await db.query('SELECT * FROM "SavedChecklist"')).rows.length, 0);
  } finally {
    await db.close();
  }
});
