import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { claimSources, completeSource, dashboardSql } from "../lib/cms/monitor/sql.ts";
import { approved, publicAddress, inspectSource, fingerprint } from "../lib/cms/monitor/probe.ts";

const sql = (name: string) => readFile(new URL("../supabase/" + name + ".sql", import.meta.url), "utf8");
const url = "https://www.inps.it/documento";
const text =
  "Le istruzioni per la richiesta del servizio sono state verificate allo sportello con la famiglia.";
const html = (extra: string, body = text) =>
  Buffer.from("<nav>" + extra + "</nav><main>" + body + "<script>" + extra + "</script></main>");

test("monitor · HTML normalizzato, PDF, risposte ambigue e redirect", async () => {
  const base = fingerprint(html("a"), "text/html");
  assert.ok(base.digest);
  assert.deepEqual(fingerprint(html("b"), "text/html"), base);
  assert.notEqual(fingerprint(html("a", text + " nuovo"), "text/html").digest, base.digest);
  assert.equal(fingerprint(Buffer.from("poco"), "text/html").error, "unreadable");
  assert.equal(fingerprint(Buffer.alloc(6 * 1024 * 1024 + 1), "text/html").error, "size");
  const pdf = fingerprint(Buffer.from("%PDF-1.6\nA\n%%EOF"), "application/pdf");
  assert.equal(pdf.format, "pdf");
  assert.notEqual(pdf.digest, fingerprint(Buffer.from("%PDF-1.6\nB\n%%EOF"), "application/pdf").digest);
  assert.equal(fingerprint(Buffer.from("%PDF-1.6"), "application/pdf").error, "incomplete");
  assert.equal((await inspectSource(url, async () => ({ status: 404 }))).status, 404);
  assert.equal(
    (await inspectSource(url, async () => ({ status: 302, location: "/other" }))).error,
    "redirect",
  );
  assert.equal(
    (await inspectSource(url, async () => ({ status: 301, location: "https://example.org/a" }))).error,
    "blocked",
  );
  assert.equal(
    (await inspectSource(url + ".pdf", async () => ({ status: 200, type: "text/html", body: html("") })))
      .error,
    "format",
  );
  for (const ip of [
    "127.0.0.1",
    "169.254.169.254",
    "10.0.0.1",
    "172.23.1.1",
    "192.168.1.1",
    "::1",
    "100.64.0.1",
    "224.0.0.1",
  ])
    assert.equal(publicAddress(ip), false);
  for (const link of [
    "http://www.inps.it",
    "https://www.inps.it.evil.example",
    "https://x@www.inps.it",
    "https://www.inps.it:9443",
  ])
    assert.equal(approved(link), undefined);
});

test("monitor · importazione dei riferimenti di tutte le guide e isolamento dei moduli", async () => {
  const db = new PGlite();
  try {
    await db.exec(await sql("migrations/011_editorial"));
    const entries = JSON.parse((await sql("seeds/editorial_26")).split("$guides$")[1]);
    const links = new Set<string>();
    JSON.stringify(entries, (k, v) => {
      if (k === "href") {
        assert.ok(approved(v), v);
        links.add(v.split("#")[0]);
      }
      return v;
    });
    await db.query(
      `INSERT INTO "EditorialEntry"(module,slug,edition,summary)
    SELECT 'guide',x->>'slug',x->>'id',null FROM jsonb_array_elements($1::jsonb) x`,
      [JSON.stringify(entries)],
    );
    await db.query(
      `INSERT INTO "EditorialPublication"(module,slug,revision,content,author)
    SELECT 'guide',x->>'slug',1,x->'content','test' FROM jsonb_array_elements($1::jsonb) x`,
      [JSON.stringify(entries)],
    );
    await db.exec(`UPDATE "EditorialEntry" SET live=1,summary='{}'`);
    await db.exec(await sql("migrations/012_editorial_quality"));
    await db.exec(await sql("migrations/013_editorial_review"));
    const refs = await db.query<{ url: string }>('SELECT url FROM "EditorialSource"');
    assert.deepEqual(new Set(refs.rows.map((r) => r.url)), links);
    assert.equal((await db.query<{ matches: number }>(dashboardSql, [["guide"], 0, "", 0])).rows[0].matches, 26);
    assert.equal((await db.query<{ matches: number }>(dashboardSql, [["other"], 0, "", 0])).rows[0].matches, 0);
    const one = await db.query<{ id: string }>(claimSources, ["a"]);
    const two = await db.query<{ id: string }>(claimSources, ["b"]);
    assert.equal(new Set([...one.rows, ...two.rows].map((r) => r.id)).size, 16);
  } finally {
    await db.close();
  }
});

