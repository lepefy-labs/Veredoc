BEGIN;
SET LOCAL lock_timeout='5s';

CREATE TABLE IF NOT EXISTS "EditorialSource" (
  id text PRIMARY KEY, url text NOT NULL,
  digest text, "firstDigest" text, format text,
  "checkedAt" timestamptz, "successAt" timestamptz, "changedAt" timestamptz,
  "nextCheck" timestamptz NOT NULL DEFAULT now(),
  lease text, failures integer NOT NULL DEFAULT 0,
  error text, status integer,
  CHECK (failures >= 0)
);
CREATE INDEX IF NOT EXISTS "EditorialSource_due" ON "EditorialSource" ("nextCheck",id);
CREATE TABLE IF NOT EXISTS "EditorialReference" (
  module text NOT NULL, slug text NOT NULL, source text NOT NULL REFERENCES "EditorialSource"(id),
  label text NOT NULL, baseline text,
  PRIMARY KEY(module,slug,source),
  FOREIGN KEY(module,slug) REFERENCES "EditorialEntry"(module,slug) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "EditorialReference_source" ON "EditorialReference"(source);
ALTER TABLE "EditorialSource" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "EditorialReference" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "EditorialSource","EditorialReference" FROM PUBLIC;
DO $$ DECLARE r text;
BEGIN
  FOR r IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated') LOOP
    EXECUTE format('REVOKE ALL ON "EditorialSource","EditorialReference" FROM %I',r);
  END LOOP;
END $$;

-- Only the current public version contributes links. Multiple fragments of one URL share a fetch.
CREATE FUNCTION editorial_index_links(m text,s text,v integer) RETURNS void
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE body jsonb; ref record; key text;
BEGIN
  DELETE FROM "EditorialReference" WHERE module=m AND slug=s;
  IF v IS NULL THEN RETURN; END IF;
  SELECT content INTO STRICT body FROM "EditorialPublication" WHERE module=m AND slug=s AND revision=v;
  FOR ref IN
    SELECT split_part(trim(x->>'href'),'#',1) AS url,min(nullif(trim(x->>'label'),'')) AS label
    FROM jsonb_path_query(body,'strict $.** ? (@.type() == "object")') x
    WHERE jsonb_typeof(x->'href')='string' AND trim(x->>'href')<>''
    GROUP BY 1 ORDER BY 1
  LOOP
    key:=encode(sha256(convert_to(ref.url,'UTF8')),'hex');
    INSERT INTO "EditorialSource"(id,url) VALUES(key,ref.url) ON CONFLICT DO NOTHING;
    INSERT INTO "EditorialReference"(module,slug,source,label,baseline)
      SELECT m,s,id,coalesce(ref.label,ref.url),digest FROM "EditorialSource" WHERE id=key;
  END LOOP;
END $$;
REVOKE ALL ON FUNCTION editorial_index_links(text,text,integer) FROM PUBLIC;
CREATE FUNCTION editorial_live_changed() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF TG_OP='INSERT' OR OLD.live IS DISTINCT FROM NEW.live THEN
    PERFORM editorial_index_links(NEW.module,NEW.slug,NEW.live);
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION editorial_live_changed() FROM PUBLIC;
DO $$ DECLARE r text;
BEGIN
  FOR r IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated') LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION editorial_index_links(text,text,integer),editorial_live_changed() FROM %I',r);
  END LOOP;
END $$;
CREATE TRIGGER editorial_refresh_links AFTER INSERT OR UPDATE OF live ON "EditorialEntry"
  FOR EACH ROW EXECUTE FUNCTION editorial_live_changed();
SELECT editorial_index_links(module,slug,live) FROM "EditorialEntry" WHERE live IS NOT NULL;
COMMIT;
