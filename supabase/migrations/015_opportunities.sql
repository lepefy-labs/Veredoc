BEGIN;
SET LOCAL lock_timeout = '5s';
-- CreateTable
CREATE TABLE "ProfileCheckup" (
    "profileId" TEXT NOT NULL,
    "answers" JSONB NOT NULL,
    "results" JSONB NOT NULL,
    "revision" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProfileCheckup_pkey" PRIMARY KEY ("profileId")
);

-- CreateTable
CREATE TABLE "OpportunityPolicy" (
    "id" TEXT NOT NULL,
    "rules" JSONB NOT NULL,
    "revision" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OpportunityPolicy_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "ProfileCheckup" ADD CONSTRAINT "ProfileCheckup_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "AnalysisProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;


ALTER TABLE public."OpportunityPolicy" ADD CHECK (id = 'current' AND jsonb_typeof(rules) = 'object');
ALTER TABLE public."ProfileCheckup" ADD CHECK (jsonb_typeof(answers) = 'array' AND jsonb_typeof(results) = 'object');
ALTER TABLE public."ProfileCheckup" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."OpportunityPolicy" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."ProfileCheckup", public."OpportunityPolicy" FROM PUBLIC;
DO $$
DECLARE role_name text;
BEGIN
  FOR role_name IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated')
  LOOP
    EXECUTE format('REVOKE ALL ON public."ProfileCheckup", public."OpportunityPolicy" FROM %I', role_name);
  END LOOP;
END $$;
COMMIT;
