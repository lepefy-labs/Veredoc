import { expect, test } from "@playwright/test";
import { prisma } from "../lib/prisma";
import { login, register, uniqueEmail } from "./helpers";

test("@mobile fase 43 · dal cambio di piano allo storico, rettifiche e rimborsi", async ({ page }) => {
  const email = uniqueEmail("risparmi");
  await register(page, email);
  const owner = await prisma.user.findUniqueOrThrow({ where: { email }, include: { profiles: true } });
  const userId = owner.id,
    profileId = owner.profiles[0].id;
  const dates = { due: "2030-01-01", remind: null, kind: null };
  const make = (month: string, days: number, price: number, fee = 8) =>
    prisma.document.create({
      data: {
        userId,
        profileId,
        fileName: "test.pdf",
        status: "DONE",
        type: "BOLLETTA_LUCE",
        agenda: { ...dates, outcome: "clear" },
        analysis: {
          tipo: "luce",
          fornitore: month === "03" ? "Vecchio" : "Nuovo",
          periodo: month + "/2025",
          periodo_giorni: days,
          importo_totale: 62,
          consumi: { valore: 100, unita: "kWh" },
          materia_energia: {
            quota_fissa_eur: fee,
            quota_variabile_eur: price * 100,
            quota_variabile_prezzo_kwh: price,
            totale_eur: price * 100 + fee,
          },
          voci_dettaglio: [],
        },
      },
    });
  const family = await prisma.analysisProfile.create({ data: { userId, label: "Casa comune", kind: "HOUSEHOLD" } });
  const first = await make("03", 31, 0.3),
    second = await make("04", 30, 0.2),
    third = await make("05", 31, 0.4);
  await login(page, email);
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.getByRole("button", { name: "Risparmio", exact: true }).click();
  await page.getByRole("link", { name: /I miei risparmi/ }).click();
  const current = page.getByLabel("Bolletta da verificare");
  await current.selectOption(second.id);
  await page.getByLabel("Bolletta del vecchio piano").selectOption(first.id);
  const save = page.getByRole("button", { name: "Salva verifica" });
  await expect(save).toBeDisabled();
  await page.getByRole("checkbox", { name: /Ho controllato/ }).check();
  await save.click();
  const records = page.locator("#storico");
  await expect(records).toContainText("10,00 € in meno");
  await page.reload();
  await expect(records).toContainText("10,00 € in meno");
  const filter = page.getByLabel("Filtra per profilo");
  await filter.selectOption(family.id);
  await expect(page).toHaveURL("/dashboard/risparmi?profilo=" + family.id);
  await expect(page.locator("main")).not.toContainText("10,00 € in meno");
  await expect(current).toHaveCount(0);
  await filter.selectOption(profileId);
  await expect(records).toContainText("10,00 € in meno");
  await filter.selectOption("");
  await expect(page).toHaveURL("/dashboard/risparmi");
  const doc = await prisma.document.findUniqueOrThrow({ where: { id: second.id } });
  expect(doc.agenda).toMatchObject({ ...dates, outcome: "clear", tracking: { baseline: first.id, refund: 0 } });
  const [row] = await prisma.$queryRaw<
    { revision: string }[]
  >`SELECT xmin::text AS revision FROM "Document" WHERE id=${second.id}`;
  const headers = { "x-checklist-account": userId };
  const patch = (id: string) =>
    page.request.patch("/api/savings", { headers, data: { id, mode: "remove", revision: row.revision } });
  expect((await patch("not-owned")).status()).toBe(404);
  expect(
    (
      await page.request.patch("/api/agenda", {
        headers,
        data: { id: second.id, revision: row.revision, schedule: null },
      })
    ).status(),
  ).toBe(204);
  expect((await patch(second.id)).status()).toBe(409);
  const endpoint = "/api/documents/" + second.id;
  const before = await (await page.request.get(endpoint)).json();
  expect(
    (
      await page.request.patch(endpoint, {
        data: { updatedAt: before.updatedAt, previous: "clear", outcome: null },
      })
    ).ok(),
  ).toBe(true);
  await page.reload();
  await expect(records).toContainText("10,00 € in meno");
  const fourth = await make("06", 30, 0.34);
  await page.reload();
  await current.selectOption(fourth.id);
  await page.getByLabel("Bolletta del vecchio piano").selectOption(first.id);
  await page.getByRole("checkbox", { name: /Ho controllato/ }).check();
  await save.click();
  await expect(page.getByRole("region", { name: "Andamento del saldo" })).toContainText("6,00 € in meno");
  await current.selectOption(third.id);
  await page.getByRole("button", { name: "Rimborso ricevuto" }).click();
  await page.getByLabel(/Importo già accreditato/).fill("12,50");
  await page.getByRole("checkbox", { name: /Confermo di aver/ }).check();
  await save.click();
  await expect(records).toContainText("12,50 €");
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Risparmio", exact: true }).click();
  await expect(page.getByRole("link", { name: /I miei risparmi/ })).toContainText("6,00 € in meno");
  await prisma.document.update({ where: { id: first.id }, data: { deletedAt: new Date(), status: "DELETED" } });
  await page.goto("/dashboard/risparmi");
  await expect(records).toContainText("Ripeti la verifica");
  await expect(page.getByText("Nessun confronto confermato")).toBeVisible();
  await current.selectOption(second.id);
  await page.getByText("Rimuovi dallo storico").click();
  await page.getByRole("button", { name: "Conferma rimozione" }).click();
  await expect(records.getByRole("article")).toHaveCount(2);
});
