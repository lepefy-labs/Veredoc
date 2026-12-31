import { expect, test } from "@playwright/test";
import { PDFDocument, rgb } from "pdf-lib";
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
  const document = await PDFDocument.create();
  for (const color of [rgb(1, 0, 0), rgb(0, 0, 1)]) {
    const sheet = document.addPage([300, 400]);
    sheet.drawRectangle({ x: 0, y: 0, width: 300, height: 400, color });
  }
  const pdf = { name: "cedolino.pdf", mimeType: "application/pdf", buffer: Buffer.from(await document.save()) };
  await input.setInputFiles(pdf);
  await input.setInputFiles({ ...pdf, buffer: Buffer.alloc(0) });
  await expect(review).toBeDisabled();
  await input.setInputFiles(pdf);
  await review.click();
  await expect(page.getByText("cedolino.pdf", { exact: true })).toBeVisible();
  const submit = page.getByRole("button", { name: "Invia e analizza" });
  const preview = page.getByRole("region", { name: "Anteprima del documento" });
  await expect(preview.getByRole("img", { name: "Pagina 1 di 2" })).toBeVisible();
  const pixel = () => preview.locator("canvas").evaluate((node: HTMLCanvasElement) =>
    Array.from(node.getContext("2d")!.getImageData(10, 10, 1, 1).data));
  expect(await pixel()).toEqual([255, 0, 0, 255]);
  await preview.getByRole("button", { name: "Pagina successiva" }).click();
  await expect(preview.getByRole("img", { name: "Pagina 2 di 2" })).toBeVisible();
  expect(await pixel()).toEqual([0, 0, 255, 255]);
  await preview.getByRole("button", { name: "Ingrandisci" }).click();
  await expect(preview.locator("canvas")).toHaveJSProperty("offsetWidth", (await preview.locator("canvas").evaluate((el) => el.parentElement!.clientWidth)) * 2);
  await preview.getByRole("button", { name: "Adatta" }).click();
  await preview.getByRole("button", { name: "Pagina precedente" }).click();
  await expect(submit).toBeEnabled();
  expect(await pixel()).toEqual([255, 0, 0, 255]);
  expect(uploads).toBe(0);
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
  const savings = page.getByRole("region", { name: "Risparmio intelligente" });
  await expect(savings.getByText("Stima sospesa")).toBeVisible();
  await expect(savings.getByText(/consumi, prezzo unitario e quota fissa/)).toBeVisible();
  await expect(savings.getByRole("link", { name: "Controlla i dati" })).toHaveAttribute("href", "#controllo-dati");
  await expect(page.getByText(/Risparmio (stimato|potenziale)|€ al mese/)).toHaveCount(0);
});

