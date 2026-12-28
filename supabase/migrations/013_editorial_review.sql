-- The existing private RLS tables keep only the latest reading and the publication baseline.
BEGIN;
ALTER TABLE "EditorialSource" ADD COLUMN IF NOT EXISTS excerpt text;
ALTER TABLE "EditorialReference" ADD COLUMN IF NOT EXISTS original text;

CREATE FUNCTION editorial_capture_original() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF TG_TABLE_NAME='EditorialReference' THEN
    SELECT excerpt INTO NEW.original FROM "EditorialSource"
      WHERE id=NEW.source AND digest=NEW.baseline;
  ELSIF NEW.excerpt IS NOT NULL AND (OLD.excerpt IS NULL OR OLD.digest IS DISTINCT FROM NEW.digest) THEN
    UPDATE "EditorialReference" SET original=NEW.excerpt
      WHERE source=NEW.id AND original IS NULL AND coalesce(baseline,NEW."firstDigest")=NEW.digest;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION editorial_capture_original() FROM PUBLIC;
DO $$ DECLARE r text;
BEGIN
  FOR r IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated') LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION editorial_capture_original() FROM %I',r);
  END LOOP;
END $$;
CREATE TRIGGER editorial_original_on_publish BEFORE INSERT ON "EditorialReference"
  FOR EACH ROW EXECUTE FUNCTION editorial_capture_original();
CREATE TRIGGER editorial_original_on_read AFTER UPDATE OF excerpt ON "EditorialSource"
  FOR EACH ROW EXECUTE FUNCTION editorial_capture_original();
COMMIT;
