BEGIN;
CREATE TABLE "EditorialEntry" (
 module text NOT NULL, slug text NOT NULL, PRIMARY KEY(module,slug), edition text NOT NULL, UNIQUE(module,edition), linked boolean NOT NULL DEFAULT false,
 revision integer NOT NULL DEFAULT 1, draft jsonb, summary jsonb, live integer,
 "updatedAt" timestamptz NOT NULL DEFAULT now(),
 CHECK ((live IS NULL) = (summary IS NULL))
);
CREATE TABLE "EditorialPublication" (
 module text NOT NULL, slug text NOT NULL, FOREIGN KEY(module,slug) REFERENCES "EditorialEntry"(module,slug), revision integer NOT NULL,
 content jsonb NOT NULL, author text NOT NULL, "publishedAt" timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (module, slug, revision)
);
ALTER TABLE "EditorialEntry" ADD FOREIGN KEY (module, slug, live) REFERENCES "EditorialPublication"(module, slug, revision);
CREATE INDEX "EditorialEntry_recent" ON "EditorialEntry" (module, "updatedAt" DESC, slug);
CREATE TABLE "EditorialAudit" (
 module text NOT NULL, slug text NOT NULL, revision integer NOT NULL,
 action text NOT NULL, actor text NOT NULL, "createdAt" timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(module,slug,revision),
 FOREIGN KEY(module,slug) REFERENCES "EditorialEntry"(module,slug)
);
ALTER TABLE "EditorialAudit" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "EditorialEntry" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "EditorialPublication" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "EditorialEntry","EditorialPublication","EditorialAudit" FROM PUBLIC;
DO $$ DECLARE r text;
BEGIN
 FOR r IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated') LOOP
   EXECUTE format('REVOKE ALL ON "EditorialEntry", "EditorialPublication","EditorialAudit" FROM %I',r);
 END LOOP;
END $$;
COMMIT;
