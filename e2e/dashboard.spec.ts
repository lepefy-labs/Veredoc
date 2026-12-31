import { expect, test } from "@playwright/test";
import { Pool } from "pg";
import { prisma } from "../lib/prisma";
import { login, register, uniqueEmail } from "./helpers";

// Documenti inseriti direttamente nel DB di test: niente Storage né AI.
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
test.afterAll(async () => {
  await pool.end();
});

const SENSITIVE_MARKER = "POD-IT001E99999999-SEGRETO";

async function seedBills(email: string, count: number) {
  const { rows } = await pool.query<{ userId: string; profileId: string }>(
    `SELECT u.id AS "userId", p.id AS "profileId" FROM "User" u
     JOIN "AnalysisProfile" p ON p."userId" = u.id AND p."isDefault"
     WHERE lower(u.email) = lower($1)`,
    [email]
  );
  const { userId, profileId } = rows[0];
  for (let index = 0; index < count; index++) {
    const analysis = {
      tipo: "luce",
      tipo_rilevato: "luce",
      fornitore: `Fornitore ${index + 1}`,
      importo_totale: 50 + index,
      pod: SENSITIVE_MARKER,
      consumo_kwh: 200 + index,
    };
    await pool.query(
      `INSERT INTO "Document" (id, "userId", "profileId", type, "fileName", status, analysis, "createdAt", "updatedAt")
       VALUES ($1, $2, $3, 'BOLLETTA_LUCE', $4, 'DONE', $5::jsonb, now() - ($6 || ' days')::interval, now())`,
      [`e2e-${userId}-${index}`, userId, profileId, `bolletta-${index + 1}.pdf`, JSON.stringify(analysis), String(30 * index)]
    );
  }
  return { userId, profileId };
}

test("archivio: riepiloghi paginati, nessun dato completo dell'analisi nella pagina", async ({ page, browser }) => {
  const email = uniqueEmail("dashboard");
  await register(page, email);
  const { userId, profileId } = await seedBills(email, 12);
  await login(page, email);
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.getByRole("navigation", { name: "Principale" }).getByRole("link", { name: "Documenti" }).click();
  await expect(page).toHaveURL(/\/dashboard\/documenti$/);

  await expect(page.getByText("12 documenti").first()).toBeVisible();
  // Il più recente (indice 0) è il primo; importo e fornitore dal riepilogo.
  await expect(page.getByText("Fornitore 1", { exact: true })).toBeVisible();
  await expect(page.getByText("50,00 €").first()).toBeVisible();
  await expect(page.getByText("bolletta-11.pdf")).toHaveCount(0);

  expect(await page.content()).not.toContain("bolletta-11.pdf");
  const loadPage = page.waitForResponse((response) =>
    response.url().includes(`/api/profiles/${profileId}/documents?`)
  );
  await page.getByRole("button", { name: "Mostra altri 2 di 2" }).click();
  const response = await loadPage;
  expect(response.ok()).toBe(true);
  const pagination = await response.json();
  expect(pagination.documents.map((document: { fileName: string }) => document.fileName))
    .toEqual(["bolletta-11.pdf", "bolletta-12.pdf"]);
  expect(JSON.stringify(pagination)).not.toContain(SENSITIVE_MARKER);
  await expect(page.getByText("bolletta-12.pdf")).toBeVisible();

  // L'HTML e il payload RSC non contengono campi dell'analisi non mostrati.
  expect(await page.content()).not.toContain(SENSITIVE_MARKER);

  const stranger = await browser.newContext();
  try {
    const url = `/api/profiles/${profileId}/documents?cursor=e2e-${userId}-9`;
    expect((await stranger.request.get(new URL(url, page.url()).toString())).status()).toBe(401);
    const other = await stranger.newPage();
    const otherEmail = uniqueEmail("dashboard-stranger");
    await register(other, otherEmail);
    await login(other, otherEmail);
    await expect(other).toHaveURL(/\/dashboard$/);
    const foreign = await other.request.get(url);
    await expect(foreign).toBeOK();
    expect(await foreign.json()).toEqual({ documents: [], nextCursor: null });
    expect(await (await other.request.get(url + "&filtro=incompleti")).json()).toEqual({ documents: [], nextCursor: null });
    await expect(other.getByRole("region", { name: "Analisi da controllare" })).toHaveCount(0);
  } finally {
    await stranger.close();
  }
});

