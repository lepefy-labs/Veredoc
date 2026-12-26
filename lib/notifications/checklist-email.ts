import type { TransactionalEmail } from "../email.ts";

export const deliveryHours = [8, 13, 18];
export type ChecklistEmailSettings = { weekly: boolean; documents: boolean; deadlines: boolean; reminders: boolean; hour: number; revision: string | null };
export const defaultSettings: ChecklistEmailSettings = { weekly: false, documents: false, deadlines: false, reminders: false, hour: 8, revision: null };

export function parseEmailSettings(value: Record<string, unknown>): ChecklistEmailSettings | null {
  const { weekly = false, documents = false, deadlines, reminders, hour, revision } = value;
  if (Object.keys(value).some(key => !Object.hasOwn(defaultSettings, key)) || typeof weekly !== "boolean" || typeof documents !== "boolean" || typeof deadlines !== "boolean" || typeof reminders !== "boolean" ||
    typeof hour !== "number" || !deliveryHours.includes(hour) ||
    (revision !== null && (typeof revision !== "string" || !revision || revision.length > 64))) return null;
  return { weekly, documents, deadlines, reminders, hour, revision };
}

export function checklistMessage(baseUrl: string, input: {
  email: string; dispatchId: string; week?: number; deadlines: number; reminders: number;
}): TransactionalEmail {
  const dashboard = new URL("/dashboard#scadenzario", baseUrl).href;
  const settings = new URL("/account#notifiche", baseUrl).href;
  const counts = [
    input.deadlines && (input.deadlines === 1 ? "1 scadenza" : `${input.deadlines} scadenze`),
    input.reminders && `${input.reminders} promemoria`,
  ].filter(Boolean).join(" e ");
  const heading = [counts && `Oggi hai ${counts}`, input.week && `Da oggi a domenica hai ${input.week} ${input.week === 1 ? "data" : "date"} in agenda`].filter(Boolean).join(". ");
  const detail = "Apri lo scadenzario per vedere cosa preparare e i prossimi passi. Le date sono quelle che hai salvato.";
  return {
    to: input.email,
    idempotencyKey: input.dispatchId,
    subject: "Veredoc · Il tuo scadenzario",
    tags: ["checklist-daily"],
    textContent: `${heading}\n\n${detail}\n\nApri lo scadenzario\n${dashboard}\n\nModifica o disattiva questi avvisi\n${settings}`,
    htmlContent: `<!doctype html><html lang="it"><body style="font-family:Arial,sans-serif;color:#0f172a">
      <div style="max-width:540px;margin:auto;padding:24px">
      <strong style="color:#1b4fd8">Veredoc</strong><h1 style="font-size:23px">${heading}</h1>
      <p style="line-height:1.55">${detail}</p>
      <a style="display:inline-block;background:#1b4fd8;color:white;border-radius:8px;padding:14px 18px;font-weight:bold" href="${dashboard}">Apri lo scadenzario</a>
      <p style="margin-top:32px;font-size:14px">Hai attivato le email dello scadenzario sul tuo account.
      <a href="${settings}">Modifica o disattiva questi avvisi</a></p></div></body></html>`,
  };
}
