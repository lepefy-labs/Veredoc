import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { Prisma } from "@prisma/client";
import type { EmailSendResult, TransactionalEmail } from "../lib/email.ts";
import { checklistMessage, defaultSettings, parseEmailSettings } from "../lib/notifications/checklist-email.ts";
import { claimChecklistEmails, dispatchChecklistEmails, finishChecklistEmail, type DailyClaim } from "../lib/notifications/checklist-dispatch.ts";

test("preferenze disattivate di default, valide solo per tipi e orari previsti", () => {
  assert.equal(defaultSettings.deadlines || defaultSettings.reminders, false);
  assert.deepEqual(parseEmailSettings(defaultSettings), defaultSettings);
  for (const patch of [{ hour: 21 }, { hour: "8" }, { deadlines: 1 }, { reminders: null },
    { revision: "" }, { email: "other@example.com" }, { userId: "other" }]) {
    assert.equal(parseEmailSettings({ ...defaultSettings, ...patch }), null);
  }
});

test("l’email include solo conteggi, dashboard e impostazioni", () => {
  const input = { email: "user@example.com", dispatchId: "private-id", deadlines: 2, reminders: 1 };
  const msg = checklistMessage("https://www.veredoc.it", input);
  for (const content of [msg.htmlContent, msg.textContent]) {
    assert.match(content, /2 scadenze e 1 promemoria/);
    assert.match(content, /https:\/\/www.veredoc.it\/dashboard#scadenzario/);
    assert.match(content, /https:\/\/www.veredoc.it\/account#notifiche/);
    assert.doesNotMatch(content, /private-id|user@example.com/);
  }
  assert.equal(msg.idempotencyKey, input.dispatchId);
});

test("migrazione 009 e riepilogo giornaliero con opt-in, orario di Roma e retry protetti", async () => {
  const db = new PGlite();
  try {
    await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated;
      CREATE TABLE "User" (id text PRIMARY KEY, email text);
      CREATE TABLE "AccountState" ("userId" text PRIMARY KEY, "emailVerifiedAt" timestamptz);
      INSERT INTO "User" VALUES ('a','a@example.com'),('b','b@example.com'),('c','c@example.com');
      INSERT INTO "AccountState" VALUES ('a',now()), ('b',NULL);`);
    await db.exec(readFileSync(new URL("../supabase/migrations/008_saved_checklists.sql", import.meta.url), "utf8"));
    const migration = readFileSync(new URL("../supabase/migrations/009_checklist_email.sql", import.meta.url), "utf8");
    await db.exec(migration);
    await db.exec(migration);
    await db.exec('CREATE TABLE "Document" ("userId" text, status text, "deletedAt" timestamptz)');
    const agenda = readFileSync(new URL("../supabase/migrations/010_agenda.sql", import.meta.url), "utf8");
    await db.exec(agenda);
    await db.exec(agenda);
    await db.exec(`INSERT INTO "SavedChecklist" ("userId", edition, mode, slug, revision, state)
      SELECT id, 'one', 'guide', 'sensitive-title', '1',
        '{"schedule":{"due":"2027-07-12","remind":"2027-07-12","kind":"review"}}' FROM "User";
      INSERT INTO "SavedChecklist" ("userId", edition, mode, slug, revision, state)
      VALUES ('a','one','caf','sensitive-title','1','{"schedule":{"due":"2027-07-12"}}');
      INSERT INTO "ChecklistEmail" ("userId", revision) SELECT id, 'p1' FROM "User";`);
    const claim = async (q: Prisma.Sql) => (await db.query<DailyClaim>(q.text, q.values)).rows;
    const finish = async (q: Prisma.Sql) => (await db.query(q.text, q.values)).affectedRows ?? 0;
    let now = new Date("2027-07-12T06:00:00Z");
    const get = () => claim(claimChecklistEmails(now, 5));
    assert.deepEqual(await get(), []);
    await db.exec('UPDATE "ChecklistEmail" SET reminders=true, deadlines=true, hour=13');
    assert.deepEqual(await get(), []);
    now = new Date("2027-07-12T11:00:00Z");
    const sends: TransactionalEmail[] = [];
    const run = (result: EmailSendResult) => dispatchChecklistEmails({
      now: () => now, claim, finish, send: async email => { sends.push(email); return result; },
    });
    const retry = { ok: false, kind: "ambiguous", code: "timeout" } as const;
    const ok = { ok: true, messageId: null, deduplicated: false } as const;
    await Promise.all([run(retry), run(retry)]);
    assert.equal(sends.length, 1);
    assert.equal(sends[0].to, "a@example.com");
    assert.match(sends[0].textContent, /2 scadenze e 1 promemoria/);
    assert.doesNotMatch(sends[0].textContent, /sensitive-title/);
    now = new Date("2027-07-12T11:05:00Z");
    await db.exec('UPDATE "ChecklistEmail" SET reminders=false, deadlines=false');
    assert.deepEqual(await get(), []);
    await db.exec('UPDATE "ChecklistEmail" SET reminders=true');
    await db.exec(`UPDATE "SavedChecklist" SET state='{}' WHERE mode='guide'`);
    assert.deepEqual(await get(), []);
    await db.exec('UPDATE "ChecklistEmail" SET deadlines=true');
    assert.equal((await run(ok)).sent, 1);
    assert.equal(sends[1].idempotencyKey, sends[0].idempotencyKey);
    assert.match(sends[1].textContent, /1 scadenza/);
    assert.doesNotMatch(sends[1].textContent, /promemoria/);
    now = new Date("2027-07-12T20:00:00Z");
    assert.deepEqual(await get(), []);
    now = new Date("2027-07-12T22:00:00Z");
    assert.deepEqual(await get(), []);
    now = new Date("2027-07-13T12:00:00Z");
    assert.deepEqual(await get(), []);
    await db.exec(`UPDATE "SavedChecklist" SET state='{"schedule":{"due":"2027-07-13"}}' WHERE mode='caf'`);
    const [lease] = await get();
    assert.notEqual(lease.dispatchId, sends[0].idempotencyKey);
    assert.deepEqual(await get(), []);
    now = new Date("2027-07-13T12:05:00Z");
    const [second] = await get();
    assert.equal(second.dispatchId, lease.dispatchId);
    assert.equal(await finish(finishChecklistEmail(lease, ok, now)), 0);
    now = new Date("2027-07-13T12:11:00Z");
    assert.deepEqual(await get(), []);
    // Winter time, reminder only. A definite refusal can be retried after
    // the ambiguity window, but only if a verified recipient is still eligible.
    await db.exec(`UPDATE "SavedChecklist" SET state='{"schedule":{"remind":"2027-12-01","kind":"review"}}';
      UPDATE "ChecklistEmail" SET deadlines=false, reminders=true, hour=18;`);
    now = new Date("2027-12-01T16:59:00Z");
    assert.deepEqual(await get(), []);
    now = new Date("2027-12-01T17:00:00Z");
    assert.equal((await run({ ok: false, kind: "rate_limited", code: "busy" })).notSent, 1);
    now = new Date("2027-12-01T17:15:00Z");
    await db.exec(`UPDATE "AccountState" SET "emailVerifiedAt"=NULL WHERE "userId"='a'`);
    assert.deepEqual(await get(), []);
    await db.exec(`UPDATE "User" SET email='new@example.com' WHERE id='a';
      UPDATE "AccountState" SET "emailVerifiedAt"=now() WHERE "userId"='a'`);
    assert.equal((await run(ok)).sent, 1);
    assert.equal(sends.at(-1)?.to, "new@example.com");
    assert.match(sends.at(-1)!.textContent, /2 promemoria/);
    assert.doesNotMatch(sends.at(-1)!.textContent, /\d+ scadenz[ae]/);
    await db.exec(`UPDATE "ChecklistEmail" SET reminders=false; UPDATE "ChecklistEmail" SET reminders=true;`);
    assert.deepEqual(await get(), []);
    now = new Date("2027-12-06T17:00:00Z"); // Monday
    await db.exec(`INSERT INTO "Document" VALUES
      ('a','DONE',null,'{"due":"2027-12-06","remind":"2027-12-06"}'),
      ('a','DONE',null,'{"due":"2027-12-12"}'),
      ('a','DONE',null,'{"due":"2027-12-13"}'),
      ('a','DONE',null,'{"due":"2027-12-06","done":true}'),
      ('a','DELETED',now(),'{"due":"2027-12-06"}'),
      ('b','DONE',null,'{"due":"2027-12-06"}');
      UPDATE "SavedChecklist" SET state='{"schedule":{"due":"2027-12-06","done":true}}';
      UPDATE "ChecklistEmail" SET weekly=true, deadlines=true;`);
    assert.deepEqual(await get(), []);
    await db.exec('UPDATE "ChecklistEmail" SET documents=true');
    assert.equal((await run(ok)).sent, 1);
    assert.match(sends.at(-1)!.textContent, /1 scadenza e 1 promemoria. Da oggi a domenica hai 3 date/);
    assert.deepEqual(await get(), []);
    now = new Date("2027-12-07T17:00:00Z");
    assert.deepEqual(await get(), []);
    now = new Date("2027-12-13T17:00:00Z");
    await db.exec('UPDATE "ChecklistEmail" SET deadlines=false, reminders=false');
    assert.equal((await run(ok)).sent, 1);
    assert.match(sends.at(-1)!.textContent, /^Da oggi a domenica hai 1 data/);
    await db.exec(`DELETE FROM "User" WHERE id='a'`);
    assert.equal((await db.query('SELECT * FROM "ChecklistEmail" WHERE "userId"=\'a\'')).rows.length, 0);
    await db.exec("SET ROLE authenticated");
    await assert.rejects(db.query('SELECT * FROM "ChecklistEmail"'));
  } finally { await db.close(); }
});
