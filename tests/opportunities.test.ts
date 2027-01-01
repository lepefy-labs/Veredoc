import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import {
  defaults,
  parseAnswers,
  parseResults,
  parsePolicy,
  choices,
  status,
  suggest,
  type ListSignal,
} from "../lib/opportunities/engine.ts";

test("Check-up: risposte e priorità chiuse, niente testo libero, duplicati o proprietà ereditate", () => {
  assert.deepEqual(parseAnswers(["pay", "caf"]), ["caf", "pay"]);
  for (const input of [[], null, {}, ["pay", "pay"], ["__proto__"], ["dato libero"], [false]])
    assert.equal(parseAnswers(input), null);
  assert.deepEqual(parsePolicy(defaults), defaults);
  for (const input of [null, {}, { ...defaults, pay: -1 }, { ...defaults, pay: "2" }, { ...defaults, extra: 1 }])
    assert.equal(parsePolicy(input), null);
  assert.ok(!choices("caf").includes("changed"));
  assert.deepEqual(parseResults({ pay: { value: "ready", day: "2027-01-01" } }), {});
  assert.equal(status("dismissed"), "dismissed");
  assert.equal(status("pending"), "open");
  assert.equal(status("ready"), "closed");
  assert.equal(status("integration"), "open");
});

test("CAF: ripresa della lista corretta e integrazione prima degli altri passaggi", () => {
  const published = new Set(["preparazione-dsu-isee", "percorso-cambio-casa"]);
  const list: ListSignal = {
    key: { slug: "preparazione-dsu-isee", mode: "caf", edition: "isee" },
    progress: {
      ready: 3,
      total: 4,
      groups: [{ label: "Manca", titles: ["Saldo"] }],
      target: "#documenti",
      next: "Recupera il saldo",
    },
  };
  const result = suggest(["move", "caf", "children"], {}, defaults, "a b", [], [list], published);
  assert.deepEqual(
    result.map((r) => r.topic),
    ["caf", "move"],
  );
  assert.match(result[0].why, /Recupera il saldo/);
  assert.equal(result[0].href, "/guide/preparazione-dsu-isee?modalita=caf&profilo=a+b#documenti");
  const after = suggest(
    ["caf"],
    { caf: { value: "integration", day: "2027-01-31" } },
    defaults,
    "a",
    [],
    [],
    published,
  );
  assert.equal(after[0].rank, 0);
  assert.match(after[0].why, /integrazione/);
  assert.equal(
    suggest(["caf"], { caf: { value: "ready", day: "2027-01-31" } }, defaults, "a", [], [], published).length,
    0,
  );
  assert.equal(suggest(["caf"], {}, { ...defaults, caf: 0 }, "a", [], [list], published).length, 0);
});

test("Documenti: importi incerti prima del confronto, nessun confronto tra luce e gas", () => {
  const light = { id: "1", type: "BOLLETTA_LUCE", review: null };
  const gas = { id: "2", type: "BOLLETTA_GAS", review: null };
  const other = { ...light, id: "3" };
  const uncertain = { ...light, review: { kind: "verifica" } };
  assert.equal(
    suggest(["switched"], {}, defaults, "p", [light, gas], [], new Set())[0].href,
    "/analyze?profile=p",
  );
  assert.equal(
    suggest(["switched"], {}, defaults, "p", [light, other], [], new Set())[0].href,
    "/dashboard/risparmi?profilo=p",
  );
  const checks = suggest(["light", "switched"], {}, defaults, "p", [uncertain, other], [], new Set());
  assert.equal(checks.length, 1);
  assert.equal(checks[0].href, "/analyze?id=1");
  assert.equal(checks[0].rank, 0);
  assert.equal(suggest(["pay", "gas"], {}, { ...defaults, gas: 1 }, "p", [gas], [], new Set())[0].topic, "gas");
});
test("015: dati privati, vincoli e cancellazione del solo profilo interessato", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      `CREATE ROLE anon; CREATE TABLE "AnalysisProfile"(id text PRIMARY KEY);INSERT INTO "AnalysisProfile" VALUES ('p'),('f');`,
    );
    await db.exec(
      await readFile(new URL("../supabase/migrations/015_opportunities.sql", import.meta.url), "utf8"),
    );
    const add = (id: string) =>
      db.query(`INSERT INTO "ProfileCheckup" VALUES ($1,'["pay"]','{}','v1',now())`, [id]);
    await add("p");
    await add("f");
    await assert.rejects(add("p"));
    await assert.rejects(add("x"));
    await db.exec(`DELETE FROM "AnalysisProfile" WHERE id='p'`);
    assert.deepEqual((await db.query('SELECT "profileId" FROM "ProfileCheckup"')).rows, [{ profileId: "f" }]);
    await db.exec("SET ROLE anon");
    await assert.rejects(db.exec('SELECT * FROM "ProfileCheckup"'));
    await assert.rejects(db.exec('SELECT * FROM "OpportunityPolicy"'));
  } finally {
    await db.close();
  }
});

test("Una nuova analisi riapre un controllo concluso, mai un suggerimento nascosto", () => {
  const doc = { id: "new", type: "BUSTA_PAGA", createdAt: new Date("2027-01-03T08:00:00Z"), review: null };
  for (const [value, day, count] of [
    ["clarified", "2027-01-01", 1],
    ["dismissed", "2027-01-01", 0],
    ["clarified", "2027-01-03", 0],
  ] as const) {
    const result = suggest(["pay"], { pay: { value, day } }, defaults, "p", [doc], [], new Set());
    assert.equal(result.length, count);
  }
  assert.deepEqual(parseResults({ pay: { value: "clarified", day: "2027-02-29" } }), {});
});
