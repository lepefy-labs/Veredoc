import { test, expect } from "@playwright/test";
import { prisma } from "../lib/prisma";
import { login, register, uniqueEmail } from "./helpers";
import { todayInRome } from "../lib/pratiche/checklist-schedule";
import { reviewBy } from "../lib/opportunities/benefits";

test("@mobile fase 46 · bonus senza account e ISEE di anni diversi", async ({ page }) => {
  await page.goto("/bonus");
  const electricity = page.getByRole("article", { name: "Bonus sociale elettrico" });
  await expect(electricity.getByRole("link", { name: /Requisiti ARERA/ })).toHaveAttribute(
    "href",
    /^https:\/\/www\.arera\.it\//,
  );
  if (todayInRome() > reviewBy) {
    await expect(electricity).toContainText("Da aggiornare");
    await expect(electricity.getByRole("combobox")).toHaveCount(0);
    return;
  }
  await page.getByRole("button", { name: "Luce", exact: true }).click();
  await page.getByRole("button", { name: "TARI", exact: true }).click();
  await expect(page.getByRole("article")).toHaveCount(2);
  await electricity.getByLabel("ISEE 2027").selectOption("middle");
  await electricity.getByLabel("Figli a carico").selectOption("yes");
  await expect(electricity).toContainText("Primo controllo positivo");
  const waste = page.getByRole("article", { name: "Bonus sociale rifiuti" });
  await expect(waste.getByLabel("ISEE 2026")).toHaveValue("");
  await waste.getByLabel("ISEE 2026").selectOption("high");
  await expect(waste).toContainText("supera la soglia");
  await expect(electricity).toContainText("Primo controllo positivo");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole("button", { name: "Azzera e mostra tutte" }).click();
  await expect(page.getByRole("article")).toHaveCount(7);
  await expect(electricity.getByLabel("ISEE 2027")).toHaveValue("");
});
test("@mobile fase 46 · dal check-up ai bonus, salvataggio senza fascia economica e profili indipendenti", async ({
  page,
}) => {
  const email = uniqueEmail("bonus");
  await register(page, email);
  const owner = await prisma.user.findUniqueOrThrow({ where: { email }, include: { profiles: true } });
  const id = owner.profiles[0].id;
  const second = await prisma.analysisProfile.create({ data: { userId: owner.id, label: "Sara" } });
  await prisma.profileCheckup.create({
    data: {
      profileId: id,
      answers: ["light", "caf"],
      results: { caf: { value: "pending", day: todayInRome() } },
      revision: "v1",
    },
  });
  await page.goto("/bonus?misura=heating");
  await page.getByRole("link", { name: /Accedi per seguire/ }).click();
  await login(page, email);
  await expect(page).toHaveURL("/bonus?misura=heating");
  await expect(page.getByRole("article", { name: "Bonus sociale gas" })).toBeVisible();
  await page.goto("/dashboard");
  await page.getByRole("link", { name: /Bonus e agevolazioni/ }).click();
  await expect(page.getByRole("article")).toHaveCount(1);
  const bill = page.getByRole("article", { name: "Bonus sociale elettrico" });
  await expect(bill).toBeVisible();
  if (todayInRome() > reviewBy) return;
  await bill.getByLabel("ISEE 2027").selectOption("low");
  await bill.getByText("Aggiungi al check-up").click();
  await expect(bill.getByText("Nel check-up", { exact: true })).toBeVisible();
  const saved = await prisma.profileCheckup.findUniqueOrThrow({ where: { profileId: id } });
  expect(saved.answers).toEqual(["caf", "electricity", "light"]);
  expect(saved.results).toEqual({ caf: { value: "pending", day: todayInRome() } });
  await page.getByRole("combobox", { name: "Profilo", exact: true }).selectOption(second.id);
  await expect(page).toHaveURL("/bonus?profilo=" + second.id);
  await expect(bill.getByLabel("ISEE 2027")).toHaveValue("");
  await expect(bill.getByText("Aggiungi al check-up")).toBeVisible();
  await page.goto("/dashboard/opportunita?profilo=" + id);
  const item = page.getByRole("article").filter({ hasText: "Bonus sociale elettrico" });
  await item.getByText("Registra esito o nascondi").click();
  await item.getByLabel("Come è andata?").selectOption("granted");
  await item.getByText("Salva esito").click();
  await expect(item).toHaveCount(0);
  await page.goto("/bonus?profilo=" + id);
  await expect(bill).toContainText("Agevolazione riconosciuta");
  expect(await prisma.profileCheckup.count({ where: { profileId: second.id } })).toBe(0);
});
