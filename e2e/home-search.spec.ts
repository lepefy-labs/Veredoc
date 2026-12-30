import { test, expect } from "@playwright/test";
test("@mobile fase 39 · due ingressi e suggerimenti locali accessibili", async ({ page }) => {
  test.skip(process.env.PRATICHE_ENABLED !== "true", "Richiede guide abilitate");
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Preparo una pratica" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Controllo le spese" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Leggi la bolletta", exact: true })).toHaveAttribute(
    "href",
    "/analisi?tipo=bolletta",
  );
  const box = page.getByRole("searchbox");
  const list = page.getByRole("list", { name: "Ricerche suggerite" });
  await box.fill("bolle");
  await expect(list).toBeVisible();
  await box.press("Escape");
  await expect(list).toHaveCount(0);
  await box.fill("rispa");
  await box.press("Tab");
  await page.keyboard.press("Tab");
  await expect(list.getByRole("link", { name: "Risparmiare" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Su cosa vuoi risparmiare?")).toBeVisible();
  await page.getByRole("link", { name: "Confrontare le tariffe" }).click();
  await expect(page.getByRole("link", { name: "Confronta le offerte di luce e gas" })).toHaveAttribute(
    "href",
    "https://www.ilportaleofferte.it/portaleOfferte/",
  );
  await box.fill("non riesco a pagare la bolletta");
  await list.getByRole("link").click();
  await expect(page.getByText(/Contatta il fornitore/)).toBeVisible();
  const results = page.getByRole("region", { name: /Risultati per/ });
  await expect(results.locator('a[href*="ilportaleofferte"],a[href^="/analisi"]')).toHaveCount(0);
  await expect(results.locator('a[href*="sportelloperilconsumatore"]')).toHaveCount(1);
});
