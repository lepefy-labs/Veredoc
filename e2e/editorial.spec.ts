import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import bcrypt from "bcryptjs";
import { prisma } from "../lib/prisma";
import { login, PASSWORD, uniqueEmail } from "./helpers";

test("@mobile CMS · bozza privata, pubblicazione, modifica e ripresa della lista", async ({
  page,
  request,
}) => {
  test.skip(
    process.env.CMS_GUIDE_EDITOR_IDS !== "e2e-editor" || !process.env.DATABASE_URL?.endsWith("/veredoc_e2e"),
    "Richiede il database isolato E2E",
  );
  test.setTimeout(120000);
  page.setDefaultTimeout(12000);
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    if (!(await pool.query(`SELECT to_regclass('"EditorialEntry"') AS t`)).rows[0].t)
      await pool.query(await readFile("supabase/migrations/011_editorial.sql", "utf8"));
    if (!(await pool.query("SELECT 1 FROM pg_trigger WHERE tgname='editorial_refresh_links'")).rowCount)
      await pool.query(await readFile("supabase/migrations/012_editorial_quality.sql", "utf8"));
    if (!(await pool.query("SELECT 1 FROM pg_trigger WHERE tgname='editorial_original_on_read'")).rowCount)
      await pool.query(await readFile("supabase/migrations/013_editorial_review.sql", "utf8"));
  } finally {
    await pool.end();
  }
  const api = "/api/cms/guide";
  const email = uniqueEmail("redazione");
  const password = await bcrypt.hash(PASSWORD, 10);
  await prisma.user.upsert({
    where: { id: "e2e-editor" },
    create: {
      id: "e2e-editor",
      email,
      password,
      profiles: { create: { label: "Io", kind: "PERSON", isDefault: true } },
    },
    update: { email, password },
  });
  expect((await request.get(api)).status()).toBe(401);
  expect((await request.post("/api/jobs/editorial-sources")).status()).toBe(401);
  await page.goto("/login");
  await login(page, email);
  await expect(page).toHaveURL(/dashboard/);
  const slug = "esempio-" + randomUUID();
  const data = JSON.parse((await readFile("supabase/seeds/editorial_26.sql", "utf8")).split("$guides$")[1]);
  const content = data.find((x: { slug: string }) => x.slug === "permesso-soggiorno-lavoro").content;
  content.title = "Laboratorio " + slug;
  const post = (body: object) =>
    page.request.post(api, { headers: { "x-veredoc-editor": "1" }, data: { slug, ...body } });
  const save = { action: "save", revision: 0, content };
  expect((await post(save)).status()).toBe(200);
  expect((await post(save)).status()).toBe(409);
  expect((await request.get("/guide/" + slug)).status()).toBe(404);
  await page.getByRole("link", { name: /Centro editoriale/ }).click();
  await expect(page).toHaveURL(/\/cms$/);
  await page.getByRole("link", { name: /Guide e checklist/ }).click();
  await page.getByRole("button", { name: new RegExp(slug) }).click();
  await page.getByRole("button", { name: "Anteprima" }).click();
  await expect(page.locator("#simulazione")).toBeVisible();
  const publish = async () => {
    await page.getByLabel("Ho verificato", { exact: false }).check();
    await page.getByRole("button", { name: "Pubblica guida" }).click();
    await expect(page.getByText("Pubblicazione completata.")).toBeVisible();
  };
  await publish();
  await page.goto("/cms");
  await page.getByRole("link", { name: /Qualità editoriale/ }).click();
  await page.getByRole("searchbox", { name: "Titolo o indirizzo" }).fill(slug);
  await page.getByRole("button", { name: "Cerca", exact: true }).click();
  const quality = page.getByRole("article").filter({ hasText: content.title });
  await expect(quality).toBeVisible();
  await quality.getByText(/Fonti e controlli/).click();
  await expect(quality.getByText("In attesa del primo controllo", { exact: false }).first()).toBeVisible();
  // Exercise the real protected worker only on a blocked origin, without contacting external services.
  if (process.env.JOBS_SECRET === "ci-jobs-secret") {
    await prisma.$executeRaw`UPDATE "EditorialSource" SET "nextCheck"=now()+interval '24 hours'`;
    await prisma.$executeRaw`INSERT INTO "EditorialSource"(id,url) VALUES(${slug},'https://example.invalid/test')`;
    await prisma.$executeRaw`INSERT INTO "EditorialReference"(module,slug,source,label)
      VALUES('guide',${slug},${slug},'Origine di prova')`;
    const tick = await request.post("/api/jobs/editorial-sources", {
      headers: { authorization: "Bearer " + process.env.JOBS_SECRET },
    });
    expect(await tick.json()).toMatchObject({ claimed: 1, errors: 1, lost: 0 });
    await page.reload();
    await quality.getByText(/Fonti e controlli/).click();
    await expect(quality.getByText(/Indirizzo da autorizzare/)).toBeVisible();
  }
  const reviewApi = api + "/review?slug=" + slug + "&revision=2";
  expect((await request.get(reviewApi)).status()).toBe(401);
  expect((await page.request.post(reviewApi)).status()).toBe(403);
  expect((await page.request.get(reviewApi.replace("revision=2", "revision=1"))).status()).toBe(409);
  const target = randomUUID().replaceAll("-", "").repeat(2);
  const quote = "Per questa pratica occorre consegnare anche la copia di prova.";
  await prisma.$executeRaw`INSERT INTO "EditorialSource"(id,url,digest,"firstDigest","successAt",excerpt)
    VALUES(${target},'https://www.inps.it/esempio', ${"a".repeat(64)},'first',now(),${quote})`;
  await prisma.$executeRaw`INSERT INTO "EditorialReference"(module,slug,source,label,baseline)
    VALUES('guide',${slug},${target},'Fonte dimostrativa','first')`;
  await prisma.$executeRaw`UPDATE "EditorialReference" SET original='In precedenza era sufficiente il modulo.' WHERE source=${target}`;
  expect((await (await page.request.get(reviewApi)).json()).changes[0].added).toEqual([quote]);
  await page.route("**/api/cms/guide/review?*", async (route) => {
    if (
      route.request().method() === "GET" ||
      (process.env.ANTHROPIC_BASE_URL === "http://127.0.0.1:55373" &&
        process.env.ANTHROPIC_API_KEY === "test-anthropic-key")
    )
      return route.continue();
    await route.fulfill({
      json: {
        summary: "Copia aggiuntiva",
        proposals: [
          {
            id: 0,
            label: "Descrizione",
            previous: content.description,
            replacement: quote,
            quote,
            reason: "Aggiorna la descrizione.",
          },
        ],
      },
    });
  });
  await quality.getByRole("link", { name: /Apri editor/ }).click();
  await expect(page.getByLabel("Titolo", { exact: true })).toHaveValue(content.title);
  await page.getByText("Fonte dimostrativa · Confronta").click();
  await expect(page.getByText(quote)).toBeVisible();
  if ((await page.getByText("Revisione IA disattivata.").count()) === 0) {
    await page.getByRole("button", { name: "Proponi correzioni con IA" }).click();
    await page.getByRole("button", { name: "Approva in bozza" }).click();
    await expect(page.getByText("Modifiche da salvare")).toBeVisible();
    expect((await (await page.request.get(api + "?slug=" + slug)).json()).published.description).toEqual(
      content.description,
    );
    page.once("dialog", (dialog) => dialog.accept());
    await page.reload();
  }
  if (process.env.PRATICHE_ENABLED !== "true") {
    expect((await request.get("/guide/" + slug)).status()).toBe(404);
    const record = await page.request.get(api + "?slug=" + slug);
    expect((await record.json()).live).toBe(2);
    return;
  }
  expect(await (await request.get("/sitemap.xml")).text()).toContain("/guide/" + slug);
  await page.goto("/guide?q=" + encodeURIComponent(content.title));
  await page
    .locator('a[href="/guide/' + slug + '"]')
    .first()
    .click();
  await page.getByRole("radio", { name: "In proprio" }).check();
  const box = page.getByRole("checkbox", { name: "Passaporto e codice fiscale", exact: true });
  await box.check();
  await page.getByRole("button", { name: "Salva la lista nell’account" }).click();
  await expect(page.getByText("Lista salvata nell’account.")).toBeVisible();
  await page.goto("/cms/guide");
  await page.getByRole("button", { name: new RegExp(slug) }).click();
  await page.getByLabel("Titolo", { exact: true }).fill("Aggiornamento " + slug);
  await page.getByText("Checklist dei documenti", { exact: false }).first().click();
  await expect(page.getByLabel("Voce 1", { exact: true }).first()).toBeDisabled();
  await page
    .getByRole("textbox", { name: "Istruzioni", exact: true })
    .first()
    .fill("Documento modificato dal pannello.");
  await page.locator("summary").filter({ hasText: "Percorso e simulazioni" }).click();
  await page.locator("summary").filter({ hasText: "In proprio" }).click();
  await page.getByRole("textbox", { name: "Nome della simulazione" }).first().fill("Nuovo esempio di lavoro");
  await page.getByRole("button", { name: "Salva bozza" }).click();
  await expect(page.getByText("Bozza salvata.")).toBeVisible();
  await publish();
  await page.goto("/guide/" + slug);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Aggiornamento");
  await expect(page.locator("#simulazione")).toContainText("Nuovo esempio di lavoro");
  await expect(page.locator("#documenti")).toContainText("Documento modificato dal pannello.");
  await expect(box).toBeChecked();
  await expect(page.getByRole("radio", { name: "In proprio" })).toBeChecked();
  expect((await post({ action: "restore", revision: 4, from: 2 })).status()).toBe(200);
  const recordFor = async (name: string) => (await page.request.get(api + "?slug=" + name)).json();
  const restored = await recordFor(slug);
  expect(
    (
      await post({
        action: "publish",
        revision: 5,
        verified: true,
        manual: true,
        token: restored.report.token,
      })
    ).status(),
  ).toBe(200);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Laboratorio");
  await expect(box).toBeChecked();
  expect((await post({ action: "retire", revision: 6 })).status()).toBe(200);
  expect((await request.get("/guide/" + slug)).status()).toBe(404);
  expect((await request.get(api + "?drafts=1")).status()).toBe(401);
  const items = [];
  for (const name of [slug + "-a", slug + "-b"]) {
    expect((await post({ ...save, slug: name })).status()).toBe(200);
    const { report } = await recordFor(name);
    expect(
      (
        await post({
          action: "publish",
          slug: name,
          revision: 1,
          verified: true,
          manual: true,
          token: report.token,
        })
      ).status(),
    ).toBe(200);
    expect(
      (
        await post({ ...save, slug: name, revision: 2, content: { ...content, title: "Revisione " + name } })
      ).status(),
    ).toBe(200);
    const draft = await recordFor(name);
    items.push({ slug: name, revision: 3, manual: true, token: draft.report.token });
  }
  expect(
    (await post({ action: "inspect", slug: items[0].slug, revision: 3, source: "f".repeat(64) })).status(),
  ).toBe(400);
  const date = new Date().toISOString().slice(0, 10);
  const batch = (entries: object[]) =>
    page.request.post(api, {
      headers: { "x-veredoc-editor": "1" },
      data: { action: "publishMany", items: entries, date, verified: true },
    });
  expect((await batch([items[0], items[0]])).status()).toBe(400);
  expect((await batch([items[0], { ...items[1], manual: false }])).status()).toBe(400);
  expect((await batch([items[0], { ...items[1], revision: 2 }])).status()).toBe(409);
  expect((await batch([items[0], { ...items[1], token: "0".repeat(64) }])).status()).toBe(409);
  for (const item of items) expect(await recordFor(item.slug)).toMatchObject({ revision: 3, live: 2 });
  await page.goto("/cms/guide/revisioni");
  await page
    .getByText(/Confronta le versioni/)
    .first()
    .click();
  await expect(page.locator("ins").first()).toBeVisible();
  await page
    .getByText(/Fonti della bozza/)
    .first()
    .click();
  await expect(page.getByText(/In attesa del primo controllo/).first()).toBeVisible();
  const manual = page.getByLabel(/Ho verificato manualmente/);
  await manual.nth(0).check();
  await manual.nth(1).check();
  await page.getByRole("button", { name: "Seleziona idonee" }).click();
  await page.getByRole("button", { name: "Bloccate (0)" }).click();
  await expect(page.getByRole("button", { name: "Riepilogo (0)" })).toBeDisabled();
  await page.getByRole("button", { name: "Mostra tutte", exact: true }).click();
  await page.getByText(/Fonti condivise con avvisi/).click();
  await page
    .getByRole("button", { name: /Mostra guide ·/ })
    .first()
    .click();
  await expect(page.getByRole("article")).toHaveCount(2);
  await page.getByRole("button", { name: "Verifica manuale (2)" }).click();
  await expect(manual.first()).toBeChecked();
  await page.getByRole("button", { name: "Seleziona idonee" }).click();
  await page.getByRole("button", { name: "Riepilogo (2)" }).click();
  const confirm = page.getByRole("button", { name: "Approva e pubblica (2)" });
  await expect(confirm).toBeDisabled();
  await page.getByLabel(/Ho verificato le modifiche/).check();
  await confirm.click();
  await expect(page.getByText(/Pubblicazione completata · 2/)).toBeVisible();
  for (const item of items) {
    expect(await recordFor(item.slug)).toMatchObject({
      revision: 4,
      live: 4,
      draft: null,
      published: { reviewedOn: date, title: "Revisione " + item.slug },
    });
    expect((await post({ action: "retire", slug: item.slug, revision: 4 })).status()).toBe(200);
  }
});
