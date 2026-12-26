import "server-only";
import { prisma } from "@/lib/prisma";
import { sendTransactionalEmail } from "@/lib/email";
import { praticheEnabled } from "@/lib/pratiche/feature";
import { isMissingTableError } from "@/lib/security/rate-limit";
import { isEmailProviderConfigured, isNotificationOutboxEnabled } from "./config";
import { defaultSettings } from "./checklist-email";
import { dispatchChecklistEmails, type DailyClaim } from "./checklist-dispatch";

export function checklistDeliveryEnabled() {
  return praticheEnabled() && isNotificationOutboxEnabled() && isEmailProviderConfigured();
}

export async function checklistEmailSettings(userId: string) {
  try {
    return await prisma.checklistEmail.findUnique({
      where: { userId },
      select: { documents: true, weekly: true, deadlines: true, reminders: true, hour: true, revision: true },
    }) ?? defaultSettings;
  } catch (error) {
    if (isMissingTableError(error)) return null;
    throw error;
  }
}

export async function runChecklistEmails() {
  if (!checklistDeliveryEnabled()) return { skipped: true };
  try {
    return await dispatchChecklistEmails({
      claim: query => prisma.$queryRaw<DailyClaim[]>(query),
      finish: query => prisma.$executeRaw(query),
      send: message => sendTransactionalEmail(message),
    });
  } catch (error) {
    if (isMissingTableError(error)) return { skipped: true, reason: "schema_missing" };
    throw error;
  }
}