test("@mobile dashboard e archivio trovano un netto discordante oltre la prima pagina e si aggiornano dopo la correzione", async ({ page }) => {
  const email = uniqueEmail("review-archive");
  await register(page, email);
  const { userId, profileId } = await seedBills(email, 12);
  const second = await prisma.analysisProfile.create({ data: { userId, label: "Casa" } });
  const pay = { competenza: "03/2026", datore_lavoro: "Ditta", stipendio_netto: 1730, stipendio_lordo: 2000,
    competenze_totali: 2000, trattenute_totali: 500, contributi_inps: 180, irpef: 320, voci: [], internal: SENSITIVE_MARKER };
  const payroll = await prisma.document.create({ data: {
    userId, profileId, fileName: "cedolino.pdf", type: "BUSTA_PAGA", status: "DONE",
    analysis: pay, rawExtracted: pay, createdAt: new Date("2020-01-03T00:00:00Z"),
  } });
  const gas = { tipo: "gas", periodo: "03/2026", fornitore: "Gas", importo_totale: 0,
    scadenza: "2026-04-04", campi_ambigui: ["scadenza"], voci_dettaglio: [] };
  await prisma.document.createMany({ data: [
    { userId, profileId: second.id, fileName: "gas.pdf", type: "BOLLETTA_GAS", status: "DONE", analysis: gas },
    { userId, profileId, fileName: "errore.pdf", type: "BOLLETTA_GAS", status: "ERROR", analysis: gas },
    { userId, profileId, fileName: "eliminato.pdf", type: "BOLLETTA_GAS", status: "DELETED", deletedAt: new Date(), analysis: gas },
  ] });
  await login(page, email);
  await expect(page).toHaveURL(/\/dashboard$/);
  const queue = page.getByRole("region", { name: "Analisi da controllare" });
  await expect(queue.getByRole("listitem").first()).toContainText("Il netto non coincide");
  await expect(queue).toContainText("Da verificare (2)");
  await expect(queue).toContainText("Dati incompleti (12)");
  await expect(queue).toContainText("Casa");
  expect(await page.content()).not.toContain(SENSITIVE_MARKER);
  await queue.getByRole("link", { name: /Dati incompleti/ }).click();
  const filters = page.getByRole("navigation", { name: "Filtra documenti" });
  const profiles = page.getByRole("navigation", { name: "Filtra per profilo" });
  await page.getByRole("button", { name: "Mostra altri 2 di 2" }).click();
  await expect(page.getByText("bolletta-12.pdf")).toBeVisible();
  await expect(page.getByText("cedolino.pdf")).toHaveCount(0);
  await profiles.getByRole("link", { name: "Casa" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Nessuna analisi con dati incompleti" })).toBeVisible();
  await filters.getByRole("link", { name: /Da verificare/ }).click();
  await expect(page.getByText("gas.pdf")).toBeVisible();
  await expect(page.getByText("0,00 €", { exact: true })).toBeVisible();
  await expect(page.getByText("cedolino.pdf")).toHaveCount(0);
  await profiles.getByRole("link", { name: "Tutti i profili" }).click();
  const link = page.getByRole("link", { name: /cedolino.pdf/ });
  await expect(link).toContainText("Il netto non coincide");
  await expect(link).not.toContainText("1.730,00");
  await expect(page.getByText("errore.pdf")).toHaveCount(0);
  await expect(page.getByText("eliminato.pdf")).toHaveCount(0);
  expect(await page.content()).not.toContain(SENSITIVE_MARKER);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await link.click();
  await expect(page).toHaveURL("/analyze?id=" + payroll.id);
  await page.getByRole("button", { name: "Controlla Netto in busta (€)" }).click();
  await page.getByRole("textbox", { name: "Netto in busta (€)" }).fill("1500");
  await page.getByRole("button", { name: "Salva e aggiorna il report" }).click();
  await expect(page.getByText("Modificato da te", { exact: true })).toBeVisible();
  await page.goBack();
  await expect(filters.getByRole("link", { name: /1 Da verificare/ })).toBeVisible();
  await expect(link).toHaveCount(0);
  await page.goto("/dashboard");
  await expect(queue).toContainText("Da verificare (1)");
  await expect(queue).not.toContainText("Il netto non coincide");
});

test("@mobile scadenzario, verifica, aggiunta, completamento e rimozione", async ({ page }) => {
  const email = uniqueEmail("agenda");
  await register(page, email);
  const { userId } = await seedBills(email, 2);
  const id = "e2e-" + userId + "-0";
  await pool.query(`UPDATE "Document" SET analysis = analysis || jsonb_build_object(
    'scadenza', '2030-05-15', 'scadenza_verificata', id <> $1) WHERE "userId"=$2`, [id, userId]);
  await login(page, email);
  await expect(page).toHaveURL(/\/dashboard$/);
  const agenda = page.locator("#scadenzario");
  const card = page.locator("#documento-" + id);
  const { rows } = await pool.query('SELECT xmin::text AS revision FROM "Document" WHERE id=$1', [id]);
  const patch = (confirmed: boolean, owner = userId) => page.request.patch("/api/agenda", {
    headers: { "x-checklist-account": owner },
    data: { id, revision: rows[0].revision, confirmed, schedule: { due: "2030-05-15", remind: null, kind: null } },
  });
  expect((await patch(true, "wrong-account")).status()).toBe(403);
  expect((await patch(false)).status()).toBe(400);
  await card.getByText("Verifica e aggiungi").click();
  const save = card.getByText("Salva date");
  await expect(save).toBeDisabled();
  await card.getByLabel("Ho controllato la scadenza sul documento").check();
  await card.getByText("15 giorni prima").click();
  await expect(card.getByLabel("Data del promemoria")).toHaveValue("2030-04-30");
  await save.click();
  const dates = agenda.getByRole("region", { name: "Scadenze e promemoria" });
  await expect(dates.locator("time")).toHaveCount(2);
  expect((await patch(true)).status()).toBe(409);
  await agenda.getByText("Aggiungi allo scadenzario").click();
  await expect(dates.locator("time")).toHaveCount(3);
  await page.reload();
  await dates.getByRole("link", { name: /Promemoria/ }).click();
  await card.getByText("Segna come completata").click();
  await expect(dates.locator("time")).toHaveCount(1);
  await agenda.getByRole("button", { name: "Completate" }).click();
  await expect(dates.getByRole("link")).toHaveCount(2);
  await dates.getByRole("link").first().click();
  await card.getByText("Riapri date").click();
  await expect(dates.getByRole("link")).toHaveCount(0);
  await agenda.getByRole("button", { name: "Elenco" }).click();
  await dates.getByRole("link", { name: /Promemoria/ }).click();
  await card.getByText("Modifica date").click();
  await card.getByText("Svuota date").click();
  await card.getByText("Rimuovi date").click();
  await expect(dates.locator("time")).toHaveCount(1);
  await agenda.getByRole("button", { name: "Mese", exact: true }).click();
  await agenda.getByLabel("Mese successivo").click();
  await expect(agenda.locator('[aria-current="date"]')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("@mobile ricerca archivio su tutte le pagine, criteri combinati e isolamento", async ({ page }) => {
  const otherEmail = uniqueEmail("archivio-other");
  await register(page, otherEmail);
  await seedBills(otherEmail, 1);
  const email = uniqueEmail("archivio");
  await register(page, email);
  const { userId, profileId } = await seedBills(email, 12);
  await pool.query(`UPDATE "Document" SET agenda='{"due":"2020-01-01"}',
    "createdAt"='2024-03-30 23:30:00', analysis=analysis || '{"periodo":"marzo 2024"}'
    WHERE id=$1`, ["e2e-" + userId + "-11"]);
  await login(page, email);
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto("/dashboard/documenti");
  const form = page.getByRole("search", { name: "Cerca nell’archivio" });
  const result = page.getByRole("region", { name: "Risultati della ricerca" });
  const text = form.getByRole("searchbox");
  const submit = form.getByRole("button", { name: "Cerca", exact: true });
  await text.fill("FORNITORE");
  await submit.click();
  await expect(result.getByText("12 risultati")).toBeVisible();
  expect(page.url()).not.toContain("FORNITORE");
  await result.getByRole("button", { name: "Mostra altri 2 di 2" }).click();
  await expect(result.getByText("bolletta-12.pdf")).toBeVisible();
  await text.fill("luce marzo 12.pdf");
  await form.getByText(/Filtri e ordinamento/).click();
  await form.getByLabel("Tipo di documento").selectOption("BOLLETTA_LUCE");
  await form.getByLabel("Profilo da cercare").selectOption(profileId);
  await form.getByLabel("Scadenzario").selectOption("late");
  await form.getByLabel("Ordina per").selectOption("old");
  await form.getByLabel("Caricato dal").fill("2024-03-31");
  await form.getByLabel("Caricato fino al").fill("2024-03-30");
  await expect(submit).toBeDisabled();
  await form.getByLabel("Caricato fino al").fill("2024-03-31");
  await form.getByRole("button", { name: "Applica filtri" }).click();
  await expect(result.getByText("1 risultato")).toBeVisible();
  await expect(result.getByText("bolletta-12.pdf")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await form.getByText("Azzera filtri").click();
  await text.fill("%");
  await submit.click();
  await expect(result.getByText("Nessun documento trovato")).toBeVisible();
  await form.getByText("Annulla ricerca").click();
  await expect(result).toHaveCount(0);

  const search = (query: object) => page.request.post("/api/documents/search", { data: { query } });
  expect((await search({ userId })).status()).toBe(400);
  expect((await (await search({ text: SENSITIVE_MARKER })).json()).total).toBe(0);
  const first = await (await search({ review: "incompleti", sort: "old" })).json();
  expect(first.total).toBe(12);
  expect(first.documents[0].fileName).toBe("bolletta-12.pdf");
  expect(JSON.stringify(first)).not.toContain(SENSITIVE_MARKER);
  expect(first.documents[0]).not.toHaveProperty("analysis");
  const next = await page.request.post("/api/documents/search", {
    data: { query: { review: "incompleti", sort: "old" }, cursor: first.nextCursor },
  });
  expect((await next.json()).documents).toHaveLength(2);
  expect((await (await search({ text: "fornitore" })).json()).total).toBe(12);
});

test("@mobile fase 42 · priorità, verifiche e opportunità per obiettivo", async ({ page }) => {
  const email = uniqueEmail("obiettivi");
  await register(page, email);
  const { userId, profileId } = await seedBills(email, 1);
  const docId = "e2e-" + userId + "-0";
  const analysis = {
    fornitore: "Prova energia",
    tipo: "luce",
    importo_totale: 86.4,
    periodo: "04/2026",
    periodo_giorni: 30,
    consumi: { unita: "kWh", valore: 180, mensile_stimato: 180 },
    voci_dettaglio: [],
    materia_energia: { quota_fissa_mensile_eur: 8, quota_variabile_prezzo_kwh: 0.27 },
    confronto_mercato: {
      offerte: [
        {
          provider: "Prova",
          plan_name: SENSITIVE_MARKER,
          stima_completa: true,
          prezzo_kwh: 0.22,
          quota_fissa_mensile: 12,
          costo_mensile_stimato: 51.6,
          risparmio_mensile: 5,
        },
      ],
      offerte_aggiornate_al: new Date().toISOString(),
      stima_affidabile: true,
      prezzo_kwh_attuale: 0.27,
      quota_fissa_mensile_attuale: 8,
      kwh_mese_stimati: 180,
      costo_materia_mensile_attuale: 56.6,
      percentuale_sopra_media: 10,
    },
  };
  const bill = await prisma.document.create({
    data: { userId, profileId, type: "BOLLETTA_LUCE", fileName: "test.pdf", status: "DONE", analysis },
  });
  await prisma.document.update({
    where: { id: docId },
    data: { agenda: { due: "2025-01-01", remind: null, kind: null } },
  });
  await login(page, email);
  await expect(page).toHaveURL(/\/dashboard$/);
  const board = page.getByRole("region", { name: "I miei obiettivi" });
  await expect(board.getByRole("link").first()).toHaveAttribute("href", "#documento-" + docId);
  await page.setViewportSize({ width: 390, height: 844 });
  await board.getByRole("link").first().click();
  await expect(page.locator("#documento-" + docId)).toBeInViewport();
  await board.getByRole("button", { name: /Verifiche/ }).click();
  await expect(board.getByRole("link").last()).toHaveAttribute("href", "/analyze?id=" + docId);
  await board.getByRole("button", { name: "Risparmio" }).click();
  await expect(board).toContainText("5,00 €/mese");
  expect(await page.content()).not.toContain(SENSITIVE_MARKER);
  await page.evaluate(() => window.scrollTo(0, 0));
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await board.getByRole("link", { name: /Confronta le condizioni/ }).click();
  await expect(page).toHaveURL("/analyze?id=" + bill.id + "#risparmio");
  await expect(page.locator("#risparmio")).toBeInViewport();
  await prisma.document.update({
    where: { id: bill.id },
    data: { analysis: { ...analysis, campi_ambigui: ["importo_totale"] } },
  });
  await page.goto("/dashboard");
  await board.getByRole("button", { name: "Risparmio" }).click();
  await expect(board).toContainText("Prima controlla la bolletta");
  await expect(board).not.toContainText("5,00");
});
