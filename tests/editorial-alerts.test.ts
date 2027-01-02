import { sendDigest } from "../lib/cms/alert-email.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { alerts, inventorySQL, reserveSQL, type Entry } from "../lib/cms/alerts.ts";
import { ids, sources, blank, assess } from "../lib/opportunities/benefits.ts";
import { randomUUID } from "node:crypto";
test("Avvisi · migrazione, finestre, deduplica e nuova lettura", async () => {
  const db = new PGlite();
  try {
    for (const name of ["011_editorial", "012_editorial_quality", "013_editorial_review", "016_editorial_alerts"])
      await db.exec(await readFile("supabase/migrations/" + name + ".sql", "utf8"));
    await db.exec(`
      INSERT INTO "EditorialEntry"(module,slug,edition) VALUES('guide','esempio','v1');
      INSERT INTO "EditorialPublication"(module,slug,revision,content,author)
        VALUES('guide','esempio',1,'{"href":"https://www.inps.it/test"}','test');
      UPDATE "EditorialEntry" SET live=1,summary='{"title":"Esempio","reviewedOn":"2027-01-01"}'
        WHERE module='guide';`);
    const guides = (await db.query<Entry>(inventorySQL, [["guide"]])).rows;
    assert.equal(guides.length, 1);
    assert.equal(guides[0].deadline, "2027-04-01");
    assert.equal(alerts(guides[0], "2027-04-02").label, "Revisione scaduta");
    const list = async () => (await db.query<Entry>(inventorySQL, [["bonus"]])).rows;
    const rows = await list();
    assert.equal(rows.length, 7);
    for (const id of ids) {
      const row = rows.find((r) => r.slug === id)!;
      assert.deepEqual(
        row.links.map((l) => l.url).sort(),
        sources(id)
          .map((l) => l.url)
          .sort(),
      );
      assert.equal(alerts(row, "2027-01-01").ready, false);
      assert.deepEqual(
        ["02-28", "03-01", "03-24", "03-30", "03-31", "04-01"].map((day) => alerts(row, "2027-" + day).stage),
        ["", "month", "week", "last", "last", "expired"],
      );
    }
    await db.exec(
      `UPDATE "EditorialSource" SET digest='a',"firstDigest"='a',"successAt"=now(),excerpt='a';UPDATE "EditorialSource" SET digest='b',excerpt='b'`,
    );
    const result = alerts((await list())[0], "2027-03-30");
    assert.ok(result.ready && result.changed);
    assert.equal(result.events.length, 2);
    const reserve = async (id: string) =>
      (await db.query(reserveSQL, [id, result.events, randomUUID()])).rows.length;
    assert.equal(await reserve("a"), 2);
    assert.equal(await reserve("a"), 0);
    assert.equal(await reserve("b"), 2);
    await db.exec(
      `UPDATE "EditorialDispatch" SET state='retry',updated=now()-interval '31 minutes' WHERE recipient='a'`,
    );
    assert.equal(await reserve("a"), 2);
    await db.exec(`UPDATE "EditorialDispatch" SET state='unknown',updated=now()-interval '1 hour'`);
    assert.equal(await reserve("b"), 0);
  } finally {
    await db.close();
  }
});
test("Il rinnovo vale solo per la misura approvata", () => {
  const dates = { water: { reviewedOn: "2027-03-30", deadline: "2027-06-28" } };
  assert.equal(assess("water", blank, "2027-04-01", dates).kind, "review");
  assert.equal(assess("heating", blank, "2027-04-01", dates).kind, "stale");
});

test("Brevo simulato · un riepilogo, escape HTML, rifiuto e timeout", async () => {
  const batch = randomUUID();
  const send = (fetchImpl: typeof fetch) =>
    sendDigest("redazione@example.invalid", batch, ["Scade domani · <b>", "Fonte modificata"], {
      apiKey: "mock",
      fetchImpl,
    });
  assert.equal(
    await send(async (_, opts) => {
      const msg = JSON.parse(String(opts?.body));
      assert.equal(msg.headers.idempotencyKey, batch);
      assert.match(msg.htmlContent, /&lt;b&gt;/);
      assert.match(msg.textContent, /cms\/avvisi/);
      assert.equal(msg.to.length, 1);
      return Response.json({ messageId: "fake" });
    }),
    "sent",
  );
  assert.equal(await send(async () => new Response(null, { status: 429 })), "retry");
  assert.equal(await send(async () => new Response(null, { status: 400 })), "failed");
  assert.equal(
    await send(async () => {
      throw Error();
    }),
    "unknown",
  );
});
