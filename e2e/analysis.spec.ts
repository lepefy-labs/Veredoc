import { expect, test } from "@playwright/test";
import { prisma } from "../lib/prisma";
import { login, register, uniqueEmail } from "./helpers";

test("@mobile esempi pubblici, poi accesso contestuale per usare il proprio file", async ({ page }) => {
  await page.goto("/guide?q=busta+paga");
  await page.getByRole("link", { name: "Analizza una busta paga" }).click();
  const comparison = page.getByRole("region", { name: "Confronto tra periodi" });
  await expect(comparison.getByText("1.548,25 €", { exact: true })).toBeVisible();
  await expect(comparison.getByRole("status")).toContainText("60,00 € in meno");
  await comparison.getByRole("combobox").selectOption({ label: "febbraio 2026" });
  await expect(comparison.getByRole("status")).toContainText("33,75 € in meno");
  await page.locator("summary").filter({ hasText: "Conguaglio a debito" }).click();
  await expect(page.getByText(/È una rettifica aggiuntiva/)).toBeVisible();
  await page.getByRole("link", { name: "Bolletta", exact: true }).click();
  await expect(comparison.getByText("86,40 €", { exact: true })).toBeVisible();
  await expect(comparison.getByRole("status")).toContainText("12,00 € in più");
  await expect(page.locator('input[type="file"]')).toHaveCount(0);
  await page.getByRole("link", { name: "Analizza la tua bolletta" }).click();
  await expect(page.getByRole("heading", { name: "Accedi per l’analisi del documento" })).toBeVisible();
});

test("@mobile il file parte solo alla conferma, il recupero del risultato non ripete l’upload", async ({ page }) => {
  const email = uniqueEmail("review");
  await register(page, email);
  await login(page, email);
  await expect(page).toHaveURL(/\/dashboard$/);
  let uploads = 0;
  let loads = 0;
  await page.route("**/api/documents/upload", async (route) => {
    uploads++;
    if (uploads === 1) return route.abort();
    await route.fulfill({ status: 202, json: { id: "esempio" } });
  });
  await page.route("**/api/documents/esempio", async (route) => {
    loads++;
    if (loads === 1) return route.fulfill({ status: 503 });
    return route.fulfill({ json: { id: "esempio", type: "BUSTA_PAGA", status: "DONE", analysis: {
      datore_lavoro: "Esempio", competenza: "Aprile", stipendio_netto: 1548.25, stipendio_lordo: 2100, contributi_inps: 193, irpef: 298.75, voci: [],
    } } });
  });
  await page.goto("/analyze");
  const input = page.locator('input[type="file"]').first();
  const review = page.getByRole("button", { name: "Rivedi prima di inviare" });
  const pdf = { name: "cedolino.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-test") };
  await input.setInputFiles(pdf);
  await input.setInputFiles({ ...pdf, buffer: Buffer.alloc(0) });
  await expect(review).toBeDisabled();
  await input.setInputFiles(pdf);
  await review.click();
  await expect(page.getByText("cedolino.pdf", { exact: true })).toBeVisible();
  expect(uploads).toBe(0);
  const submit = page.getByRole("button", { name: "Invia e analizza" });
  await submit.click();
  await expect(page.getByRole("alert").filter({ hasText: "Ricezione da verificare" })).toBeVisible();
  await expect(submit).toBeDisabled();
  await page.getByRole("checkbox", { name: /Ho verificato/ }).check();
  await submit.click();
  await page.getByRole("button", { name: "Ricarica il risultato" }).click();
  await expect(page.getByRole("heading", { name: /Netto in busta/ })).toBeVisible();
  expect(uploads).toBe(2);
  await page.route("**/api/documents/luce", (route) => route.fulfill({ json: {
    id: "luce", type: "BOLLETTA_LUCE", status: "DONE", analysis: {
      tipo: "luce", periodo: "Aprile", fornitore: "Esempio", importo_totale: 86.4,
      voci_dettaglio: [], confronto_mercato: null,
    },
  } }));
  await page.goto("/analyze?id=luce");
  await expect(page.getByRole("heading", { name: /Totale bolletta/ })).toBeVisible();
  await expect(page.getByText("Mancano dati confrontabili", { exact: false })).toBeVisible();
  await expect(page.getByText(/Risparmio stimato/)).toHaveCount(0);
});

