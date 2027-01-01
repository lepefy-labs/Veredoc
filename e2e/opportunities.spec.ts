import { expect, test } from "@playwright/test";
import { prisma } from "../lib/prisma";
import { login, register, uniqueEmail, PASSWORD } from "./helpers";
import bcrypt from "bcryptjs";
import { todayInRome } from "../lib/pratiche/checklist-schedule";

test("@mobile fase 45 · check-up separati, esiti, conflitti e cancellazione", async ({ page }) => {
  const email = uniqueEmail("checkup");
  await register(page, email);
  const owner = await prisma.user.findUniqueOrThrow({ where: { email }, include: { profiles: true } });
  const id = owner.profiles[0].id;
  const child = await prisma.analysisProfile.create({
    data: { userId: owner.id, label: "Giulia", kind: "PERSON" },
  });
  await login(page, email);
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.getByRole("link", { name: /Check-up personale e familiare/ }).click();
  const group = page.getByRole("region", { name: "Opportunità di Giulia" });
  await group.getByText("Inizia il check-up").click();
  await group.getByLabel("Voglio controllare la luce").check();
  await group.getByLabel("Devo preparare l’ISEE al CAF").check();
  await group.getByText("Salva e mostra le opportunità").click();
  const light = group.getByRole("article").filter({ hasText: "Controlla la bolletta della luce" });
  await expect(light.getByRole("link")).toHaveAttribute("href", "/analyze?profile=" + child.id);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.goto("/dashboard/opportunita?profilo=" + child.id);
  await expect(light).toBeVisible();
  const request = (data: object) =>
    page.request.post("/api/opportunities", { headers: { "x-checklist-account": owner.id }, data });
  const row = await prisma.profileCheckup.findUniqueOrThrow({ where: { profileId: child.id } });
  expect((await request({ action: "reset", profileId: "missing", revision: row.revision })).status()).toBe(404);
  expect((await request({ action: "policy", revision: null })).status()).toBe(403);
  expect(
    (
      await request({
        action: "outcome",
        profileId: child.id,
        topic: "light",
        value: "ready",
        revision: row.revision,
      })
    ).status(),
  ).toBe(400);
  await light.getByText("Registra esito o nascondi").click();
  await light.getByLabel("Come è andata?").selectOption("changed");
  await light.getByText("Salva esito").click();
  await expect(group.getByRole("heading", { name: "Verifica il cambio di offerta" })).toBeVisible();
  expect((await request({ action: "reset", profileId: child.id, revision: row.revision })).status()).toBe(409);
  await page.reload();
  await group.getByText("I miei esiti (1)").click();
  await expect(group.getByText(/Ho cambiato offerta ·/)).toBeVisible();
  await group.getByText("Rimuovi esito").click();
  await expect(light).toBeVisible();
  await page.goto("/dashboard?profilo=" + id);
  await expect(page.getByRole("region", { name: "Per te oggi" })).not.toContainText("Giulia");
  await page.goto("/dashboard/opportunita?profilo=" + child.id);
  await group.getByText("Modifica check-up").click();
  page.once("dialog", (d) => d.accept());
  await group.getByText("Cancella check-up ed esiti").click();
  await expect(group.getByText("Cancella check-up ed esiti")).toHaveCount(0);
  await expect(group.getByText("Salva e mostra le opportunità")).toBeDisabled();
  expect(await prisma.profileCheckup.count({ where: { profileId: child.id } })).toBe(0);
});

test("@mobile fase 45 · controllo editoriale e soglia dei conteggi", async ({ page }) => {
  test.skip(
    process.env.CMS_OPPORTUNITY_EDITOR_IDS !== "e2e-opportunity-editor" ||
      !process.env.DATABASE_URL?.endsWith("/veredoc_e2e"),
    "Richiede il database di prova",
  );
  const email = uniqueEmail("editor-opps");
  const password = await bcrypt.hash(PASSWORD, 10);
  const id = "e2e-opportunity-editor";
  await prisma.user.upsert({ where: { id }, create: { id, email, password }, update: { email, password } });
  await page.goto("/login");
  await login(page, email);
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto("/cms/opportunita");
  await expect(page.getByText("Dati aggregati ancora insufficienti.")).toBeVisible();
  const accounts: string[] = [];
  try {
    for (let i = 0; i < 5; i++) {
      const user = await prisma.user.create({
        data: {
          email: uniqueEmail("aggregate"),
          password,
          profiles: {
            create: {
              label: "Io",
              isDefault: true,
              checkup: {
                create: {
                  answers: ["caf"],
                  revision: "v1",
                  results: { caf: { value: "ready", day: todayInRome() } },
                },
              },
            },
          },
        },
      });
      accounts.push(user.id);
      if (i === 3) {
        await page.reload();
        await expect(page.getByText("Dati aggregati ancora insufficienti.")).toBeVisible();
      }
    }
    await page.reload();
    await expect(page.locator("dl").filter({ hasText: "Il CAF ha potuto procedere" }).locator("dd")).toHaveText(
      "5",
    );
  } finally {
    await prisma.user.deleteMany({ where: { id: { in: accounts } } });
  }
  const setting = page.getByRole("combobox", { name: "Controlla la busta paga" });
  const initial = await setting.inputValue();
  const changed = initial === "0" ? "2" : "0";
  await setting.selectOption(changed);
  const button = page.getByText("Salva priorità");
  await button.click();
  await expect(button).toBeDisabled();
  await expect
    .poll(async () => (await prisma.opportunityPolicy.findUnique({ where: { id: "current" } }))?.rules)
    .toMatchObject({ pay: Number(changed) });
  await page.reload();
  await expect(setting).toHaveValue(changed);
  await setting.selectOption(initial);
  await button.click();
  await expect
    .poll(async () => (await prisma.opportunityPolicy.findUnique({ where: { id: "current" } }))?.rules)
    .toMatchObject({ pay: Number(initial) });
});
