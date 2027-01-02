import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { Pool } from "pg";
import bcrypt from "bcryptjs";
import { prisma } from "../lib/prisma";
import { login, PASSWORD, uniqueEmail } from "./helpers";
import { todayInRome, calendarDate } from "../lib/pratiche/checklist-schedule";

test("@mobile fase 47 · avvisi per ruolo, conflitto e rinnovo pubblico", async ({ page, request }) => {
  test.skip(
    process.env.CMS_OPPORTUNITY_EDITOR_IDS !== "e2e-opportunity-editor" ||
      !process.env.DATABASE_URL?.endsWith("/veredoc_e2e"),
    "Richiede il database di prova",
  );
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    for (const [name, check] of [
      ["011_editorial", `SELECT to_regclass('"EditorialEntry"') ok`],
      ["012_editorial_quality", "SELECT true ok FROM pg_trigger WHERE tgname='editorial_refresh_links'"],
      ["013_editorial_review", "SELECT true ok FROM pg_trigger WHERE tgname='editorial_original_on_read'"],
      ["016_editorial_alerts", `SELECT to_regclass('"EditorialRenewal"') ok`],
    ]) {
      if (!(await pool.query(check)).rows[0]?.ok)
        await pool.query(await readFile("supabase/migrations/" + name + ".sql", "utf8"));
    }
  } finally {
    await pool.end();
  }
  const id = "e2e-opportunity-editor",
    email = uniqueEmail("review"),
    password = await bcrypt.hash(PASSWORD, 10);
  await prisma.user.upsert({ where: { id }, create: { id, email, password }, update: { email, password } });
  expect((await request.post("/api/cms/renew")).status()).toBe(403);
  await page.goto("/login");
  await login(page, email);
  await expect(page).toHaveURL(/\/dashboard$/);
  await prisma.$executeRaw`UPDATE "EditorialEntry" SET summary=jsonb_set(summary,'{deadline}','"2020-01-01"') WHERE module='bonus' AND slug='newborn'`;
  await prisma.$executeRaw`UPDATE "EditorialSource" SET "firstDigest"=repeat('a',64),digest=repeat('a',64),excerpt='Per ricevere il bonus compilare il modulo.', "successAt"=now(),error=null WHERE id IN (SELECT source FROM "EditorialReference" WHERE module='bonus' AND slug='newborn')`;
  await prisma.$executeRaw`UPDATE "EditorialReference" SET baseline=repeat('a',64),original='Per ricevere il bonus compilare il modulo.' WHERE module='bonus' AND slug='newborn'`;
  await page.goto("/cms/avvisi");
  await expect(page.getByRole("article")).toHaveCount(7);
  const row = page.getByRole("article").filter({ hasText: "Bonus nuovi nati" });
  await expect(row).toContainText("Valutazioni sospese");
  if (todayInRome() > "2027-12-31") return;
  async function fill() {
    await row.getByText("Controlla e rinnova").click();
    await row.getByLabel("Nota di verifica").fill("Controllo manuale di prova");
    await row.getByRole("checkbox").check();
  }
  await fill();
  await prisma.$executeRaw`UPDATE "EditorialSource" SET digest=repeat('b',64),excerpt='Per ottenere il bonus occorre il nuovo modulo.' WHERE id IN (SELECT source FROM "EditorialReference" WHERE module='bonus' AND slug='newborn')`;
  await row.getByRole("button", { name: /Rinnova fino/ }).click();
  await expect(row.getByText(/Rinnovo non riuscito/)).toBeVisible();
  await page.reload();
  await fill();
  await row.getByRole("button", { name: "Confronta le fonti" }).click();
  await expect(row.getByText(/Ora · Per ottenere/)).toBeVisible();
  if (process.env.ANTHROPIC_BASE_URL === "http://127.0.0.1:55373") {
    await row.getByRole("button", { name: "Chiedi la revisione IA" }).click();
    await expect(row.getByText("Proposta IA da verificare")).toBeVisible();
  }
  await row.getByRole("button", { name: /Rinnova fino/ }).click();
  await expect(row).not.toContainText("Valutazioni sospese");
  await page.goto("/bonus?misura=newborn");
  await expect(page.getByText("Fonti controllate il " + calendarDate(todayInRome()))).toBeVisible();
});
