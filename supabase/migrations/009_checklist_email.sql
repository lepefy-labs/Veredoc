-- Preferenze facoltative e stato dell'ultimo riepilogo. Nessuna copia di email o checklist.
BEGIN;
SET LOCAL lock_timeout = '5s';
CREATE TABLE IF NOT EXISTS public."ChecklistEmail" (
  "userId" text PRIMARY KEY REFERENCES public."User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "deadlines" boolean NOT NULL DEFAULT false,
  "reminders" boolean NOT NULL DEFAULT false,
  "hour" integer NOT NULL DEFAULT 8 CHECK ("hour" IN (8, 13, 18)),
  "revision" text NOT NULL,
  "updatedAt" timestamptz NOT NULL DEFAULT now(),
  "dispatchDay" text,
  "dispatchId" text,
  "attempts" integer NOT NULL DEFAULT 0,
  "nextTryAt" timestamptz,
  "uncertainSince" timestamptz,
  "lastSentAt" timestamptz
);
ALTER TABLE public."ChecklistEmail" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."ChecklistEmail" FROM PUBLIC;
DO $$
DECLARE role_name text;
BEGIN
  FOR role_name IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated')
  LOOP
    EXECUTE format('REVOKE ALL ON public."ChecklistEmail" FROM %I', role_name);
  END LOOP;
END
$$;
COMMIT;
