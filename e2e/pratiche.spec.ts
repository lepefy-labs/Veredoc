import { guideUpdate } from "../lib/pratiche/guide-checks";
import { eventGuides, permitGuides, structuredGuides } from "../lib/pratiche/event-guides";
import { readFile } from "node:fs/promises";
import { Pool } from "pg";
import { expect, test } from "@playwright/test";
import { prisma } from "../lib/prisma";
import { beforeDeadline, todayInRome } from "../lib/pratiche/checklist-schedule";
import { login, PASSWORD, register, testIp, uniqueEmail } from "./helpers";

async function createPublishedFixture(versionId?: string, publicSlug?: string, publicTitle?: string, publicGuide = false) {
  if (versionId) {
    const fixture = await prisma.procedureVersion.findUnique({
      where: { id: versionId }, select: { procedure: { select: { slug: true } } },
    });
    if (fixture) return fixture.procedure.slug;
  }
  const suffix = `${Date.now()}${Math.random().toString(36).slice(2, 8)}`;
  const source = await prisma.knowledgeSource.upsert({
    where: { url: "https://www.inps.it/it/it/dettaglio-scheda.it.schede-servizio-strumento.schede-servizi.Portale-unico-ISEE.html" },
    update: {},
    create: { authority: "INPS", title: "Portale unico ISEE", url: "https://www.inps.it/it/it/dettaglio-scheda.it.schede-servizio-strumento.schede-servizi.Portale-unico-ISEE.html", sourceType: "SERVIZIO", scope: "Nazionale", status: "VERIFIED", verifiedAt: new Date() },
  });
  const revision = await prisma.knowledgeRevision.findFirst({ where: { sourceId: source.id } }) ?? await prisma.knowledgeRevision.create({ data: { sourceId: source.id, version: 1, content: "Fixture di test per il flusso Pratiche", contentHash: `test-${suffix}`, status: "VERIFIED" } });
  const procedure = await prisma.procedureDefinition.create({ data: { slug: publicSlug ?? `test-pratica-${suffix}`, title: publicTitle ?? (publicSlug === "assegno-unico" ? "Assegno unico per i figli" : publicSlug === "bonus-asilo-nido" ? "Bonus asilo nido" : "Pratica di prova"), description: "Percorso di test con un passaggio condizionale.", category: "Test", audience: "Utenti di test", scope: "Nazionale", authority: "INPS", status: "PUBLISHED" } });
  const version = await prisma.procedureVersion.create({ data: { id: versionId, procedureId: procedure.id, version: 1, status: "PUBLISHED", approvedAt: new Date(), definition: { ...(publicGuide ? { publicGuide: true } : {}), questions: [{ id: "opzione", title: "Serve un documento aggiuntivo?", type: "boolean", required: true }], steps: [{ id: "base", title: "Prepara i dati", description: "Raccogli le informazioni necessarie.", kind: "task", required: true }, { id: "extra", title: "Prepara il documento aggiuntivo", description: "Documento richiesto per questo caso.", kind: "document", required: true, when: { questionId: "opzione", equals: true } }, { id: "portale", title: "Apri il portale INPS", description: "Presenta la pratica sul sito ufficiale.", kind: "portal", required: false, url: "https://www.inps.it/" }] } } });
  await prisma.procedureCitation.create({ data: { procedureVersionId: version.id, sourceId: source.id, revisionId: revision.id, instructionIds: ["opzione", "base", "extra", "portale"] } });
  return procedure.slug;
}

