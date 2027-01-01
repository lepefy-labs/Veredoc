-- Apply once before enabling per-profile lists. Abort rather than guess a missing owner.
BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE public."SavedChecklist" ADD COLUMN "profileId" text;
UPDATE public."SavedChecklist" AS s SET "profileId" = (
  SELECT p.id FROM public."AnalysisProfile" AS p
  WHERE p."userId" = s."userId" AND p."isDefault"
);
ALTER TABLE public."SavedChecklist"
  ALTER COLUMN "profileId" SET NOT NULL,
  DROP CONSTRAINT "SavedChecklist_pkey",
  ADD CONSTRAINT "SavedChecklist_pkey" PRIMARY KEY ("userId", edition, mode, "profileId"),
  ADD CONSTRAINT "SavedChecklist_profileId_fkey" FOREIGN KEY ("profileId")
    REFERENCES public."AnalysisProfile"(id) ON UPDATE CASCADE ON DELETE NO ACTION;
CREATE INDEX "SavedChecklist_profileId_idx" ON public."SavedChecklist"("profileId");
-- Older clients can still create default lists during the rollout.
CREATE FUNCTION public.veredoc_checklist_profile() RETURNS trigger LANGUAGE plpgsql
SET search_path = pg_catalog, public AS $$
BEGIN
  IF NEW."profileId" IS NULL THEN
    SELECT id INTO NEW."profileId" FROM public."AnalysisProfile"
      WHERE "userId" = NEW."userId" AND "isDefault";
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public."AnalysisProfile" WHERE id = NEW."profileId" AND "userId" = NEW."userId") THEN
    RAISE EXCEPTION 'Invalid checklist profile' USING ERRCODE = '23503';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER checklist_profile_owner BEFORE INSERT OR UPDATE OF "profileId","userId"
  ON public."SavedChecklist" FOR EACH ROW EXECUTE FUNCTION public.veredoc_checklist_profile();
COMMIT;