test("PRO conserva gli oscuramenti tornando dalla conferma e invia soltanto la copia", async ({ page }) => {
  const email = uniqueEmail("review-pro");
  await register(page, email);
  await prisma.user.update({ where: { email }, data: { plan: "PRO" } });
  await login(page, email);
  await expect(page).toHaveURL(/\/dashboard$/);
  let uploads = 0;
  await page.route("**/api/documents/upload", async (route) => {
    uploads++;
    const data = route.request().postDataJSON();
    expect(data.mimeType).toBe("application/pdf");
    expect(data.fileBase64).toMatch(/^JVBER/);
    await route.fulfill({ status: 429, json: { message: "Quota esaurita" } });
  });
  await page.goto("/analyze");
  const png = await page.getByRole("heading", { name: "Scegli il documento" }).screenshot();
  await page.locator('input[type="file"]').first().setInputFiles({ name: "esempio.png", mimeType: "image/png", buffer: png });
  await page.getByRole("button", { name: "Rivedi prima di inviare" }).click();
  const canvas = page.locator("canvas");
  await expect(canvas).toBeVisible();
  await expect.poll(() => canvas.getAttribute("width")).not.toBeNull();
  await canvas.dragTo(canvas, { sourcePosition: { x: 10, y: 5 }, targetPosition: { x: 120, y: 18 } });
  await page.getByRole("button", { name: "Rivedi il documento" }).click();
  await expect(page.getByText(/aree coperte manualmente 1/)).toBeVisible();
  await page.getByRole("button", { name: "Rivedi oscuramenti" }).click();
  await page.getByRole("button", { name: "Rivedi il documento" }).click();
  await expect(page.getByText(/aree coperte manualmente 1/)).toBeVisible();
  expect(uploads).toBe(0);
  await page.getByRole("button", { name: "Invia e analizza" }).click();
  await expect(page.getByText("Quota esaurita")).toBeVisible();
  expect(uploads).toBe(1);
});

test("@mobile il report usa periodi reali, segue il profilo e non espone l’analisi precedente", async ({ page }) => {
  const email = uniqueEmail("periods");
  await register(page, email);
  const account = await prisma.user.findUniqueOrThrow({ where: { email }, include: { profiles: true } });
  const userId = account.id;
  const profileId = account.profiles[0].id;
  const other = await prisma.analysisProfile.create({ data: { userId, label: "Altro profilo" } });
  async function addBill(periodo: string, total: number, profile = profileId) {
    return prisma.document.create({ data: {
      userId, profileId: profile, status: "DONE", type: "BOLLETTA_LUCE", fileName: "luce.pdf",
      analysis: { tipo: "luce", fornitore: "Energia", periodo, importo_totale: total,
        materia_energia: { totale_eur: total }, voci_dettaglio: [],
        internal: periodo === "04/2026" ? "" : "RISERVATO-PRECEDENTE" },
    } });
  }
  const april = await addBill("04/2026", 86.4);
  const march = await addBill("03/2026", 74.4);
  const february = await addBill("02/2026", 65);
  await addBill("03/2026", 999, other.id);
  await login(page, email);
  await expect(page).toHaveURL(/\/dashboard$/);
  const endpoint = "/api/documents/" + april.id;
  const response = await page.request.get(endpoint);
  expect(response.ok()).toBe(true);
  expect(response.headers()["cache-control"]).toContain("no-store");
  const payload = await response.json();
  expect(JSON.stringify(payload)).not.toContain("RISERVATO-PRECEDENTE");
  expect(payload.comparison.changes.map((item: { id: string }) => item.id)).toEqual([march.id, february.id]);
  await page.goto("/dashboard/documenti");
  await page.getByRole("link", { name: /Scopri cosa è cambiato/ }).click();
  await expect(page).toHaveURL("/analyze?id=" + april.id);
  const panel = page.getByRole("region", { name: "Confronto tra periodi" });
  await expect(panel.getByRole("status")).toContainText("12,00 € in più");
  await panel.getByText("Confronta le singole voci").click();
  await expect(panel.getByText("Materia energia", { exact: true })).toBeVisible();
  await panel.getByRole("combobox").selectOption({ label: "febbraio 2026" });
  await expect(panel.getByRole("status")).toContainText("21,40 € in più");
  await panel.getByRole("link", { name: /Apri il documento di febbraio/ }).click();
  await expect(panel.getByRole("link", { name: /Vai al periodo più recente/ })).toHaveAttribute("href", "/analyze?id=" + april.id);
  expect((await page.request.patch("/api/documents/" + march.id + "/profile", { data: { profileId: other.id } })).ok()).toBe(true);
  expect((await (await page.request.get(endpoint)).json()).comparison.changes[0].id).toBe(february.id);
  expect((await page.request.delete("/api/documents/" + february.id)).ok()).toBe(true);
  expect((await (await page.request.get(endpoint)).json()).comparison.changes).toEqual([]);

  async function addPay(competenza: string, withheld: number) {
    return prisma.document.create({ data: {
      userId, profileId, status: "DONE", type: "BUSTA_PAGA", fileName: "cedolino.pdf",
      analysis: { datore_lavoro: "Ditta", competenza, stipendio_netto: 2000 - withheld, stipendio_lordo: 2000,
        competenze_totali: 2000, trattenute_totali: withheld, contributi_inps: 180, irpef: 220, voci: [] },
    } });
  }
  const current = await addPay("Aprile 2026", 460);
  await addPay("Marzo 2026", 400);
  await page.goto("/analyze?id=" + current.id);
  await expect(panel.getByRole("status")).toContainText("Netto 60,00 € in meno");
  await expect(panel.getByRole("status")).toContainText("Trattenute totali +60,00 €");
});