test("percorso Pratiche salva, riprende e protegge la proprietà", async ({ page, browser }) => {
  const slug = await createPublishedFixture();
  const email = uniqueEmail("pratiche");
  await register(page, email);
  await login(page, email);
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto(`/pratiche/${slug}`);
  await expect(page.getByText("Documento richiesto per questo caso.")).toBeHidden();
  await page.getByRole("button", { name: "Spiegazione: In alcuni casi: Prepara il documento aggiuntivo" }).click();
  await expect(page.getByText("Documento richiesto per questo caso.")).toBeVisible();
  await page.getByRole("button", { name: "Avvia la checklist" }).click();
  await expect(page).toHaveURL(/\/pratiche\/caso\//);
  const caseId = page.url().split("/").pop()!;
  const ownProfiles = await (await page.request.get("/api/profiles")).json();
  const ownProfileId = ownProfiles.profiles[0].id as string;
  await page.getByLabel("No").check();
  await page.getByRole("button", { name: "Avanti" }).click();
  await expect(page.getByRole("heading", { name: "Prepara i dati" })).toBeVisible();
  await expect(page.getByText("Raccogli le informazioni necessarie.")).toBeHidden();
  await page.getByRole("button", { name: "Spiegazione: Prepara i dati" }).click();
  await expect(page.getByText("Raccogli le informazioni necessarie.")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Prepara i dati" })).toBeVisible();
  await page.getByRole("button", { name: "Indietro" }).click();
  await expect(page.getByLabel("No")).toBeChecked();
  await page.getByRole("button", { name: "Avanti" }).click();
  await expect(page.getByRole("heading", { name: "Prepara i dati" })).toBeVisible();
  await page.getByLabel("Ho fatto questo passaggio").click();
  await expect(page.getByLabel("Ho fatto questo passaggio")).toBeChecked();
  await page.getByRole("button", { name: "Avanti" }).click();
  await expect(page.getByRole("heading", { name: "Apri il portale INPS" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Ho inviato la richiesta" })).toBeVisible();
  expect(await prisma.caseEvent.count({ where: { caseId, type: "PREPARED" } })).toBe(1);
  const invalid = await page.request.patch(`/api/pratiche/cases/${caseId}`, { data: { kind: "answer", questionId: "opzione", value: "invalid", expectedRevision: 2 } });
  expect(invalid.status()).toBe(400);
  const stale = await page.request.patch(`/api/pratiche/cases/${caseId}`, { data: { kind: "step", stepId: "base", done: false, expectedRevision: 0 } });
  expect(stale.status()).toBe(409);
  await page.getByRole("button", { name: "Ho inviato la richiesta" }).click();
  await expect(page.getByRole("heading", { name: "Presentazione dichiarata da te" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Apri il servizio ufficiale" })).toHaveAttribute("href", "https://www.inps.it/");
  await page.getByRole("button", { name: "Segna come conclusa" }).click();
  await expect(page.getByText("Conclusa", { exact: true })).toBeVisible();
  const recap = await page.getByRole("link", { name: "Scarica riepilogo PDF" }).getAttribute("href");
  expect(recap).toBe(`/api/pratiche/cases/${caseId}/riepilogo`);
  const pdf = await page.request.get(recap!);
  await expect(pdf).toBeOK();
  expect(pdf.headers()["content-type"]).toBe("application/pdf");
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
  const stranger = await browser.newContext();
  expect((await stranger.request.get(`/api/pratiche/cases/${caseId}`)).status()).toBe(401);
  const other = await stranger.newPage();
  const otherEmail = uniqueEmail("stranger");
  await register(other, otherEmail);
  await login(other, otherEmail);
  await expect(other).toHaveURL(/\/dashboard/);
  const foreign = await other.request.get(`/api/pratiche/cases/${caseId}`);
  expect((await other.request.get(`/api/pratiche/cases/${caseId}/riepilogo`)).status()).toBe(404);
  expect(foreign.status()).toBe(404);
  expect((await other.request.post("/api/pratiche/cases", { data: { slug, profileId: ownProfileId } })).status()).toBe(403);
  expect((await other.request.get("/api/pratiche/admin")).status()).toBe(403);
  await stranger.close();
  page.once("dialog", (dialog) => void dialog.accept());
  await page.getByRole("button", { name: "Elimina la pratica" }).click();
  await expect(page).toHaveURL(/\/pratiche\/mie/);
  expect((await page.request.get(`/api/pratiche/cases/${caseId}`)).status()).toBe(404);
});

test("@mobile catalogo e navigazione Pratiche", async ({ page }) => {
  const email = uniqueEmail("pratiche-mobile");
  await register(page, email);
  await login(page, email);
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto("/pratiche");
  await expect(page.getByRole("heading", { name: "Cosa devi fare?" })).toBeVisible();
  if (test.info().project.name === "mobile") await expect(page.getByRole("navigation", { name: "Navigazione app" }).getByRole("link", { name: "Le mie attività" })).toBeVisible();
  else await expect(page.getByRole("navigation", { name: "Principale" }).getByRole("link", { name: "Le mie attività", exact: true })).toBeVisible();
});

test("@mobile riprende dalla dashboard il primo passaggio ancora da fare", async ({ page }) => {
  const slug = await createPublishedFixture();
  const email = uniqueEmail("riprendi");
  await register(page, email);
  await login(page, email);
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("link", { name: "Riprendi pratica" })).toHaveCount(0);
  await page.goto(`/pratiche/${slug}`);
  await page.getByRole("button", { name: "Avvia la checklist" }).click();
  await expect(page).toHaveURL(/\/pratiche\/caso\//);
  await page.getByLabel("No").check();
  await page.getByRole("button", { name: "Avanti" }).click();
  await expect(page.getByRole("heading", { name: "Prepara i dati" })).toBeVisible();
  const caseUrl = new URL(page.url());
  await page.goto("/dashboard");

  const shortcut = page.getByRole("article", { name: "Pratica da riprendere" });
  await expect(shortcut.getByText("Io · In corso")).toBeVisible();
  await expect(page.getByRole("region", { name: "Attività in corso" }).getByRole("link", { name: "Le mie attività" })).toHaveAttribute("href", "/pratiche/mie");
  await shortcut.getByRole("link", { name: "Riprendi pratica" }).click();
  await expect(page).toHaveURL(`${caseUrl.toString()}?from=dashboard`);
  await expect(page.getByRole("heading", { name: "Prepara i dati" })).toBeVisible();
  const saved = page.waitForResponse((response) =>
    response.request().method() === "PATCH" && response.url().includes("/api/pratiche/cases/")
  );
  await page.getByLabel("Ho fatto questo passaggio").click();
  expect((await (await saved).json()).advanced).toBe(true);
  await expect(page.getByLabel("Ho fatto questo passaggio")).toBeChecked();
});

test("@mobile mostra documenti, passaggi e servizio ANPR prima della checklist", async ({ page }) => {
  const slug = await createPublishedFixture("pv_residenza_1", "cambio-residenza");
  const otherGuides = [
    {
      slug: await createPublishedFixture("pv_certificati_1", "certificati-anagrafici"),
      name: "Vai ai certificati su ANPR",
      url: "https://www.anagrafenazionale.interno.it/area-cittadino/certificati/",
    },
    {
      slug: await createPublishedFixture("pv_isee_1", "preparazione-dsu-isee"),
      name: "Apri il Portale unico ISEE dell’INPS",
      url: "https://servizi2.inps.it/servizi/ISEEPrecompilato/",
    },
  ];
  const email = uniqueEmail("guida-residenza");
  await register(page, email);
  await login(page, email);
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto(`/pratiche/${slug}`);

  await expect(page.getByRole("heading", { name: "Cambio di residenza", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Vai al cambio di residenza su ANPR" }))
    .toHaveAttribute("href", "https://www.anagrafenazionale.interno.it/area-cittadino/cambio-di-residenza/");
  const documents = page.getByRole("region", { name: "Documenti e dati da preparare" });
  await expect(documents.getByText("Se sei in affitto o in comodato registrato", { exact: true })).toBeVisible();
  await expect(documents.getByText(/gli estremi di registrazione/)).toBeVisible();
  const steps = page.getByRole("region", { name: "Passaggi sul portale ufficiale" });
  await expect(steps.getByRole("listitem")).toHaveCount(5);
  await expect(steps.getByText(/dopo tutte le convalide/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Avvia la checklist" })).toBeVisible();
  await expect(page).toHaveURL(`/pratiche/${slug}`);

  for (const guide of otherGuides) {
    await page.goto(`/pratiche/${guide.slug}`);
    await expect(page.getByRole("link", { name: guide.name })).toHaveAttribute("href", guide.url);
    await expect(page.getByRole("heading", { name: "Documenti e dati da preparare" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Passaggi sul portale ufficiale" })).toBeVisible();
  }
});

test("@mobile grafica responsiva di home, guide e dashboard", async ({ page }) => {
  const slug = await createPublishedFixture("pv_isee_1", "preparazione-dsu-isee");
  await page.setExtraHTTPHeaders({ "x-forwarded-for": testIp() });
  async function checkWidths() {
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 840 });
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), page.url()).toBeLessThanOrEqual(width);
    }
    await page.setViewportSize({ width: 390, height: 840 });
  }
  await page.setViewportSize({ width: 320, height: 840 });
  await page.goto("/");
  const header = page.getByRole("navigation", { name: "Principale" });
  await page.evaluate(() => document.fonts.ready);
  expect(await header.evaluate(el => el.clientHeight)).toBeLessThan(80);
  await checkWidths();
  await expect(page.getByRole("link", { name: "Prepara il promemoria" })).toBeInViewport();
  await page.goto("/guide");
  await checkWidths();
  await page.goto(`/guide/${slug}`);
  await checkWidths();
  await page.getByRole("navigation", { name: "In questa guida" }).getByText("Lista dei documenti").click();
  await expect(page.locator("#documenti")).toBeInViewport();

  const email = uniqueEmail("grafica");
  await register(page, email);
  await login(page, email);
  await expect(page).toHaveURL(/\/dashboard$/);
  await checkWidths();
  await expect(page.getByRole("link", { name: "Apri l’archivio" })).toBeInViewport();
  await expect(page.getByRole("navigation", { name: "Navigazione app" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Scadenzario" }).getByText("Scadute")).toHaveCount(0);
});

test("@mobile le guide sono pubbliche e il link CAF conserva il percorso dopo il login", async ({ page }) => {
  const slug = await createPublishedFixture("pv_isee_1", "preparazione-dsu-isee");
  const email = uniqueEmail("isee-caf");
  await page.setExtraHTTPHeaders({ "x-forwarded-for": testIp() });
  await page.goto("/");
  await page.getByRole("link", { name: "Leggi le guide gratuite" }).click();
  await expect(page).toHaveURL(/\/guide$/);
  await expect(page.getByRole("heading", { name: "Guide per le pratiche" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Prepara i dati per l'ISEE" })).toHaveAttribute("href", `/guide/${slug}`);

  await page.getByRole("link", { name: "Lavori in un CAF?" }).click();
  await expect(page).toHaveURL(/\/per-i-caf$/);
  await expect(page.getByRole("link", { name: "Proponi un pilota per la tua sede" }))
    .toHaveAttribute("href", /^mailto:ciao@veredoc\.it/);
  await page.getByRole("link", { name: "Vedi la guida da condividere" }).click();
  await expect(page).toHaveURL(/\/guide\/preparazione-dsu-isee\?da=caf$/);
  await expect(page.getByRole("heading", { name: "Documenti e dati da preparare" })).toBeVisible();
  await expect(page.locator('link[rel="canonical"]'))
    .toHaveAttribute("href", "https://www.veredoc.it/guide/preparazione-dsu-isee");
  expect((await page.request.get("/api/pratiche/cases")).status()).toBe(401);

  const sitemap = await page.request.get("/sitemap.xml");
  await expect(sitemap).toBeOK();
  expect(await sitemap.text()).toContain("https://www.veredoc.it/guide/preparazione-dsu-isee");

  await page.getByRole("link", { name: "Continua con la checklist" }).click();
  await expect(page).toHaveURL(/\/login\?callbackUrl=%2Fpratiche%2Fpreparazione-dsu-isee%3Fda%3Dcaf_pilot$/);
  await page.getByRole("main").getByRole("link", { name: /registrati/i }).click();
  await expect(page).toHaveURL(/\/register\?callbackUrl=%2Fpratiche%2Fpreparazione-dsu-isee%3Fda%3Dcaf_pilot$/);
  await page.getByLabel(/email/i).fill(email);
  await page.getByLabel(/^password/i).fill(PASSWORD);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: /registr|crea/i }).click();
  await expect(page).toHaveURL(/\/login\?registered=1&callbackUrl=%2Fpratiche%2Fpreparazione-dsu-isee%3Fda%3Dcaf_pilot$/);
  await login(page, email);
  await expect(page).toHaveURL(/\/pratiche\/preparazione-dsu-isee\?da=caf_pilot$/);
  await page.getByRole("button", { name: "Avvia la checklist" }).click();
  await expect(page).toHaveURL(/\/pratiche\/caso\//);
  const caseId = new URL(page.url()).pathname.split("/").pop()!;
  const created = await prisma.caseEvent.findFirst({ where: { caseId, type: "CREATED" } });
  expect(created?.metadata).toEqual({ entryPoint: "caf_pilot" });
  await page.goto(`/pratiche/${slug}?da=caf_pilot`);
  const existing = page.getByRole("list", { name: "Pratiche già avviate" }).getByRole("link");
  await expect(existing).toHaveAttribute("href", `/pratiche/caso/${caseId}`);
  await existing.click();
  await expect(page).toHaveURL(`/pratiche/caso/${caseId}`);
});

test("una guida ritirata esce dal sito pubblico e dalla sitemap", async ({ page }) => {
  const slug = await createPublishedFixture("pv_residenza_1", "cambio-residenza");
  await prisma.procedureDefinition.update({ where: { slug }, data: { status: "DRAFT" } });
  try {
    const hidden = await page.request.get(`/guide/${slug}`);
    expect(hidden.status()).toBe(404);
    const sitemap = await page.request.get("/sitemap.xml");
    await expect(sitemap).toBeOK();
    expect(await sitemap.text()).not.toContain(`/guide/${slug}`);
  } finally {
    await prisma.procedureDefinition.update({ where: { slug }, data: { status: "PUBLISHED" } });
  }
});

test("@mobile la guida pubblica conserva le spunte e si può stampare", async ({ page }) => {
  const slug = await createPublishedFixture("pv_residenza_1", "cambio-residenza");
  await page.goto(`/guide/${slug}`);

  const checks = page.getByRole("region", { name: "Prima di iniziare" });
  await expect(checks.getByRole("link")).toHaveCount(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const documents = page.getByRole("region", { name: "Documenti e dati da preparare" });
  await expect(documents.getByRole("checkbox")).toHaveCount(1);
  const rented = documents.getByRole("radio", { name: "Affitto o comodato registrato" });
  await rented.check();
  const rental = documents.getByRole("checkbox", { name: "Se sei in affitto o in comodato registrato" });
  await expect(rental).not.toBeChecked();
  await rental.check();
  await expect(documents.getByRole("status")).toContainText("1 voce spuntata");
  await page.reload();
  await expect(rental).toBeChecked();
  await documents.getByRole("radio", { name: "Casa di proprietà" }).check();
  await expect(rental).toHaveCount(0);
  await expect(documents.getByRole("status")).toContainText("0 su 2");
  await rented.check();
  await expect(rental).toBeChecked();
  const common = documents.getByRole("checkbox", { name: "Indirizzo e persone che si trasferiscono" });
  await common.check();
  await expect(documents.getByRole("status")).toContainText("Da verificare");
  await documents.getByRole("combobox").selectOption("needed");
  await expect(documents.getByRole("checkbox")).toHaveCount(3);
  await documents.getByRole("combobox").selectOption("none");
  await expect(documents.getByRole("status")).toContainText("Promemoria completato");
  await common.uncheck();
  await expect(page.getByRole("button", { name: "Stampa la guida" })).toBeVisible();

  await page.emulateMedia({ media: "print" });
  await expect(checks).toBeVisible();
  await expect(checks.getByRole("link", { name: /Comune di Milano/ }))
    .toHaveAttribute("data-guide-print-url", "https://www.comune.milano.it/servizi/anagrafe/cambio-di-residenza");
  await expect(page.getByRole("button", { name: "Stampa la guida" })).toBeHidden();
  await expect(page.getByRole("link", { name: "Continua con la checklist" })).toBeHidden();
  await expect(documents.getByText("[✓]", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Vai al cambio di residenza su ANPR" }))
    .toHaveAttribute("data-guide-print-url", "https://www.anagrafenazionale.interno.it/area-cittadino/cambio-di-residenza/");
});

test("le nuove guide INPS sono pubbliche, collegate all’ISEE e incluse nella sitemap", async ({ page }) => {
  await createPublishedFixture("pv_isee_1", "preparazione-dsu-isee");
  await createPublishedFixture("pv_assegno_unico_1", "assegno-unico");
  await createPublishedFixture("pv_bonus_nido_1", "bonus-asilo-nido");

  await page.goto("/guide/preparazione-dsu-isee");
  const related = page.getByRole("region", { name: "Guide collegate" });
  await related.getByRole("link", { name: "Assegno unico per i figli" }).click();
  await expect(page.getByRole("heading", { name: "Assegno unico per i figli", level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Apri il servizio Assegno unico su INPS" })).toHaveAttribute("href", /^https:\/\/www\.inps\.it\//);

  await page.getByRole("region", { name: "Guide collegate" }).getByRole("link", { name: "Bonus asilo nido" }).click();
  await expect(page.getByRole("heading", { name: "Bonus asilo nido", level: 1 })).toBeVisible();
  const deadlines = page.getByRole("region", { name: "Prima di iniziare" });
  await expect(deadlines).toContainText("31 dicembre 2026");
  await expect(deadlines).toContainText("30 aprile 2027");
  await expect(page.getByRole("checkbox", { name: "Prova del pagamento tracciabile" })).toBeVisible();
  const sitemap = await page.request.get("/sitemap.xml");
  await expect(sitemap).toBeOK();
  const xml = await sitemap.text();
  expect(xml).toContain("https://www.veredoc.it/guide/assegno-unico");
  expect(xml).toContain("https://www.veredoc.it/guide/bonus-asilo-nido");
});

test("le guide su bollette, casa e agevolazioni sono accessibili senza account", async ({ page }) => {
  const editions = [
    ["pv_bonus_sociale_1", "bonus-sociale-luce-gas-acqua"],
    ["pv_lettura_bolletta_1", "come-leggere-bolletta-luce-gas"],
    ["pv_voltura_subentro_1", "voltura-o-subentro-luce-gas"],
    ["pv_isee_corrente_1", "isee-corrente"],
    ["pv_bonus_nuovi_nati_2026_1", "bonus-nuovi-nati-2026"],
  ];

  for (const [versionId, slug] of editions) {
    await createPublishedFixture(versionId, slug);
  }
  await createPublishedFixture("pv_isee_1", "preparazione-dsu-isee");

  await page.goto("/guide");
  const index = page.getByRole("main");
  const sitemap = await page.request.get("/sitemap.xml");
  await expect(sitemap).toBeOK();
  const xml = await sitemap.text();

  for (const [, slug] of editions) {
    const path = `/guide/${slug}`;
    await expect(index.locator(`a[href="${path}"]`)).toBeVisible();
    const guide = await page.request.get(path);
    await expect(guide).toBeOK();
    const entry = xml.match(new RegExp("<url>\\s*<loc>https://www\\.veredoc\\.it" + path + "</loc>\\s*<lastmod>([^<]+)</lastmod>"))?.[1];
    expect(entry).toBe(guideUpdate);
  }

  await page.goto("/guide/come-leggere-bolletta-luce-gas");
  const canonical = "https://www.veredoc.it/guide/come-leggere-bolletta-luce-gas";
  const description = /Trova consumi, quote fisse e prezzo/;
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", canonical);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", description);
  await expect(page.getByText("Guida aggiornata il", { exact: false })).toContainText(new Intl.DateTimeFormat("it-IT", { dateStyle: "long", timeZone: "UTC" }).format(new Date(guideUpdate)));
  const jsonLd = await page.locator('script[type="application/ld+json"]').textContent();
  expect(JSON.parse(jsonLd ?? "")).toMatchObject({
    "@type": "Article",
    url: canonical,
    description: expect.stringMatching(description),
    dateModified: guideUpdate,
  });
  const example = page.getByRole("table", { name: "Esempio di lettura dello scontrino luce" });
  await expect(example.getByRole("row", { name: /Subtotale dell’esempio/ })).toContainText("39,40 €");
  await expect(page.getByRole("link", { name: "Vai all’analisi della bolletta" })).toHaveAttribute("href", "/analisi?tipo=bolletta");
  await page.getByRole("region", { name: "Guide collegate" }).locator('a[href="/guide/bonus-sociale-luce-gas-acqua"]').click();
  await expect(page.getByRole("region", { name: "Guide collegate" }).locator('a[href="/guide/preparazione-dsu-isee"]')).toBeVisible();
});

test("@mobile trova guide e servizi ufficiali per permessi e cittadinanza", async ({ page }) => {
  await createPublishedFixture("pv_permesso_soggiorno_studio_1", "permesso-soggiorno-studio", "Permesso di soggiorno per studio");
  await createPublishedFixture("pv_controllo_permesso_1", "controllare-permesso-di-soggiorno", "Come controllare se il permesso di soggiorno è pronto");
  await createPublishedFixture("pv_cittadinanza_residenza_1", "cittadinanza-italiana-per-residenza", "Cittadinanza italiana per residenza");
  await createPublishedFixture("pv_voltura_subentro_1", "voltura-o-subentro-luce-gas");
  await page.goto("/guide");
  await expect(page.getByRole("navigation", { name: "Principale" }).getByRole("link", { name: "Guide", exact: true })).toHaveAttribute("href", "/guide");

  const search = page.getByRole("search");
  await search.getByRole("searchbox", { name: "Cerca una guida" }).fill("cambio intestatario bolletta");
  await search.getByRole("button", { name: "Cerca", exact: true }).click();
  const results = page.getByRole("region", { name: /Risultati per/ });
  await results.locator('a[href="/guide/voltura-o-subentro-luce-gas"]').click();
  await page.getByRole("link", { name: "Vai ai documenti e alla checklist" }).click();
  await expect(page).toHaveURL(/#documenti$/);
  await expect(page.getByRole("region", { name: "Documenti e dati da preparare" })).toBeVisible();
  await page.getByRole("navigation", { name: "Percorso" }).getByRole("link", { name: "Tutte le guide" }).click();

  await search.getByRole("searchbox", { name: "Cerca una guida" }).fill("documenti rinnovo per studio");
  await search.getByRole("button", { name: "Cerca", exact: true }).click();
  await expect(results.getByRole("link", { name: "Permesso di soggiorno per studio" }))
    .toHaveAttribute("href", "/guide/permesso-soggiorno-studio");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, follow");

  await page.getByRole("navigation", { name: "Argomenti delle guide" }).getByRole("link", { name: /Permessi e cittadinanza/ }).click();
  await page.getByRole("link", { name: "Ho già fatto domanda per il permesso" }).click();
  await expect(page).toHaveURL(/#stato$/);
  await expect(page.getByRole("link", { name: "Come controllare se il permesso di soggiorno è pronto" }))
    .toHaveAttribute("href", "/guide/controllare-permesso-di-soggiorno");
  await page.getByRole("link", { name: "Voglio chiedere la cittadinanza italiana" }).click();
  await expect(page).toHaveURL(/#cittadinanza$/);
  await expect(page.getByRole("link", { name: "Cittadinanza italiana per residenza" }))
    .toHaveAttribute("href", "/guide/cittadinanza-italiana-per-residenza");
  const sitemap = await page.request.get("/sitemap.xml");
  await expect(sitemap).toBeOK();
  expect(await sitemap.text()).toContain("https://www.veredoc.it/guide/temi/permessi-e-cittadinanza");
});

test("@mobile le guide immigrazione sono raggiungibili da tema, ricerca e sitemap", async ({ page }) => {
  const editions = [
    ["pv_permesso_famiglia_1", "permesso-soggiorno-motivi-familiari", "Permesso di soggiorno per motivi familiari"],
    ["pv_ricongiungimento_1", "ricongiungimento-familiare", "Ricongiungimento familiare"],
    ["pv_controllo_permesso_1", "controllare-permesso-di-soggiorno", "Come controllare se il permesso di soggiorno è pronto"],
    ["pv_cittadinanza_residenza_1", "cittadinanza-italiana-per-residenza", "Cittadinanza italiana per residenza"],
  ];
  for (const [versionId, slug, title] of editions) await createPublishedFixture(versionId, slug, title);

  await page.goto("/guide/temi/permessi-e-cittadinanza");
  const main = page.getByRole("main");
  const sitemap = await page.request.get("/sitemap.xml");
  await expect(sitemap).toBeOK();
  const xml = await sitemap.text();
  for (const [, slug, title] of editions) {
    await expect(main.getByRole("link", { name: title, exact: true })).toHaveAttribute("href", `/guide/${slug}`);
    expect(xml).toContain(`https://www.veredoc.it/guide/${slug}`);
  }

  await page.goto("/guide?q=permesso+pronto");
  const results = page.getByRole("region", { name: /Risultati per/ });
  await results.getByRole("link", { name: "Come controllare se il permesso di soggiorno è pronto", exact: true }).click();
  await expect(page.getByRole("link", { name: "Verifica lo stato sul sito ufficiale" }))
    .toHaveAttribute("href", "https://questure.poliziadistato.it/stranieri/");
  await expect(page.getByRole("checkbox", { name: "Ricevuta della domanda" })).toBeVisible();
  await expect(page.locator("time")).toHaveAttribute("datetime", guideUpdate);
});

test("gli eventi delle guide usano solo esito e identificativo pubblico", async ({ page }) => {
  const slug = await createPublishedFixture("pv_residenza_1", "cambio-residenza");
  await page.addInitScript(() => {
    const analytics = window as typeof window & {
      va: (command: string, payload: unknown) => void;
      guideEvents: unknown[];
    };
    analytics.guideEvents = [];
    analytics.va = (command, payload) => {
      if (command === "event") analytics.guideEvents.push(payload);
    };
  });
  const events = () => page.evaluate(() => (window as typeof window & { guideEvents: unknown[] }).guideEvents);
  await page.goto("/guide?q=nessunrisultatoveredoc");
  await expect.poll(events).toContainEqual(expect.objectContaining({
    name: "guide_search",
    data: { hasResults: false },
  }));

  await page.goto(`/guide/${slug}`);
  await page.getByRole("radio", { name: "Affitto o comodato registrato" }).check();
  await page.getByRole("checkbox", { name: "Se sei in affitto o in comodato registrato" }).check();
  const portal = page.getByRole("link", { name: "Vai al cambio di residenza su ANPR" });
  await portal.evaluate((element) => element.addEventListener("click", (event) => event.preventDefault()));
  await portal.click();
  await expect.poll(events).toEqual(expect.arrayContaining([
    expect.objectContaining({ name: "guide_checklist_start", data: { subject: slug } }),
    expect.objectContaining({ name: "guide_official_click", data: { subject: slug } }),
  ]));
});

test("@mobile cerca un bisogno dalla home e apre la guida", async ({ page }) => {
  const slug = await createPublishedFixture("pv_residenza_1", "cambio-residenza");
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Pratiche in ordine.*Spese sotto controllo/, level: 1 })).toBeVisible();
  const search = page.getByRole("search");
  await search.getByRole("searchbox", { name: "Cerca per bisogno o argomento" }).fill("cambio di residenza");
  await search.getByRole("button", { name: "Cerca", exact: true }).click();
  const results = page.getByRole("region", { name: /Risultati per/ });
  await results.locator(`a[href="/guide/${slug}"]`).click();
  await expect(page).toHaveURL(new RegExp(`/guide/${slug}$`));
  await expect(page.getByRole("link", { name: "Continua con la checklist" })).toBeVisible();
});

test("@mobile recupera la pratica dopo un salvataggio concorrente", async ({ page }) => {
  const slug = await createPublishedFixture();
  const email = uniqueEmail("conflitto");
  await register(page, email);
  await login(page, email);
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto(`/pratiche/${slug}`);
  await page.getByRole("button", { name: "Avvia la checklist" }).click();
  await expect(page).toHaveURL(/\/pratiche\/caso\//);
  const casePath = new URL(page.url()).pathname.replace("/pratiche/caso/", "/api/pratiche/cases/");
  const saved = await page.request.patch(casePath, { data: { kind: "answer", questionId: "opzione", value: false, expectedRevision: 0 } });
  await expect(saved).toBeOK();

  await page.getByLabel("No", { exact: true }).check();
  await page.getByRole("button", { name: "Avanti" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("La pratica è stata aggiornata altrove.");
  await page.getByRole("button", { name: "Carica versione aggiornata" }).click();
  await expect(page.getByRole("heading", { name: "Prepara i dati" })).toBeVisible();
  await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
  await page.getByText("Attività recenti", { exact: true }).click();
  await expect(page.getByText("Risposta salvata", { exact: true })).toBeVisible();
});

test("@mobile l’assistente DSU segue i file collegati e il profilo", async ({ page }) => {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    const connection = await pool.connect();
    try {
      const migration = await readFile("supabase/migrations/007_case_evidence.sql", "utf8");
      await connection.query(migration);
    } finally {
      connection.release();
    }
  } finally {
    await pool.end();
  }

  const slug = await createPublishedFixture("pv_isee_1", "preparazione-dsu-isee");
  const email = uniqueEmail("fascicolo");
  await register(page, email);
  await login(page, email);
  await expect(page).toHaveURL(/\/dashboard$/);

  const account = await prisma.user.findUniqueOrThrow({ where: { email }, include: { profiles: true } });
  const profile = account.profiles[0];
  const differentProfile = await prisma.analysisProfile.create({ data: { userId: account.id, label: "Altro profilo" } });
  const [document, otherDocument] = await Promise.all([
    prisma.document.create({ data: { userId: account.id, profileId: profile.id, type: "BUSTA_PAGA", status: "DONE", filePath: "tests/cedolino.pdf", fileName: "cedolino.pdf" } }),
    prisma.document.create({ data: { userId: account.id, profileId: differentProfile.id, type: "BUSTA_PAGA", status: "DONE", filePath: "tests/altro.pdf", fileName: "altro.pdf" } }),
  ]);

  await page.goto(`/pratiche/${slug}`);
  await page.getByRole("button", { name: "Avvia la checklist" }).click();
  await expect(page).toHaveURL(/\/pratiche\/caso\//);
  const assistant = page.getByRole("region", { name: "Cosa manca alla mia DSU?" });
  await expect(assistant.getByText("Serve un documento aggiuntivo?", { exact: true })).toBeVisible();
  await expect(assistant.getByRole("heading", { name: "Requisiti documentali" })).toHaveCount(0);
  const casePath = new URL(page.url()).pathname;
  const endpoint = casePath.replace("/pratiche/caso/", "/api/pratiche/cases/") + "/documenti";
  await page.getByLabel("Sì", { exact: true }).check();
  await page.getByRole("button", { name: "Avanti" }).click();
  await expect(page.getByRole("heading", { name: "Prepara i dati" })).toBeVisible();
  await page.getByLabel("Ho fatto questo passaggio").click();
  await expect(page.getByLabel("Ho fatto questo passaggio")).toBeChecked();
  await page.getByRole("button", { name: "Avanti" }).click();
  await expect(page.getByRole("heading", { name: "Prepara il documento aggiuntivo" })).toBeVisible();

  const invalid = await page.request.post(endpoint, { data: { action: "link", step: "extra", documentId: otherDocument.id } });
  expect(invalid.status()).toBe(404);
  await expect(assistant.getByText(/Da completare · Nessun file collegato/)).toBeVisible();
  const evidence = page.getByRole("region", { name: "Documenti collegati" });
  await evidence.getByRole("combobox").selectOption(document.id);
  await evidence.getByRole("button", { name: "Collega documento" }).click();
  await expect(evidence.getByRole("button", { name: "Scollega cedolino.pdf" })).toBeVisible();
  await expect(assistant.getByText(/Da completare · File collegato/)).toBeVisible();
  await expect(page.getByLabel("Ho fatto questo passaggio")).not.toBeChecked();
  await page.reload();
  await expect(evidence.getByRole("button", { name: "Scollega cedolino.pdf" })).toBeVisible();

  await expect(assistant.getByText(/Da completare · File collegato/)).toBeVisible();
  await evidence.getByRole("button", { name: "Scollega cedolino.pdf" }).click();
  await expect(assistant.getByText(/Da completare · Nessun file collegato/)).toBeVisible();
  await evidence.getByRole("combobox").selectOption(document.id);
  await evidence.getByRole("button", { name: "Collega documento" }).click();
  await expect(assistant.getByText(/Da completare · File collegato/)).toBeVisible();

  await prisma.document.update({ where: { id: document.id }, data: { profileId: differentProfile.id } });
  await page.reload();
  await expect(evidence.getByText("Nessun documento collegato.")).toBeVisible();
  await expect(assistant.getByText(/Da completare · Nessun file collegato/)).toBeVisible();
  expect(await prisma.caseDocument.count({ where: { documentId: document.id } })).toBe(0);
});

test("pubblica una guida dal workflow senza aggiungere una definizione nel frontend", async ({ page }) => {
  const slug = await createPublishedFixture(undefined, undefined, "Procedura pubblica generata", true);
  await page.goto(`/guide/${slug}`);
  await expect(page.getByRole("heading", { name: "Procedura pubblica generata", level: 1 })).toBeVisible();
  await expect(page.locator("#percorso")).toHaveCount(0);
  await expect(page.getByRole("checkbox", { name: "Prepara il documento aggiuntivo" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Apri il portale INPS" })).toHaveAttribute("href", "https://www.inps.it/");

  const sitemap = await page.request.get("/sitemap.xml");
  await expect(sitemap).toBeOK();
  expect(await sitemap.text()).toContain(`https://www.veredoc.it/guide/${slug}`);
  await page.goto("/guide?q=procedura+pubblica+generata");
  await expect(page.getByRole("link", { name: "Procedura pubblica generata" })).toBeVisible();
});

test("trova ISEE corrente con una richiesta colloquiale e mostra un esito vuoto per un bisogno ambiguo", async ({ page }) => {
  const slug = await createPublishedFixture("pv_isee_corrente_1", "isee-corrente", "ISEE corrente");
  await page.goto("/");
  const search = page.getByRole("search");
  await search.getByRole("searchbox").fill("Ho perso il lavoro e devo aggiornare l’ISEE");
  await search.getByRole("button", { name: "Cerca", exact: true }).click();
  const results = page.getByRole("region", { name: /Risultati per/ });
  await expect(results.locator(`a[href="/guide/${slug}"]`)).toBeVisible();

  await page.getByRole("searchbox").fill("Devo rifare i documenti per mia moglie");
  await page.getByRole("button", { name: "Cerca", exact: true }).click();
  await expect(page.getByText("Non abbiamo trovato un percorso per questa richiesta.", { exact: false })).toBeVisible();
});

test("l’assistente della guida mostra istruzioni pubblicate e fonte ufficiale", async ({ page }) => {
  const slug = await createPublishedFixture("pv_isee_1", "preparazione-dsu-isee");
  await page.goto(`/guide/${slug}`);
  const assistant = page.getByRole("region", { name: "Trova il prossimo passo" });
  await assistant.getByRole("combobox").selectOption("presentazione");
  await assistant.getByRole("button", { name: "Mostra istruzioni" }).click();
  await expect(assistant.getByText("Istruzioni dalla guida pubblicata.")).toBeVisible();
  await expect(assistant.getByRole("link", { name: "Apri il Portale unico ISEE dell’INPS" })).toHaveAttribute("href", /^https:\/\/servizi2\.inps\.it\//);
  await expect(assistant.getByText("Fonti verificate il", { exact: false })).toBeVisible();
});

test("il percorso Famiglia collega tutte le otto guide pubblicate", async ({ page }) => {
  const fixtures = [
    ["pv_dichiarazione_nascita_1", "dichiarazione-nascita"],
    ["pv_primo_pediatra_1", "primo-pediatra"],
    ["pv_bonus_nuovi_nati_2026_1", "bonus-nuovi-nati-2026"],
    ["pv_isee_1", "preparazione-dsu-isee"],
    ["pv_isee_corrente_1", "isee-corrente"],
    ["pv_assegno_unico_1", "assegno-unico"],
    ["pv_bonus_nido_1", "bonus-asilo-nido"],
    ["pv_bonus_sociale_1", "bonus-sociale-luce-gas-acqua"],
  ];
  for (const [version, slug] of fixtures) {
    await createPublishedFixture(version, slug, eventGuides.find(g => g.versionId === version)?.title);
  }

  await page.goto("/");
  await page.getByRole("link", { name: /ISEE, famiglia e bonus/ }).click();
  await expect(page).toHaveURL(/\/guide\/temi\/isee-e-famiglia$/);
  await expect(page.getByRole("heading", { name: "ISEE, famiglia e bonus", level: 1 })).toBeVisible();
  const list = page.getByRole("main").getByRole("listitem");
  await expect(list).toHaveCount(fixtures.length);
  for (const [, slug] of fixtures) await expect(list.locator(`a[href="/guide/${slug}"]`)).toHaveCount(1);
  const sitemap = await page.request.get("/sitemap.xml");
  expect(await sitemap.text()).toContain("/guide/temi/isee-e-famiglia");
});

test("@mobile il percorso ISEE cambia esempio, si stampa e lascia intatte le spunte", async ({ page }) => {
  const slug = await createPublishedFixture("pv_isee_1", "preparazione-dsu-isee");
  await page.goto(`/guide/${slug}`);
  const documents = page.getByRole("region", { name: "Documenti e dati da preparare" });
  const checked = documents.getByRole("checkbox").first();
  await checked.check();
  await page.getByRole("link", { name: "Il tuo percorso" }).click();
  const path = page.getByRole("region", { name: "Il tuo percorso" });
  const savings = path.getByRole("radio", { name: "Conti e risparmi" });
  await savings.check();
  await path.getByRole("radio", { name: "Mi manca un dato" }).check();
  await expect(path).toContainText("Da richiedere alla banca");
  await path.getByRole("link", { name: "Vai alla lista personalizzata" }).click();
  const bank = documents.getByRole("checkbox", { name: "Dato da richiedere alla banca" });
  await bank.check();
  await expect(documents.getByRole("status")).toContainText("2 voci spuntate su 4");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("veredoc:preparation:pv_isee_1")!)))
    .toEqual(["Dati delle persone del nucleo"]);
  await documents.getByRole("link", { name: "Modifica le risposte" }).click();
  await path.getByRole("radio", { name: "Casa in affitto" }).check();
  await expect(bank).toHaveCount(0);
  await expect(documents.getByRole("checkbox").first()).toHaveAccessibleName("Contratto registrato ed eventuali variazioni");
  await expect(documents.getByRole("status")).toContainText("1 voce spuntata su 4");
  await expect(path).toContainText("6.600 €");
  await expect(path.getByRole("radio")).toHaveCount(2);
  await savings.check();
  await expect(path.getByRole("heading", { name: "Esempio compilato" })).toHaveCount(0);
  await expect(documents.getByRole("checkbox")).toHaveCount(3);
  await path.getByRole("radio", { name: "Sì, ho entrambi" }).check();
  await page.emulateMedia({ media: "print" });
  await expect(documents.getByText("Certificazioni bancarie dello stesso anno", { exact: true })).toBeVisible();
  await expect(path.getByText("2.035,60 €")).toBeVisible();
  await expect(path.getByText("Errore da evitare")).toBeVisible();
  await expect(path.locator("a[data-guide-print-url]")).toHaveAttribute("href", /^https:\/\/www\.lavoro\.gov\.it\//);
  await expect(savings).toBeHidden();
  await page.emulateMedia({ media: "screen" });
  await path.getByRole("button", { name: "Ricomincia il percorso" }).click();
  await expect(path.getByRole("heading", { name: "Il tuo percorso" })).toBeFocused();
  await expect(path.getByRole("radio", { checked: true })).toHaveCount(0);
  await expect(checked).toBeChecked();
  await path.getByRole("radio", { name: "Casa in affitto" }).check();
  await page.reload();
  await expect(checked).toBeChecked();
  await expect(path.getByRole("radio", { checked: true })).toHaveCount(0);
  await expect(path.getByRole("heading", { name: "Esempio compilato" })).toHaveCount(0);
});

test("@mobile le voci escluse dal percorso conservano le spunte e rientrano nel conteggio su richiesta", async ({ page }) => {
  const slug = await createPublishedFixture("pv_bonus_sociale_1", "bonus-sociale-luce-gas-acqua");
  await page.goto(`/guide/${slug}`);
  const path = page.locator("#percorso");
  const list = page.locator("#documenti");
  const pdr = list.getByRole("checkbox", { name: "Codice PDR per il gas condominiale" });
  await pdr.check();
  await path.getByRole("radio", { name: "Utenza diretta" }).check();
  await path.getByRole("radio", { name: "Acqua" }).check();
  await expect(pdr).toHaveCount(0);
  await expect(list.getByRole("status")).toContainText("0 voci spuntate su 3");
  await list.getByRole("button", { name: "Includi tutte le voci" }).click();
  await expect(pdr).toBeChecked();
  await expect(list.getByRole("status")).toContainText("1 voce spuntata su 4");
  await list.getByRole("button", { name: "Torna alla selezione" }).click();
  await expect(pdr).toHaveCount(0);
  await path.getByRole("radio", { name: "Gas centralizzato del condominio" }).check();
  await expect(pdr).toBeChecked();
  await expect(list.getByRole("checkbox").nth(1)).toHaveAccessibleName("Codice PDR per il gas condominiale");
});

test("@mobile il percorso di residenza si combina con abitazione, allegati e stato del promemoria", async ({ page }) => {
  const slug = await createPublishedFixture("pv_residenza_1", "cambio-residenza");
  await page.goto(`/guide/${slug}`);
  const path = page.locator("#percorso");
  const list = page.locator("#documenti");
  await list.getByRole("radio", { name: "Casa di proprietà" }).check();
  await list.getByRole("combobox").selectOption("none");
  for (const item of await list.getByRole("checkbox").all()) await item.check();
  await expect(list.getByRole("status")).toContainText("Promemoria completato");
  await path.getByRole("radio", { name: "Sì, con altri adulti" }).check();
  await path.getByRole("radio", { name: "Manca una convalida" }).check();
  await expect(list.getByRole("status")).toContainText("2 su 3");
  await list.getByRole("checkbox", { name: "Convalide ancora da raccogliere" }).check();
  await expect(list.getByRole("status")).toContainText("Promemoria completato");
  await path.getByRole("radio", { name: "Sì, hanno convalidato" }).check();
  await expect(list.getByRole("status")).toContainText("2 su 3");
  await expect(list.getByRole("radio", { name: "Casa di proprietà" })).toBeChecked();
  await expect(list.getByRole("combobox")).toHaveValue("none");
});

test("@mobile il promemoria CAF stampa la domanda del percorso senza salvarla tra le preferenze", async ({ page }) => {
  const slug = await createPublishedFixture("pv_isee_1", "preparazione-dsu-isee");
  await page.goto(`/guide/${slug}?modalita=caf`);
  const list = page.locator("#documenti");
  const summary = page.locator("#promemoria");
  await list.getByLabel("Contratto di affitto e canone").selectOption("skip");
  await page.locator("#percorso").getByRole("radio", { name: "Casa in affitto" }).check();
  await expect(list.getByText(/Hai escluso una voce/)).toBeVisible();
  await expect(list.getByRole("combobox").nth(1)).toHaveValue("skip");
  await list.getByLabel("Contratto registrato ed eventuali variazioni").selectOption("ask");
  await list.getByLabel("Saldo al 31 dicembre").selectOption("ready");
  await expect(list).toContainText("1 su 7 disponibili");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("veredoc:caf:pv_isee_1:v1")!)))
    .toEqual({ lease: "skip", balance: "ready" });
  await page.emulateMedia({ media: "print" });
  await expect(summary.getByText(/Quale canone annuo/)).toBeVisible();
  await page.emulateMedia({ media: "screen" });
  await page.getByRole("button", { name: "Ricomincia il percorso" }).click();
  await expect(summary.getByText(/Quale canone annuo/)).toHaveCount(0);
  await expect(list).toContainText("1 su 6 disponibili");
});

test("@mobile checklist salvata dopo il login e ripresa su un altro dispositivo", async ({ page, browser }) => {
  const slug = await createPublishedFixture("pv_isee_1", "preparazione-dsu-isee");
  const email = uniqueEmail("lista");
  await register(page, email);
  await page.goto(`/guide/${slug}?modalita=caf`);
  expect((await page.request.put("/api/pratiche/checklists", { data: {} })).status()).toBe(401);
  await page.getByRole("radio", { name: "Casa in affitto" }).check();
  await page.getByLabel("Contratto registrato ed eventuali variazioni").selectOption("ask");
  await page.getByLabel("Saldo al 31 dicembre").selectOption("ready");
  await page.getByRole("button", { name: "Accedi per salvare la lista" }).click();
  await expect(page).toHaveURL(/\/login\?callbackUrl=/);
  await login(page, email);
  await page.getByRole("button", { name: "Usa le mie scelte" }).click();
  await expect(page.getByLabel("Saldo al 31 dicembre")).toHaveValue("ready");
  await page.getByRole("button", { name: "Salva la lista nell’account" }).click();
  await expect(page.getByText("Lista salvata nell’account.")).toBeVisible();
  const second = await browser.newContext({ baseURL: new URL(page.url()).origin });
  try {
    const other = await second.newPage();
    await other.setExtraHTTPHeaders({ "x-forwarded-for": testIp() });
    await other.goto("/login");
    await login(other, email);
    await other.setViewportSize(page.viewportSize()!);
    const dashboard = other.locator("#checklist");
    await expect(dashboard).toContainText("1 su 8 disponibili");
    await expect(dashboard).toContainText("Da chiedere al CAF (1)");
    await expect(dashboard).toContainText("Quale canone annuo devo riportare");
    await expect(dashboard).not.toContainText("Saldo al 31 dicembre");
    await dashboard.getByText("Mostra altre 4 voci").click();
    await expect(dashboard.getByText("Altre richieste della sede")).toBeVisible();
    await dashboard.getByRole("link", { name: "Apri il promemoria" }).click();
    await expect(other).toHaveURL(/\?modalita=caf#promemoria$/);
    await expect(other.getByRole("radio", { name: "Casa in affitto" })).toBeChecked();
    await expect(other.getByLabel("Saldo al 31 dicembre")).toHaveValue("ready");
    await expect(other.getByLabel("Contratto registrato ed eventuali variazioni")).toHaveValue("ask");
    const averageHelp = (await other.locator("#detail-average").innerText()).trim();
    expect(averageHelp).toMatch(/media annua/i);
    await other.getByLabel("Giacenza media").selectOption("missing");
    await other.getByRole("button", { name: "Salva modifiche" }).click();
    await expect(other.getByText("Lista salvata nell’account.")).toBeVisible();
    expect(await other.evaluate(() => localStorage.getItem("veredoc:caf:pv_isee_1:v1"))).toBeNull();
    await page.getByLabel("Giacenza media").selectOption("ready");
    await page.getByRole("button", { name: "Salva modifiche" }).click();
    await expect(page.locator("#promemoria").getByRole("alert")).toContainText("altro dispositivo");
    page.once("dialog", dialog => dialog.accept());
    await page.getByRole("button", { name: "Ricarica la copia dell’account" }).click();
    await expect(page.getByLabel("Giacenza media")).toHaveValue("missing");
    await other.goto(`/guide/${slug}`);
    await expect(other.getByRole("radio", { name: "Casa in affitto" })).not.toBeChecked();
    await other.getByRole("checkbox", { name: "Dati delle persone del nucleo" }).check();
    await other.getByRole("button", { name: "Salva la lista nell’account" }).click();
    await expect(other.getByText("Lista salvata nell’account.")).toBeVisible();
    const exported = await other.request.get("/api/account/export");
    expect((await exported.json()).checklists).toHaveLength(2);
    await other.goto("/dashboard");
    await expect(dashboard.getByRole("link", { name: "Riprendi checklist" })).toHaveCount(2);
    const caf = dashboard.locator("h3").filter({ hasText: "Appuntamento ISEE al CAF" });
    await expect(caf).toBeVisible();
    await expect(dashboard).toContainText("Da recuperare (1)");
    await expect(dashboard).toContainText("Giacenza media");
    await expect(dashboard).toContainText(averageHelp);
    expect(await other.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(other.viewportSize()!.width);
    other.once("dialog", dialog => dialog.accept());
    await other.getByRole("button", { name: "Elimina Appuntamento ISEE al CAF" }).click();
    await expect(other.getByRole("link", { name: "Riprendi checklist" })).toHaveCount(1);
    await expect(caf).toHaveCount(0);
  } finally { await second.close(); }
});

test("checklist salvata di residenza isolata per account, con percorso e allegati", async ({ page, browser }) => {
  const slug = await createPublishedFixture("pv_residenza_1", "cambio-residenza");
  const email = uniqueEmail("residenza");
  await register(page, email);
  await login(page, email);
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto(`/guide/${slug}`);
  await page.getByRole("radio", { name: "Sì, con altri adulti" }).check();
  await page.getByRole("radio", { name: "Manca una convalida" }).check();
  await page.getByRole("radio", { name: "Casa di proprietà" }).check();
  await page.locator("#documenti select").selectOption("needed");
  await page.getByRole("checkbox", { name: "Convalide ancora da raccogliere" }).check();
  await page.getByRole("checkbox", { name: "Indirizzo e persone che si trasferiscono" }).check();
  await page.getByRole("button", { name: "Salva la lista nell’account" }).click();
  await expect(page.getByText("Lista salvata nell’account.")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("radio", { name: "Casa di proprietà" })).toBeChecked();
  await expect(page.locator("#documenti select")).toHaveValue("needed");
  await expect(page.locator("#documenti").getByRole("status")).toContainText("2 su 4");
  await page.goto("/dashboard");
  await expect(page.locator("#checklist")).toContainText("2 su 4 voci spuntate");
  await expect(page.locator("#checklist")).toContainText("Da preparare (2)");
  await expect(page.locator("#checklist")).toContainText("Allegati e altri dati, secondo il caso");
  await expect(page.locator("#checklist")).toContainText("Prepara gli estremi catastali");
  await expect(page.locator("#checklist")).not.toContainText("Se sei ospite");
  const owner = await prisma.user.findUniqueOrThrow({ where: { email }, select: { id: true } });
  const row = await prisma.savedChecklist.findFirstOrThrow({ where: { userId: owner.id } });
  const data = { slug, edition: row.edition, mode: row.mode, revision: row.revision };
  const second = await browser.newContext({ baseURL: new URL(page.url()).origin });
  try {
    const other = await second.newPage();
    const stranger = uniqueEmail("separato");
    await register(other, stranger);
    await login(other, stranger);
    await expect(other).toHaveURL(/\/dashboard/);
    await expect(other.locator("#checklist")).toHaveCount(0);
    await other.goto(`/guide/${slug}`);
    await expect(other.locator("#percorso").getByRole("radio", { checked: true })).toHaveCount(0);
    await expect(other.getByRole("radio", { name: "Devo verificarlo" })).toBeChecked();
    await expect(other.locator("#documenti select")).toHaveValue("unknown");
    await expect(other.getByRole("checkbox", { checked: true })).toHaveCount(0);
    const otherUser = await prisma.user.findUniqueOrThrow({ where: { email: stranger }, select: { id: true } });
    const headers = { "x-checklist-account": otherUser.id };
    const dates = { ...data, schedule: { due: "2028-04-04", remind: null, kind: null } };
    expect((await other.request.patch("/api/pratiche/checklists", { data: dates, headers })).status()).toBe(409);
    expect((await other.request.patch("/api/pratiche/checklists", { data: dates, headers: { "x-checklist-account": owner.id } })).status()).toBe(403);
    expect((await other.request.delete("/api/pratiche/checklists", { data, headers })).status()).toBe(409);
    expect((await other.request.put("/api/pratiche/checklists", { data: { ...data, state: row.state }, headers })).status()).toBe(409);
    expect((await other.request.put("/api/pratiche/checklists", { data: { ...data, state: { text: "invalid" } }, headers })).status()).toBe(400);
    expect((await other.request.delete("/api/pratiche/checklists", { data, headers: { "x-checklist-account": owner.id } })).status()).toBe(403);
  } finally { await second.close(); }
});

test("@mobile ricerca e pulsante restano accessibili a 320 pixel", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/guide");
  await expect(page.getByRole("button", { name: "Cerca", exact: true })).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test("@mobile dalla ricerca al promemoria CAF senza account, con ripresa e stampa", async ({ page }) => {
  await createPublishedFixture("pv_isee_1", "preparazione-dsu-isee");
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Prepara il promemoria" })).toHaveAttribute("href", "/guide/preparazione-dsu-isee?modalita=caf");
  await page.getByRole("searchbox").fill("Ho un appuntamento al CAF");
  await page.getByRole("button", { name: "Cerca", exact: true }).click();
  await page.getByRole("link", { name: "Prepara l’appuntamento ISEE al CAF" }).click();
  await expect(page.getByRole("heading", { name: "Prepara l’appuntamento ISEE al CAF" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Continua con la checklist" })).toHaveAttribute("href", "/pratiche/preparazione-dsu-isee?da=public_guide");
  await page.getByLabel("Saldo al 31 dicembre").selectOption("ready");
  await page.getByLabel("Giacenza media").selectOption("ask");
  await page.getByLabel("Contratto di affitto e canone").selectOption("skip");
  await expect(page.getByText("1 su 6 disponibili")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Giacenza media")).toHaveValue("ask");
  await page.getByRole("link", { name: /Vedi il promemoria/ }).click();
  await expect(page).toHaveURL(/#promemoria$/);
  const summary = page.getByRole("region", { name: "Il tuo promemoria" });
  await expect(summary.getByText(/Dove trovo la giacenza media/)).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(summary.getByText("Saldo al 31 dicembre")).toBeVisible();
  await expect(page.getByRole("combobox")).toHaveCount(0);
  await page.emulateMedia({ media: "screen" });
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Azzera la lista" }).click();
  await expect(page.getByText("0 su 7 disponibili")).toBeVisible();
});

test("il promemoria funziona anche se il browser blocca il salvataggio", async ({ page }) => {
  await createPublishedFixture("pv_isee_1", "preparazione-dsu-isee");
  await page.addInitScript(() => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) {
      if (key.startsWith("veredoc:caf:")) throw new Error("Storage unavailable");
      set.call(this, key, value);
    };
  });
  await page.goto("/guide/preparazione-dsu-isee?da=caf");
  await page.getByLabel("Giacenza media").selectOption("missing");
  await expect(page.getByText(/Salvataggio non disponibile/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Da recuperare (1)" })).toBeVisible();
});

test("@mobile la dashboard distingue le verifiche di residenza da una lista completata", async ({ page }) => {
  const slug = await createPublishedFixture("pv_residenza_1", "cambio-residenza");
  const email = uniqueEmail("residenza-dashboard");
  await register(page, email);
  await login(page, email);
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto(`/guide/${slug}`);
  const dashboard = page.locator("#checklist");
  const save = async (label: string) => {
    await page.getByRole("button", { name: label }).click();
    await expect(page.getByText("Lista salvata nell’account.")).toBeVisible();
    await page.goto("/dashboard");
  };
  await page.getByRole("checkbox", { name: "Indirizzo e persone che si trasferiscono" }).check();
  await save("Salva la lista nell’account");
  await expect(dashboard).toContainText("Verifiche in sospeso");
  await expect(dashboard).toContainText("Da verificare (2)");
  await expect(dashboard).not.toContainText("Lista completata");
  await dashboard.getByRole("link", { name: "Riprendi checklist" }).click();
  await expect(page).toHaveURL(/#documenti$/);
  await page.getByRole("radio", { name: "Casa di proprietà" }).check();
  await page.locator("#extras").selectOption("none");
  await page.getByRole("checkbox", { name: "Se la casa è di tua proprietà" }).check();
  await save("Salva modifiche");
  await expect(dashboard).toContainText("Lista completata");
  await dashboard.getByRole("link", { name: "Vedi le istruzioni" }).click();
  await expect(page).toHaveURL(/#dove$/);
  await page.getByRole("radio", { name: "Sì, con altri adulti" }).check();
  await save("Salva modifiche");
  await expect(dashboard).toContainText("Tutti gli altri maggiorenni hanno convalidato su ANPR?");
  await dashboard.getByRole("link", { name: "Completa il percorso" }).click();
  await expect(page).toHaveURL(/#percorso$/);
});

test("@mobile le date personali restano associate alla checklist anche dopo una modifica in guida", async ({ page }) => {
  const slug = await createPublishedFixture("pv_isee_1", "preparazione-dsu-isee");
  const email = uniqueEmail("date-lista");
  await register(page, email);
  await login(page, email);
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto(`/guide/${slug}?modalita=caf`);
  await page.getByLabel("Giacenza media").selectOption("missing");
  await page.getByRole("button", { name: "Salva la lista nell’account" }).click();
  await expect(page.getByText("Lista salvata nell’account.")).toBeVisible();
  await page.goto("/dashboard");
  const card = page.locator("#lista-pv_isee_1-caf");
  const agenda = page.getByRole("region", { name: "Scadenze e promemoria" });
  const button = (name: string) => card.getByRole("button", { name, exact: true });
  const today = todayInRome();
  const due = beforeDeadline(today, -7);
  const owner = await prisma.user.findUniqueOrThrow({ where: { email }, select: { id: true } });
  const row = await prisma.savedChecklist.findFirstOrThrow({ where: { userId: owner.id } });
  const patch = (schedule: unknown) => page.request.patch("/api/pratiche/checklists", {
    headers: { "x-checklist-account": owner.id },
    data: { slug, edition: row.edition, mode: row.mode, revision: row.revision, schedule },
  });
  expect((await patch({ due, remind: "2027-02-29", kind: "review" })).status()).toBe(400);
  await expect(agenda).toHaveCount(0);
  await button("Aggiungi scadenza o promemoria").click();
  await card.getByLabel("Scadenza", { exact: true }).fill(due);
  const remind = card.getByLabel("Data del promemoria");
  await remind.fill(beforeDeadline(due, -1));
  await expect(card.getByRole("alert")).toBeVisible();
  await expect(button("Salva date")).toBeDisabled();
  await button("7 giorni prima").click();
  await expect(remind).toHaveValue(today);
  await card.getByLabel("Cosa vuoi ricordare?").selectOption("appointment");
  await button("Salva date").click();
  await expect(agenda).toContainText("Oggi");
  await expect(agenda).toContainText("Tra 7 giorni");
  const goals = page.getByRole("region", {name:"I miei obiettivi"});
  await expect(goals).toContainText("Promemoria oggi");
  await expect(goals).toContainText("Da recuperare · Giacenza media");
  await expect(goals.getByRole("link",{name:/Riprendi la lista/})).toHaveAttribute("href", "/guide/"+slug+"?modalita=caf#documenti");
  await expect(agenda.locator("time").first()).toHaveAttribute("datetime", today);
  expect((await patch(null)).status()).toBe(409);
  await agenda.getByRole("link", { name: /Promemoria · Appuntamento/ }).click();
  await expect(page).toHaveURL(/#lista-pv_isee_1-caf$/);
  await card.getByRole("link", { name: "Riprendi checklist" }).click();
  await expect(page.getByLabel("Giacenza media")).toHaveValue("missing");
  await page.getByLabel("Giacenza media").selectOption("ready");
  await page.getByRole("button", { name: "Salva modifiche" }).click();
  await expect(page.getByText("Lista salvata nell’account.")).toBeVisible();
  await page.goto("/dashboard");
  await expect(card).toContainText("1 su 7 disponibili");
  await expect(card).toContainText("Promemoria · Appuntamento");
  const exported = await page.request.get("/api/account/export");
  expect((await exported.json()).checklists[0].state.schedule).toEqual({ due, remind: today, kind: "appointment" });
  page.once("dialog", dialog => dialog.accept());
  await button("Rimuovi promemoria").click();
  await expect(agenda.locator("time")).toHaveCount(1);
  await expect(agenda.locator("time")).toHaveAttribute("datetime", due);
  await button("Modifica date").click();
  await card.getByLabel("Scadenza", { exact: true }).fill(beforeDeadline(today, 1));
  await button("Salva date").click();
  await expect(agenda).toContainText("Scaduta");
  await button("Modifica date").click();
  await button("Svuota date").click();
  await button("Rimuovi date").click();
  await expect(agenda).toHaveCount(0);
  await page.reload();
  await expect(button("Aggiungi scadenza o promemoria")).toBeVisible();
  await expect(card).toContainText("1 su 7 disponibili");
});

test("@mobile simulazione DSU con scheda compilata, calcolo e checklist indipendente", async ({ page }) => {
  const slug = await createPublishedFixture("pv_isee_1", "preparazione-dsu-isee");
  await page.goto(`/guide/${slug}`);
  const checked = page.locator("#documenti").getByRole("checkbox").first();
  await checked.check();
  const path = page.locator("#percorso");
  await path.getByRole("radio", { name: "Conti e risparmi" }).check();
  await page.getByRole("link", { name: "Simulazioni ed esempi" }).click();
  const lab = page.locator("#simulazione");
  await lab.getByRole("button", { name: /^Affitto/ }).click();
  await lab.getByRole("button", { name: "550 €", exact: true }).click();
  await expect(lab.getByText("Riprova.", { exact: true })).toBeVisible();
  await lab.getByRole("button", { name: "6.600 €", exact: true }).click();
  await expect(lab.getByText(/Risposta corretta/)).toBeVisible();
  const input = lab.getByLabel("Canone mensile (€)");
  await input.fill("675,25");
  await expect(lab.getByText(/8.103,00/)).toBeVisible();
  await input.fill("");
  await expect(lab.getByText(/richiede un valore/)).toBeVisible();
  await lab.getByText("Ripristina i valori").click();
  await expect(input).toHaveValue("550");
  await expect(checked).toBeChecked();
  await expect(path.getByRole("radio", { name: "Conti e risparmi" })).toBeChecked();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.emulateMedia({ media: "print" });
  await expect(lab).toBeHidden();
  await page.emulateMedia({ media: "screen" });
  await lab.getByRole("button", { name: "Conto corrente" }).click();
  await expect(input).toHaveCount(0);
  await lab.getByText("Mostra la soluzione").click();
  await expect(lab.getByText(/Scheda compilata/)).toBeVisible();
  await lab.getByText("Chiudi e azzera").click();
  await expect(lab.getByText(/Scheda compilata/)).toHaveCount(0);
});

test("@mobile simulazione bolletta confronta i periodi e distingue debito e credito", async ({ page }) => {
  const slug = await createPublishedFixture("pv_lettura_bolletta_1", "come-leggere-bolletta-luce-gas");
  await page.goto(`/guide/${slug}#simulazione`);
  const lab = page.locator("#simulazione");
  for (const name of ["Prezzo del gas", "Consumi di luce", "Ricalcolo"]) {
    await lab.getByRole("button", { name: new RegExp("^" + name) }).click();
    await lab.getByText("Mostra la soluzione").click();
    if (name === "Prezzo del gas") {
      await expect(lab.getByText(/0,45 €\/Smc/).first()).toBeVisible();
      await lab.getByLabel("Consumo (Smc)").fill("0");
      await expect(lab.getByText(/maggiore di zero/)).toBeVisible();
    } else if (name === "Consumi di luce") {
      await lab.getByLabel("Giorni del secondo periodo").fill("30");
      await expect(lab.getByText(/più alto/)).toBeVisible();
    } else {
      await lab.getByLabel(/negativo se a credito/).fill("-12");
      await expect(lab.getByText(/56,00/)).toBeVisible();
    }
  }
  await page.reload();
  await expect(lab.locator("input")).toHaveCount(0);
});

test("le simulazioni delle 26 guide mostrano 78 schede complete con la fonte", async ({ page }) => {
  test.setTimeout(90_000);
  for (const [edition, route] of [
    ...structuredGuides.map(g => [g.versionId, g.slug]),
    ["pv_isee_1", "preparazione-dsu-isee"], ["pv_isee_corrente_1", "isee-corrente"],
    ["pv_assegno_unico_1", "assegno-unico"], ["pv_bonus_nido_1", "bonus-asilo-nido"],
    ["pv_bonus_nuovi_nati_2026_1", "bonus-nuovi-nati-2026"], ["pv_bonus_sociale_1", "bonus-sociale-luce-gas-acqua"],
    ["pv_lettura_bolletta_1", "come-leggere-bolletta-luce-gas"], ["pv_voltura_subentro_1", "voltura-o-subentro-luce-gas"],
    ["pv_residenza_1", "cambio-residenza"], ["pv_certificati_1", "certificati-anagrafici"],
    ["pv_permesso_famiglia_1", "permesso-soggiorno-motivi-familiari"], ["pv_ricongiungimento_1", "ricongiungimento-familiare"],
    ["pv_controllo_permesso_1", "controllare-permesso-di-soggiorno"], ["pv_cittadinanza_residenza_1", "cittadinanza-italiana-per-residenza"],
  ]) {
    const slug = await createPublishedFixture(edition, route, structuredGuides.find(g => g.versionId === edition)?.title);
    await page.goto(`/guide/${slug}#simulazione`);
    const lab = page.locator("#simulazione");
    const cases = lab.locator('button[aria-controls="simulation-case"]');
    await expect(cases).toHaveCount(3);
    for (let i = 0; i < 3; i++) {
      await cases.nth(i).click();
      await expect(lab.locator("dd").filter({ hasText: "Da completare" })).toHaveCount(1);
      await lab.getByText("Mostra la soluzione").click();
      await expect(lab.locator("dd").filter({ hasText: "Da completare" })).toHaveCount(0);
      await expect(lab.locator('a[href^="https://"]')).toHaveCount(1);
    }
  }
});

test("@mobile assistente pratica segue risposte e documenti e invia solo riferimenti pubblici", async ({ page }) => {
  const edition = "pv_bonus_nido_1";
  const slug = await createPublishedFixture(edition, "bonus-asilo-nido");
  const endpoint = "/api/guide/assistente";
  const data = { slug, topic: "documenti", edition, focus: "extra" };
  expect((await page.request.post(endpoint, { data })).status()).toBe(401);
  const email = uniqueEmail("assistant");
  await register(page, email);
  await login(page, email);
  await expect(page).toHaveURL(/\/dashboard$/);
  expect((await page.request.post(endpoint, { data: { ...data, edition: "old" } })).status()).toBe(400);
  expect((await page.request.post(endpoint, { data: { ...data, focus: "unknown" } })).status()).toBe(404);
  await page.goto("/pratiche/" + slug);
  await page.getByRole("button", { name: "Avvia la checklist" }).click();
  await expect(page).toHaveURL(/\/pratiche\/caso\//);
  const panel = page.getByRole("complementary", { name: "Assistente pratica" });
  const toggle = panel.getByRole("button", { name: /Cosa mi manca/ });
  await toggle.click();
  await expect(panel).toContainText("Rispondi e premi Avanti");
  await page.getByLabel("Sì", { exact: true }).check();
  await expect(panel).toContainText("Hai una risposta da salvare");
  await page.getByRole("button", { name: "Avanti" }).click();
  await expect(panel).toContainText("Documenti da controllare (1)");
  await panel.getByRole("button", { name: "Prepara il documento aggiuntivo" }).click();
  const step = page.locator("#case-current-step");
  await expect(step).toBeFocused();
  await expect(step).toContainText("Prepara il documento aggiuntivo");
  await toggle.click();
  const request = page.waitForRequest(req => req.url().endsWith(endpoint));
  await panel.getByText("Consulta la guida per questo passaggio").click();
  expect((await request).postDataJSON()).toEqual(data);
  await expect(panel).toContainText("Istruzioni dalla guida pubblicata.");
  await expect(step.getByRole("checkbox")).not.toBeChecked();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("@mobile dalle nuove guide alla checklist personalizzata", async ({ page }) => {
  for (const guide of eventGuides) {
    await createPublishedFixture(guide.versionId, guide.slug, guide.title);
    await page.goto("/guide/" + guide.slug);
    await expect(page.locator("#prima a")).toHaveCount(2);
    const first = guide.path.options[0];
    if (!("fields" in first)) throw Error(guide.slug);
    await page.locator("#percorso").getByRole("radio", { name: first.choice, exact: true }).check();
    await expect(page.locator("#documenti")).toContainText(first.preparation.title);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), guide.slug).toBe(true);
  }
  await page.goto("/guide?q=come+faccio+la+dis+coll");
  await page.locator('a[href="/guide/dis-coll"]').first().click();
  await expect(page.getByRole("heading", { name: "DIS-COLL per collaboratori" })).toBeVisible();
});

test("@mobile assistente contestuale usa l’edizione pubblicata senza inviare il testo né le spunte", async ({ page }) => {
  const slug = await createPublishedFixture("pv_isee_1", "preparazione-dsu-isee");
  const api = "/api/guide/assistente";
  await page.goto("/guide/" + slug);
  await page.getByRole("radio", { name: "Conti e risparmi" }).check();
  await page.getByRole("radio", { name: "Mi manca un dato" }).check();
  const assistant = page.locator("#assistente");
  await expect(assistant).toContainText("Richiedi l’attestazione alla banca");
  await page.getByRole("checkbox", { name: "Dato da richiedere alla banca" }).check();
  await expect(assistant).toContainText("1 di 4");
  await page.getByText("Fai una domanda ↓").click();
  const query = assistant.getByRole("textbox");
  await query.fill("Di quale anno serve la giacenza media? ProvaPrivata 987654");
  const incoming = page.waitForRequest(req => req.url().endsWith(api));
  await assistant.getByRole("button", { name: "Chiedi", exact: true }).click();
  const body = (await incoming).postDataJSON();
  expect(body).toEqual({ slug, topic: "ricerca", edition: "pv_isee_1", revision: expect.any(String), lookup: { intent: "termini", terms: [expect.any(Number), expect.any(Number)] } });
  await expect(assistant.locator("ol")).toContainText("2024");
  await expect(assistant.locator('ol a[href^="https://www.lavoro.gov.it/"]')).toHaveCount(1);
  await expect(assistant).toContainText("Istruzioni dalla guida pubblicata.");
  await query.fill("Quando scade il passaporto?");
  await query.press("Enter");
  await expect(assistant).toContainText("Non ho trovato un riscontro");
  await expect(assistant.locator("ol")).toHaveCount(0);
  expect((await page.request.post(api, { data: { ...body, revision: "old" } })).status()).toBe(409);
  expect((await page.request.post(api, { data: { ...body, edition: "old" } })).status()).toBe(409);
  expect((await page.request.post(api, { data: { ...body, text: "non ammesso" } })).status()).toBe(400);
  expect((await page.request.post(api, { data: { ...body, lookup: { intent: "termini", terms: [99999] } } })).status()).toBe(400);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("@mobile permesso per famiglia distingue kit, rinnovo e convocazione", async ({ page }) => {
  const slug = await createPublishedFixture("pv_permesso_famiglia_1", "permesso-soggiorno-motivi-familiari", "Permesso di soggiorno per motivi familiari");
  await page.goto("/guide/" + slug);
  const docs = page.locator("#documenti");
  const radio = (name: string) => page.locator("#percorso").getByRole("radio", { name, exact: true });
  const box = (name: RegExp) => docs.getByRole("checkbox", { name });
  await expect(docs.getByRole("link", { name: /INCA Treviso/ })).toHaveAttribute("href", /^https:\/\/www\.cgiltreviso\.it\//);
  await radio("No, preparo i documenti").check();
  await radio("Primo rilascio dopo il ricongiungimento").check();
  await expect(box(/Primo ingresso con visto/)).toBeVisible();
  await expect(box(/Rinnovo · reddito/)).toHaveCount(0);
  await box(/^Passaporto$/).check();
  await radio("Rinnovo").check();
  await expect(box(/Primo ingresso con visto/)).toHaveCount(0);
  await expect(box(/Rinnovo · reddito/)).toBeVisible();
  await expect(box(/^Passaporto$/)).toBeChecked();
  const assistant = page.locator("#assistente");
  await assistant.getByRole("button", { name: "Quali sono le scadenze?" }).click();
  await expect(assistant.locator("ol")).toContainText("60 giorni");
  await expect(assistant.locator("ol")).toContainText("otto giorni lavorativi");
  await assistant.getByRole("textbox").fill("Quali documenti servono?");
  await assistant.getByRole("textbox").press("Enter");
  await expect(assistant.getByText("Controlla la checklist completa")).toBeVisible();
  await radio("Sì, ho la ricevuta").check();
  await expect(box(/Fototessere/)).toBeVisible();
  await expect(box(/Marca da bollo/)).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("@mobile permessi · dal tema alle cinque checklist personalizzate e alla ripresa", async ({ page }) => {
  test.setTimeout(90000);
  const email = uniqueEmail("permessi");
  await register(page, email);
  await login(page, email);
  await expect(page).toHaveURL(/\/dashboard/);
  for (const guide of permitGuides) await createPublishedFixture(guide.versionId, guide.slug, guide.title);
  for (const guide of permitGuides) {
    await page.goto("/guide/temi/permessi-e-cittadinanza");
    await page.locator('main a[href="/guide/' + guide.slug + '"]').click();
    const radio = (name: string) => page.locator("#percorso").getByRole("radio", { name, exact: true });
    const check = (name: string) => page.locator("#documenti").getByRole("checkbox", { name, exact: true });
    const [first, branch] = guide.path.options;
    if (!("fields" in first) || !("options" in branch)) throw Error(guide.slug);
    await radio(first.choice).check();
    await check("Passaporto e codice fiscale").check();
    await expect(check(first.preparation.title)).toBeVisible();
    await radio(branch.choice).check();
    await radio(branch.options[1].choice).check();
    await expect(check(first.preparation.title)).toHaveCount(0);
    await expect(check("Passaporto e codice fiscale")).toBeChecked();
    const hidden = branch.options[1].preparation.other!;
    for (const title of hidden) await expect(check(title)).toHaveCount(0);
    const assistant = page.locator("#assistente");
    await assistant.getByRole("textbox").fill("Quali documenti servono?");
    await assistant.getByRole("textbox").press("Enter");
    await expect(assistant.locator("ol li")).toHaveCount(3);
    for (const title of hidden) await expect(assistant.locator("ol")).not.toContainText(title);
    await page.getByRole("button", { name: "Salva la lista nell’account" }).click();
    await expect(page.getByText("Lista salvata nell’account.")).toBeVisible();
    await page.reload();
    await expect(radio(branch.options[1].choice)).toBeChecked();
    await expect(check("Passaporto e codice fiscale")).toBeChecked();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), guide.slug).toBe(true);
  }
  await page.goto("/dashboard");
  for (const guide of permitGuides) await expect(page.locator("#lista-" + guide.versionId + "-guide")).toBeVisible();
});

test("@mobile fase 40 · priorità CAF, anni separati, esito salvato e riapertura", async ({ page }) => {
  const slug = await createPublishedFixture("pv_isee_1", "preparazione-dsu-isee");
  await page.setViewportSize({width:320,height:780});
  await page.goto("/guide/"+slug+"?modalita=caf");
  const year=page.locator("#dsu-year");
  const last=await year.locator("option").last().getAttribute("value");
  const first=String(Number(last)-1);
  const balance=page.getByLabel("Saldo al 31 dicembre", {exact:true});
  await balance.selectOption("ready");
  await year.selectOption(first);
  await expect(balance).toHaveValue("pending");
  await balance.selectOption("ask");
  await year.selectOption(last!);
  await expect(balance).toHaveValue("pending");
  await page.getByRole("button",{name:"Affitto",exact:true}).click();
  await page.getByRole("button",{name:"Conti e carte"}).click();
  await expect(page.locator("#documenti button[aria-pressed=true]")).toHaveCount(2);
  await expect(page.locator("#documenti select")).toHaveCount(7);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.emulateMedia({media:"print"});
  await expect(page.locator("#promemoria")).toContainText("Anno di riferimento "+(Number(last)-2));
  await page.emulateMedia({media:"screen"});
  await year.selectOption(first);
  await expect(balance).toHaveValue("ask");
  await year.selectOption("");
  await expect(balance).toHaveValue("ready");
  const email=uniqueEmail("guida40");
  await register(page,email);
  await login(page,email);
  await expect(page).toHaveURL(/dashboard/);
  await page.goto("/guide/"+slug+"?modalita=caf");
  await year.selectOption(last!);
  await balance.selectOption("ready");
  await page.getByRole("button",{name:"Attendo una risposta"}).click();
  await page.getByRole("button",{name:"Salva la lista nell’account"}).click();
  await expect(page.getByText("Lista salvata nell’account.")).toBeVisible();
  await page.goto("/dashboard");
  await expect(page.locator("#checklist")).toContainText("Attendo una risposta");
  await page.getByRole("link",{name:"Rivedi esito"}).click();
  await expect(year).toHaveValue(last!);
  await expect(balance).toHaveValue("ready");
  page.once("dialog", dialog=>dialog.dismiss());
  await year.selectOption(first);
  await expect(year).toHaveValue(last!);
  await page.getByRole("button",{name:"Ho concluso",exact:true}).click();
  await page.getByRole("button",{name:"Salva modifiche"}).click();
  await expect(page.getByText("Lista salvata nell’account.")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button",{name:"Ho concluso",exact:true})).toHaveAttribute("aria-pressed","true");
});

test("@mobile fase 44 · liste CAF indipendenti e spostamento protetto in famiglia", async ({ page }) => {
  const slug = await createPublishedFixture("pv_isee_1", "preparazione-dsu-isee");
  test.setTimeout(45000);
  const email = uniqueEmail("famiglia");
  await register(page, email);
  await login(page, email);
  await expect(page).toHaveURL(/\/dashboard/);
  await page.getByRole("link", { name: "Famiglia →", exact: true }).click();
  await page.getByRole("button", { name: "+ Nuovo profilo" }).click();
  await page.getByLabel("Nome profilo").fill("Giulia");
  await page.getByRole("button", { name: "Crea", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Giulia" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const owner = await prisma.user.findUniqueOrThrow({ where: { email }, include: { profiles: true } });
  const member = owner.profiles.find(p => p.label === "Giulia")!;
  const main = owner.profiles.find(p => p.isDefault)!;
  await page.goto("/guide/" + slug + "?modalita=caf");
  const save = async (choice: string) => {
    await page.getByLabel("Giacenza media").selectOption(choice);
    await page.getByRole("button", { name: "Salva la lista nell’account" }).click();
    await expect(page.getByText("Lista salvata nell’account.")).toBeVisible();
  };
  await save("missing");
  await page.goto("/dashboard");
  const card = page.locator("#lista-pv_isee_1-caf");
  const due = beforeDeadline(todayInRome(), -3);
  await card.getByRole("button", { name: "Aggiungi scadenza o promemoria" }).click();
  await card.getByLabel("Scadenza", { exact: true }).fill(due);
  await card.getByRole("button", { name: "Salva date" }).click();
  await expect(card.getByRole("button", { name: "Modifica date" })).toBeVisible();
  await card.getByText("Sposta la lista").click();
  await card.getByLabel("Profilo di destinazione").selectOption(member.id);
  await card.getByRole("button", { name: "Sposta", exact: true }).click();
  const moved = page.locator("#lista-pv_isee_1-caf-" + member.id);
  await expect(moved).toContainText("Giulia");
  await expect(moved.locator('time[datetime="' + due + '"]')).toBeVisible();
  await expect(card).toHaveCount(0);
  expect((await page.request.delete("/api/profiles/" + member.id)).status()).toBe(409);
  await page.goto("/guide/" + slug + "?modalita=caf&profilo=" + member.id);
  await expect(page.getByLabel("Giacenza media")).toHaveValue("missing");
  await page.getByRole("combobox", { name: "Lista per", exact: true }).selectOption(main.id);
  await expect(page).toHaveURL(/modalita=caf$/);
  await save("ready");
  await page.goto("/dashboard");
  await expect(card).toBeVisible();
  await expect(moved).toBeVisible();
  const row = await prisma.savedChecklist.findFirstOrThrow({where:{profileId:member.id}});
  const transfer = (moveTo: string) => page.request.patch("/api/pratiche/checklists", {
    headers: { "x-checklist-account": owner.id },
    data: { slug, edition: row.edition, mode: row.mode, revision: row.revision, profileId:member.id, moveTo },
  });
  expect((await transfer(main.id)).status()).toBe(409);
  expect((await transfer("non-autorizzato")).status()).toBe(403);
  await page.getByLabel("Filtra per profilo").selectOption(member.id);
  await expect(page).toHaveURL("/dashboard?profilo=" + member.id);
  await expect(card).toHaveCount(0);
  await expect(moved).toContainText("Giacenza media");
  await expect(page.getByRole("link", { name: "Apri l’archivio" })).toHaveAttribute("href", "/dashboard/documenti?profilo=" + member.id);
  await page.goto("/dashboard/risparmi?profilo=" + member.id);
  await expect(page.getByLabel("Filtra per profilo")).toHaveValue(member.id);
  const practice = await createPublishedFixture();
  await page.goto("/pratiche/" + practice + "?profilo=" + member.id);
  await expect(page.locator("#practice-profile")).toHaveValue(member.id);
  await page.getByRole("button", { name: "Avvia la checklist" }).click();
  await expect(page).toHaveURL(/\/pratiche\/caso\//);
  await page.goto("/dashboard?profilo=" + member.id);
  const activity = page.getByRole("article", { name: "Pratica da riprendere" });
  await expect(activity).toContainText("Giulia");
  await page.getByLabel("Filtra per profilo").selectOption(main.id);
  await expect(page).toHaveURL("/dashboard?profilo=" + main.id);
  await expect(activity).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Scadenze e promemoria" })).toHaveCount(0);
});