test("@mobile un PDF illeggibile blocca l’invio e si può sostituire con una foto", async ({ page }) => {
  const email = uniqueEmail("bad-file");
  await register(page, email);
  await login(page, email);
  await expect(page).toHaveURL(/\/dashboard$/);
  let uploads = 0;
  await page.route("**/api/documents/upload", (route) => {
    uploads++;
    return route.abort();
  });
  await page.goto("/analyze");
  const input = page.locator('input[type="file"]').first();
  const photo = await page.getByRole("heading", { name: "Scegli il documento" }).screenshot();
  const review = page.getByRole("button", { name: "Rivedi prima di inviare" });
  const submit = page.getByRole("button", { name: "Invia e analizza" });
  await input.setInputFiles({ name: "rotto.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-broken") });
  await review.click();
  const error = page.getByRole("alert").filter({ hasText: "Anteprima non disponibile" });
  await expect(error).toBeVisible();
  await expect(submit).toBeDisabled();
  await page.getByRole("button", { name: "Riprova anteprima" }).click();
  await expect(error).toBeVisible();
  await expect(submit).toBeDisabled();
  await page.getByRole("button", { name: "Cambia file o profilo" }).click();
  await input.setInputFiles({ name: "foto.png", mimeType: "image/png", buffer: photo });
  await review.click();
  await expect(page.getByRole("img", { name: "Fotografia" })).toBeVisible();
  await expect(submit).toBeEnabled();
  expect(uploads).toBe(0);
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
  const bounds = await canvas.boundingBox();
  await canvas.dragTo(canvas, { sourcePosition: { x: 10, y: 5 }, targetPosition: { x: 120, y: 18 } });
  await page.getByRole("button", { name: "Rivedi il documento" }).click();
  await expect(page.getByText(/aree coperte manualmente 1/)).toBeVisible();
  const copy = page.getByRole("region", { name: "Anteprima del documento" }).locator("canvas");
  await expect(copy).toBeVisible();
  const covered = await copy.evaluate((el: HTMLCanvasElement, point) =>
    Array.from(el.getContext("2d")!.getImageData(el.width * point.x, el.height * point.y, 1, 1).data),
    { x: 60 / bounds!.width, y: 10 / bounds!.height });
  expect(covered).toEqual([0, 0, 0, 255]);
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
test("@mobile correzioni dell’utente, conflitti, ricalcolo e aggiornamento offerte", async ({ page }) => {
  const email = uniqueEmail("review");
  await register(page, email);
  const account = await prisma.user.findUniqueOrThrow({ where: { email }, include: { profiles: true } });
  const owner = { userId: account.id, profileId: account.profiles[0].id };
  const raw = { tipo: "luce", fornitore: "Energia", periodo: "04/2026", importo_totale: null,
    materia_energia: { totale_eur: 20 }, voci_dettaglio: [] };
  const doc = await prisma.document.create({ data: {
    ...owner, status: "DONE", type: "BOLLETTA_LUCE", fileName: "luce.pdf", analysis: raw, rawExtracted: raw,
  } });
  const endpoint = "/api/documents/" + doc.id;
  await login(page, email);
  await expect(page).toHaveURL(/\/dashboard$/);
  const stale = (await (await page.request.get(endpoint)).json()).updatedAt;
  await page.goto("/analyze?id=" + doc.id);
  const review = page.getByRole("region", { name: "Controllo dei dati" });
  const summary = page.getByRole("region", { name: "Riepilogo del risultato" });
  await expect(summary.getByText("Importo non disponibile")).toBeVisible();
  await expect(review).toContainText("Cerca il totale da pagare");
  await review.getByRole("button", { name: "Controlla Totale da pagare (€)" }).click();
  await expect(review.getByRole("textbox", { name: "Totale da pagare (€)" })).toBeFocused();
  await review.getByText("Leggi alcune righe dal PDF").click();
  await review.getByLabel("Righe del documento").fill("Totale da pagare 86,20 €");
  await review.getByRole("button", { name: /Usa · Totale da pagare/ }).click();
  await review.getByRole("button", { name: "Salva e aggiorna il report" }).click();
  await expect(review).toContainText("Dati modificati da te");
  await expect(summary.getByText("86,20 €", { exact: true })).toBeVisible();
  await expect(review).not.toContainText("Cerca il totale da pagare");
  expect((await page.request.patch(endpoint, { data: { updatedAt: stale, changes: { importo_totale: "10" } } })).status()).toBe(409);
  expect((await page.request.post(endpoint + "/refresh-market")).ok()).toBe(true);
  const saved = await (await page.request.get(endpoint)).json();
  expect(saved.analysis.importo_totale).toBe(86.2);
  expect(saved.rawExtracted.importo_totale).toBeNull();
  expect(saved.analysis.confronto_mercato).toBeNull();
  expect((await page.request.patch(endpoint, { data: { updatedAt: saved.updatedAt, changes: { userId: "x" } } })).status()).toBe(400);

  const pay = { datore_lavoro: "Ditta", competenza: "04/2026", stipendio_netto: 1700, stipendio_lordo: 2000,
    competenze_totali: 2000, trattenute_totali: 500, contributi_inps: 180, irpef: 320, voci: [] };
  const payroll = await prisma.document.create({ data: {
    ...owner, status: "DONE", type: "BUSTA_PAGA", fileName: "paga.pdf", analysis: pay, rawExtracted: pay,
  } });
  const path = "/api/documents/" + payroll.id;
  const before = await (await page.request.get(path)).json();
  expect(before.comparison.reason).toBe("conflict");
  await page.goto("/analyze?id=" + payroll.id);
  await expect(summary.getByText("Da verificare", { exact: true })).toBeVisible();
  await expect(review).toContainText("200,00 € più alto");
  await expect(review).toContainText("Netto calcolato");
  await expect(review).toContainText("1.500,00 €");
  await review.getByRole("button", { name: "Controlla Netto in busta (€)" }).click();
  const net = review.getByRole("textbox", { name: "Netto in busta (€)" });
  await expect(net).toBeFocused();
  await expect(net).toHaveValue("1700");
  await net.fill("1.500,00");
  await review.getByRole("button", { name: "Salva e aggiorna il report" }).click();
  await expect(summary.getByText("Modificato da te", { exact: true })).toBeVisible();
  await expect(review).not.toContainText("Netto calcolato");
  const after = await (await page.request.get(path)).json();
  expect(after.analysis.verifica.metrics.scostamento_quadratura).toBe(0);
  expect(after.rawExtracted.stipendio_netto).toBe(1700);
  expect(after.comparison.reason).toBe("none");
});

test("@mobile un cedolino fotografato con colonne discordanti torna confrontabile dopo la correzione", async ({ page }) => {
  const email = uniqueEmail("columns");
  await register(page, email);
  const account = await prisma.user.findUniqueOrThrow({ where: { email }, include: { profiles: true } });
  const raw = { datore_lavoro: "Ditta", competenza: "04/2026", stipendio_netto: 1091.71, stipendio_lordo: 1085.4,
    competenze_totali: null, trattenute_totali: null, contributi_inps: 99.75, irpef: 0, voci: [],
    campi_ambigui: ["competenze_totali", "trattenute_totali"] };
  const doc = await prisma.document.create({ data: {
    userId: account.id, profileId: account.profiles[0].id, status: "DONE", type: "BUSTA_PAGA",
    fileName: "cedolino.jpg", analysis: raw, rawExtracted: raw,
  } });
  await login(page, email);
  await expect(page).toHaveURL(/\/dashboard$/);
  const endpoint = "/api/documents/" + doc.id;
  expect((await (await page.request.get(endpoint)).json()).comparison.reason).toBe("conflict");
  await page.goto("/analyze?id=" + doc.id);
  const review = page.getByRole("region", { name: "Controllo dei dati" });
  await expect(review).toContainText("Le colonne riportano importi discordanti");
  await expect(review.getByText("Lettura incerta")).toHaveCount(2);
  await expect(review).not.toContainText("Netto calcolato");
  await expect(page.getByText("Da verificare", { exact: true })).toBeVisible();
  await review.getByRole("button", { name: "Controlla e correggi i dati" }).click();
  await review.getByText("Leggi alcune righe dal PDF").click();
  await review.getByLabel("Righe del documento").fill("Trattenute | Competenze\nTotali del mese | 129,19 | 1.220,90");
  await review.getByRole("button", { name: /Usa · Totale competenze/ }).click();
  await review.getByRole("button", { name: /Usa · Totale trattenute/ }).click();
  await review.getByRole("button", { name: "Salva e aggiorna il report" }).click();
  await expect(review).toContainText("Dati modificati da te");
  await expect(review).not.toContainText("Le colonne riportano importi discordanti");
  await expect(page.getByText("Da verificare", { exact: true })).toHaveCount(0);
  const saved = await (await page.request.get(endpoint)).json();
  expect(saved.analysis.competenze_totali).toBe(1220.9);
  expect(saved.analysis.trattenute_totali).toBe(129.19);
  expect(saved.analysis.verifica.metrics.scostamento_quadratura).toBe(0);
  expect(saved.rawExtracted.campi_ambigui).toEqual(raw.campi_ambigui);
  expect(saved.comparison.reason).toBe("none");
});

test("@mobile una scadenza dubbia non diventa una data di pagamento e il totale zero resta visibile", async ({ page }) => {
  const email = uniqueEmail("review-gas");
  await register(page, email);
  await login(page, email);
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.route("**/api/documents/lettura-gas", (route) => route.fulfill({ json: {
    id: "lettura-gas", type: "BOLLETTA_GAS", status: "DONE", updatedAt: "2026-04-04T10:00:00Z",
    analysis: {
      tipo: "gas", periodo: "04/2026", fornitore: "Gas", importo_totale: 0,
      scadenza: "2026-05-05", righe_incomplete: 2, voci_dettaglio: [],
      campi_ambigui: ["scadenza", "materia_energia.quota_fissa_eur"],
    },
  } }));
  await page.goto("/analyze?id=lettura-gas");
  const summary = page.getByRole("region", { name: "Riepilogo del risultato" });
  await expect(summary.getByText("0,00 €", { exact: true })).toBeVisible();
  await expect(summary).not.toContainText("2026-05-05");
  await expect(summary).toContainText("Scadenza da verificare");
  await expect(summary).toContainText("2 voci incomplete escluse");
  await expect(summary).toContainText("Il confronto è sospeso");
  await summary.locator("summary").filter({ hasText: "Dati mancanti" }).click();
  await expect(summary).toContainText("Un dato mancante non equivale a zero");
  await summary.getByRole("button", { name: "Controlla Scadenza" }).click();
  await expect(summary.getByRole("textbox", { name: "Scadenza" })).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("@mobile fase 41 · dal ricalcolo alla decisione senza account", async ({page})=>{
  await page.goto("/analisi?tipo=bolletta");
  await expect(page.getByText(/La rettifica spiega/)).toBeVisible();
  await page.getByRole("button",{name:"Copia la domanda"}).click();
  await expect(page.getByText(/Domanda copiata|Seleziona il testo/)).toBeVisible();
  const panel=page.getByRole("region",{name:"Risparmio intelligente"});
  await expect(panel).toContainText("5,00 € al mese");
  await panel.getByText("Prova con 60 kWh").click();
  await expect(panel).toContainText("Conviene restare");
  await page.getByText("Non riesci a pagare la bolletta?").click();
  await expect(panel).toHaveCount(0);
  await expect(page.getByRole("link",{name:/Verifica se puoi chiedere/})).toBeVisible();
  await page.setViewportSize({width:320,height:760});
  await page.getByText("Torna al confronto").click();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test("@mobile fase 41 · esito salvato, date preservate e conflitto tra sessioni", async ({page})=>{
  const email=uniqueEmail("outcome");
  await register(page,email);
  const account=await prisma.user.findUniqueOrThrow({where:{email},include:{profiles:true}});
  const dates={due:"2030-05-01",remind:"2030-04-30",kind:"document"};
  const doc=await prisma.document.create({data:{userId:account.id,profileId:account.profiles[0].id,
    type:"BUSTA_PAGA",fileName:"test.pdf",status:"DONE",agenda:dates,analysis:{competenza:"04/2026",datore_lavoro:"Prova",stipendio_netto:1500,voci:[]}}});
  await login(page,email);
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto("/analyze?id="+doc.id);
  const pending=page.getByRole("button",{name:"Da approfondire",exact:true});
  await pending.click();
  await expect(pending).toHaveAttribute("aria-pressed","true");
  await page.reload();
  await expect(pending).toHaveAttribute("aria-pressed","true");
  const endpoint="/api/documents/"+doc.id;
  const saved=await (await page.request.get(endpoint)).json();
  expect(saved.agenda).toEqual({...dates,outcome:"pending"});
  expect((await page.request.patch(endpoint,{data:{updatedAt:saved.updatedAt,previous:null,outcome:"fixed"}})).status()).toBe(409);
  expect((await page.request.patch(endpoint,{data:{updatedAt:saved.updatedAt,previous:"pending",outcome:"invalid"}})).status()).toBe(400);
  const [row]=await prisma.$queryRaw<{revision:string}[]>`SELECT xmin::text AS revision FROM "Document" WHERE id=${doc.id}`;
  expect((await page.request.patch("/api/agenda",{headers:{"x-checklist-account":account.id},data:{id:doc.id,revision:row.revision,schedule:null}})).status()).toBe(204);
  expect((await (await page.request.get(endpoint)).json()).agenda).toEqual({outcome:"pending"});
  for (const agenda of ["none","active"]) {
    const response=await page.request.post("/api/documents/search",{data:{query:{agenda}}});
    expect((await response.json()).total).toBe(agenda==="none"?1:0);
  }
  await pending.click();
  await expect(pending).toHaveAttribute("aria-pressed","false");
  await page.getByRole("button",{name:"Chiarito",exact:true}).click();
  await expect(page.getByRole("button",{name:"Chiarito",exact:true})).toHaveAttribute("aria-pressed","true");
});

test("@mobile fase 41 · confronto della vendita nel report e sospensione per dati scaduti",async({page})=>{
  const email=uniqueEmail("saving");
  await register(page,email);
  await login(page,email);
  await expect(page).toHaveURL(/\/dashboard$/);
  let snapshot=new Date().toISOString();
  await page.route("**/api/documents/luce41", route=>route.fulfill({json:{
    id:"luce41",type:"BOLLETTA_LUCE",status:"DONE",comparison:{changes:[],reason:"none"},
    analysis:{fornitore:"Prova",tipo:"luce",importo_totale:86.4,periodo:"04/2026",periodo_giorni:30,
      consumi:{unita:"kWh",valore:180,mensile_stimato:180},voci_dettaglio:[],
      materia_energia:{quota_fissa_mensile_eur:8,quota_variabile_prezzo_kwh:.27},
      confronto_mercato:{offerte:[{provider:"Prova",plan_name:"A",stima_completa:true,prezzo_kwh:.22,quota_fissa_mensile:12,costo_mensile_stimato:51.6,risparmio_mensile:5}],
      offerte_aggiornate_al:snapshot,stima_affidabile:true,prezzo_kwh_attuale:.27,quota_fissa_mensile_attuale:8,kwh_mese_stimati:180,
      costo_materia_mensile_attuale:56.6,percentuale_sopra_media:10}}
  }}));
  await page.goto("/analyze?id=luce41");
  const savings=page.getByRole("region",{name:"Risparmio intelligente"});
  await expect(savings).toContainText("5,00 € al mese");
  await savings.getByText("E se i miei consumi cambiano?").click();
  await expect(savings.getByText("144 kWh",{exact:true})).toBeVisible();
  await page.getByText("Non riesci a pagare la bolletta?").click();
  await expect(page.locator("#confronto-mercato")).toHaveCount(0);
  snapshot="2020-01-01";
  await page.reload();
  await expect(savings).toContainText("Stima sospesa");
  await expect(page.getByText("5,00 € al mese")).toHaveCount(0);
});
