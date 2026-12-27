import { expect, test, type Page } from "@playwright/test";
import { beforeDeadline, todayInRome } from "../lib/pratiche/checklist-schedule";
import { login, register, uniqueEmail } from "./helpers";

async function answer(page: Page, choices: number[]) {
  for (const index of choices) {
    await page.getByRole("radio").nth(index).check();
    await page.getByRole("button", { name: /^(Continua|Crea il mio piano|Aggiorna il piano)$/ }).click();
  }
  await expect(page.getByRole("heading", { name: "Il tuo piano" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

test("@mobile piano cambio casa conserva le spunte comuni e rimuove le attività superate", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/");
  await page.getByRole("link", { name: /^Cambio casa/ }).click();
  await answer(page, [0, 0, 0]);
  await page.getByLabel(/Chiedi la voltura/).check();
  await page.getByLabel(/Controlla la TARI/).check();
  await page.getByText("Modifica risposte").click();
  await answer(page, [0, 1, 1]);
  await expect(page.getByLabel(/Controlla la TARI/)).toBeChecked();
  await expect(page.getByLabel(/Chiedi il subentro/)).not.toBeChecked();
  await expect(page.getByLabel(/Chiedi la voltura/)).toHaveCount(0);
  await expect(page.getByLabel(/Documento di identità/)).toHaveCount(1);
});

test("@mobile ricerca perdita lavoro e percorso DIS-COLL", async ({ page }) => {
  await page.goto("/guide?q=ho+perso+il+lavoro");
  await page.getByRole("link", { name: /^Perdita del lavoro/ }).click();
  await answer(page, [1, 0, 0]);
  await expect(page.getByLabel(/Verifica la DIS-COLL/)).toBeVisible();
  await expect(page.getByLabel(/Verifica la NASpI/)).toHaveCount(0);
  await expect(page.getByText(/68 giorni/)).toBeVisible();
});

test("@mobile piano nascita dal login alla dashboard con promemoria", async ({ page }) => {
  const email = uniqueEmail("nascita");
  await register(page, email);
  await page.goto("/guide/percorso-nascita");
  await answer(page, [0, 0, 1, 0]);
  await page.getByLabel(/Dichiara la nascita/).check();
  await page.getByText("Accedi per salvare la lista").click();
  await login(page, email);
  await page.getByText("Usa le mie scelte").click();
  await expect(page.getByLabel(/Dichiara la nascita/)).toBeChecked();
  await page.getByText("Salva la lista nell’account").click();
  await expect(page.getByText("Lista salvata nell’account.")).toBeVisible();
  await page.goto("/dashboard");
  const card = page.locator("#checklist");
  await expect(card).toContainText("Nascita di un figlio");
  await card.getByText("Aggiungi scadenza o promemoria").click();
  await card.getByLabel("Scadenza", { exact: true }).fill(beforeDeadline(todayInRome(), -7));
  await card.getByText("7 giorni prima", { exact: true }).click();
  await card.getByLabel("Cosa vuoi ricordare?").selectOption("submit");
  await card.getByText("Salva date", { exact: true }).click();
  await expect(page.getByRole("region", { name: "Scadenze e promemoria" })).toContainText("Nascita di un figlio");
  await card.getByText("Riprendi checklist").click();
  await expect(page.getByLabel(/Dichiara la nascita/)).toBeChecked();
  await expect(page.getByLabel(/Valuta il bonus asilo nido/)).toBeVisible();
});
