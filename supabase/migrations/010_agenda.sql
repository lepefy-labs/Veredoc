-- Apply before deploying the agenda. No backfill or new grants.
BEGIN;
ALTER TABLE public."Document" ADD COLUMN IF NOT EXISTS agenda jsonb;
ALTER TABLE public."ChecklistEmail"
  ADD COLUMN IF NOT EXISTS documents boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS weekly boolean NOT NULL DEFAULT false;
COMMIT;
