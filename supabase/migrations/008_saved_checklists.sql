-- Salvataggi facoltativi delle guide, accessibili solo dal backend.
BEGIN;
SET LOCAL lock_timeout = '5s';
CREATE TABLE IF NOT EXISTS public."SavedChecklist" (
  "userId" text NOT NULL REFERENCES public."User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "edition" text NOT NULL,
  "mode" text NOT NULL CHECK ("mode" IN ('guide', 'caf')),
  "slug" text NOT NULL,
  "state" jsonb NOT NULL,
  "revision" text NOT NULL,
  "updatedAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SavedChecklist_pkey" PRIMARY KEY ("userId", "edition", "mode")
);
ALTER TABLE public."SavedChecklist" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."SavedChecklist" FROM PUBLIC;
DO $$
DECLARE role_name text;
BEGIN
  FOR role_name IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated')
  LOOP
    EXECUTE format('REVOKE ALL ON public."SavedChecklist" FROM %I', role_name);
  END LOOP;
END
$$;
COMMIT;