test("monitor · cambio persistente, ritiro, revisione indipendente, retry e lease scaduto", async () => {
  const db = new PGlite();
  try {
    await db.exec(await sql("migrations/011_editorial"));
    await db.exec(await sql("migrations/012_editorial_quality"));
    await db.exec(await sql("migrations/013_editorial_review"));
    const body = JSON.stringify([
      { label: "pagina 1", href: url + "#1" },
      { label: "pagina 2", href: url + "#2" },
    ]);
    for (const m of ["guide", "other"]) {
      await db.query(`INSERT INTO "EditorialEntry"(module,slug,edition,draft) VALUES($1,'hello','v1',$2)`, [
        m,
        body,
      ]);
      await db.query(
        `INSERT INTO "EditorialPublication"(module,slug,revision,content,author) VALUES($1,'hello',1,$2,'test'),($1,'hello',2,$2,'test')`,
        [m, body],
      );
    }
    assert.equal((await db.query(claimSources, ["start"])).rows.length, 0);
    await db.exec(
      `UPDATE "EditorialEntry" SET live=1, summary=jsonb_build_object('reviewedOn',CURRENT_DATE,'title','Articolo')`,
    );
    const grade = async (m = "guide") =>
      (await db.query<{ items: { severity: number; total: number }[] }>(dashboardSql, [[m], 0, "", 0]))
        .rows[0].items[0]?.severity;
    assert.equal(await grade(), 4);
    const first = await db.query<{ id: string }>(claimSources, ["old"]);
    assert.equal(first.rows.length, 1);
    const id = first.rows[0].id;
    const again = async () => {
      await db.exec('UPDATE "EditorialSource" SET "nextCheck"=now()');
      await db.query(claimSources, ["new"]);
    };
    const finish = async (hash: string | null, status = 200, token = "new") =>
      (
        await db.query(completeSource, [
          id,
          token,
          status,
          hash ? null : "http",
          hash,
          hash ? "html" : null,
          hash,
        ])
      ).affectedRows;
    await again();
    assert.equal(await finish("wrong", 200, "old"), 0);
    assert.equal(await finish("first"), 1);
    assert.equal(await grade(), 5);
    for (let i = 0; i < 2; i++) {
      await again();
      await finish("different");
      assert.equal(await grade(), 2);
    }
    await db.exec(`UPDATE "EditorialEntry" SET live=2 WHERE module='guide'`);
    assert.equal(await grade(), 5);
    assert.equal(await grade("other"), 2);
    assert.deepEqual(
      (await db.query('SELECT module,original FROM "EditorialReference" ORDER BY module')).rows,
      [
        { module: "guide", original: "different" },
        { module: "other", original: "first" },
      ],
    );
    for (let i = 1; i <= 3; i++) {
      await again();
      await finish(null, 503);
      assert.equal(await grade(), i === 3 ? 1 : 3);
    }
    await again();
    await finish("different");
    assert.equal(await grade(), 5);
    await again();
    await finish(null, 404);
    assert.equal(await grade(), 1);
    await again();
    await finish("different");
    assert.equal(await grade("other"), 2);
    await db.exec(`UPDATE "EditorialEntry" SET summary=jsonb_build_object('reviewedOn',CURRENT_DATE-91)`);
    assert.equal(await grade(), 3);
    await db.exec(
      'UPDATE "EditorialEntry" SET live=NULL,summary=NULL; UPDATE "EditorialSource" SET "nextCheck"=now()',
    );
    assert.equal((await db.query(claimSources, ["empty"])).rows.length, 0);
    assert.equal(await grade(), undefined);
  } finally {
    await db.close();
  }
});
