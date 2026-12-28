BEGIN;
CREATE TABLE "EditorialGuide" (
 slug text PRIMARY KEY, edition text UNIQUE NOT NULL, linked boolean NOT NULL DEFAULT false,
 revision integer NOT NULL DEFAULT 1, draft jsonb, summary jsonb, live integer,
 "updatedAt" timestamptz NOT NULL DEFAULT now(),
 CHECK ((live IS NULL) = (summary IS NULL))
);
CREATE TABLE "EditorialPublication" (
 slug text NOT NULL REFERENCES "EditorialGuide"(slug), revision integer NOT NULL,
 content jsonb NOT NULL, author text NOT NULL, "publishedAt" timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (slug, revision)
);
ALTER TABLE "EditorialGuide" ADD FOREIGN KEY (slug, live) REFERENCES "EditorialPublication"(slug, revision);
CREATE INDEX "EditorialGuide_recent" ON "EditorialGuide" ("updatedAt" DESC, slug);
ALTER TABLE "EditorialGuide" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "EditorialPublication" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "EditorialGuide","EditorialPublication" FROM PUBLIC;
DO $$ DECLARE r text;
BEGIN
 FOR r IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated') LOOP
   EXECUTE format('REVOKE ALL ON "EditorialGuide", "EditorialPublication" FROM %I',r);
 END LOOP;
END $$;
COMMIT;
