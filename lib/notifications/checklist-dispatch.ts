import { Prisma } from "@prisma/client";
import type { EmailSendResult, TransactionalEmail } from "../email.ts";
import { checklistMessage } from "./checklist-email.ts";
import {
  AMBIGUOUS_RETRY_WINDOW_MS, MAX_NOTIFICATION_ATTEMPTS, NOTIFICATION_LEASE_SECONDS, backoffSeconds,
} from "./dispatcher-core.ts";
import { getAppBaseUrl, isDeliverableEmail } from "./config.ts";

export type DailyClaim = {
  userId: string; email: string; week: number; deadlines: number; reminders: number;
  dispatchId: string; attempts: number; alreadyUncertain: boolean;
};

// Claim only the rows we can send immediately. The current schedule, address,
// verification and preferences are read together. There is no queue of stale dates.
export function claimChecklistEmails(now: Date, limit: number) {
  return Prisma.sql`
    WITH clock AS (
      SELECT t, (t AT TIME ZONE 'Europe/Rome')::date AS local_date, to_char(t AT TIME ZONE 'Europe/Rome', 'YYYY-MM-DD') AS day,
             extract(hour FROM t AT TIME ZONE 'Europe/Rome') AS hour
      FROM (SELECT ${now.toISOString()}::timestamptz AS t) instant
    ), candidates AS (
      SELECT p."userId", u.email, clock.day, clock.t, counts.*,
        p."dispatchDay" IS DISTINCT FROM clock.day AS fresh
      FROM "ChecklistEmail" p CROSS JOIN clock
      JOIN "AccountState" a ON a."userId" = p."userId" AND a."emailVerifiedAt" IS NOT NULL
      JOIN "User" u ON u.id = p."userId"
      CROSS JOIN LATERAL (
        SELECT count(*) FILTER (WHERE p.deadlines AND category = 'due' AND day_value = clock.day)::int AS deadlines,
               count(*) FILTER (WHERE p.reminders AND category = 'remind' AND day_value = clock.day)::int AS reminders,
               count(*) FILTER (WHERE p.weekly AND extract(isodow FROM clock.local_date) = 1
                 AND day_value BETWEEN clock.day AND to_char(clock.local_date + 6, 'YYYY-MM-DD'))::int AS week
        FROM (
          SELECT s.state->'schedule' AS dates FROM "SavedChecklist" s WHERE s."userId" = p."userId"
          UNION ALL
          SELECT d.agenda FROM "Document" d WHERE p.documents AND d."userId" = p."userId"
            AND d.status = 'DONE' AND d."deletedAt" IS NULL AND d.agenda IS NOT NULL
        ) entries
        CROSS JOIN LATERAL (VALUES ('due', dates->>'due'), ('remind', dates->>'remind')) v(category, day_value)
        WHERE dates->>'done' IS DISTINCT FROM 'true'
      ) counts
      WHERE (p.deadlines OR p.reminders OR p.weekly) AND p.hour <= clock.hour
        AND (counts.week > 0 OR counts.deadlines > 0 OR counts.reminders > 0)
        AND (p."dispatchDay" IS DISTINCT FROM clock.day OR (
          p."nextTryAt" <= clock.t AND p.attempts < ${MAX_NOTIFICATION_ATTEMPTS}
          AND (p."uncertainSince" IS NULL OR p."uncertainSince" > clock.t - ${AMBIGUOUS_RETRY_WINDOW_MS} * interval '1 millisecond')
        ))
      ORDER BY p."uncertainSince" DESC NULLS LAST, p.hour, p."userId"
      LIMIT ${limit} FOR UPDATE OF p SKIP LOCKED
    )
    UPDATE "ChecklistEmail" p SET
      "dispatchDay" = c.day,
      "dispatchId" = CASE WHEN c.fresh THEN gen_random_uuid()::text ELSE p."dispatchId" END,
      attempts = CASE WHEN c.fresh THEN 1 ELSE p.attempts + 1 END,
      "nextTryAt" = c.t + make_interval(secs => ${NOTIFICATION_LEASE_SECONDS}),
      "uncertainSince" = CASE WHEN c.fresh THEN c.t ELSE coalesce(p."uncertainSince", c.t) END
    FROM candidates c WHERE p."userId" = c."userId"
    RETURNING p."userId", c.email, c.week, c.deadlines, c.reminders, p."dispatchId", p.attempts,
              p."uncertainSince" < c.t AS "alreadyUncertain"`;
}

export function finishChecklistEmail(row: DailyClaim, result: EmailSendResult, now: Date) {
  const ambiguous = !result.ok && (row.alreadyUncertain || result.kind === "ambiguous");
  const retry = !result.ok && row.attempts < MAX_NOTIFICATION_ATTEMPTS &&
    (result.kind === "rate_limited" || result.kind === "auth" || result.kind === "ambiguous");
  const next = retry ? new Date(now.getTime() + backoffSeconds(row.attempts) * 1000).toISOString() : null;
  return Prisma.sql`
    UPDATE "ChecklistEmail" SET
      "lastSentAt" = CASE WHEN ${result.ok} THEN ${now.toISOString()}::timestamptz ELSE "lastSentAt" END,
      "nextTryAt" = ${next}::timestamptz,
      "uncertainSince" = CASE WHEN ${ambiguous} THEN "uncertainSince" ELSE NULL END
    WHERE "userId" = ${row.userId} AND "dispatchId" = ${row.dispatchId} AND attempts = ${row.attempts}
      AND "nextTryAt" IS NOT NULL`;
}

type Dependencies = {
  claim: (query: Prisma.Sql) => Promise<DailyClaim[]>;
  finish: (query: Prisma.Sql) => Promise<number>;
  send: (email: TransactionalEmail) => Promise<EmailSendResult>;
  now?: () => Date;
};

export async function dispatchChecklistEmails(deps: Dependencies) {
  const now = deps.now ?? (() => new Date());
  const rows = await deps.claim(claimChecklistEmails(now(), 5));
  const summary = { claimed: rows.length, sent: 0, notSent: 0 };
  await Promise.all(rows.map(async row => {
    try {
      const result: EmailSendResult = isDeliverableEmail(row.email)
        ? await deps.send(checklistMessage(getAppBaseUrl(), row))
        : { ok: false, kind: "rejected", code: "invalid_address" };
      const recorded = await deps.finish(finishChecklistEmail(row, result, now()));
      if (recorded && result.ok) summary.sent++;
      else summary.notSent++;
    } catch {
      // A crashed send remains leased. Never log the recipient or provider response.
      summary.notSent++;
    }
  }));
  return summary;
}
