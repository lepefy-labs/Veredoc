// Constant SQL with bound parameters, also executed against PGlite in regression tests.
export const claimSources = `
WITH due AS (
  SELECT id FROM "EditorialSource" s
  WHERE "nextCheck"<=now() AND EXISTS(SELECT FROM "EditorialReference" r WHERE r.source=s.id)
  ORDER BY "nextCheck",id LIMIT 8 FOR UPDATE SKIP LOCKED
)
UPDATE "EditorialSource" s SET lease=$1,"nextCheck"=now()+interval '3 minutes'
FROM due WHERE due.id=s.id RETURNING s.id,s.url`;

export const completeSource = `
UPDATE "EditorialSource" SET
  excerpt=CASE WHEN $5::text IS NULL THEN excerpt WHEN digest=$5 THEN coalesce($7,excerpt) ELSE $7 END,
  "checkedAt"=now(), lease=NULL, status=$3::integer, error=$4,
  "successAt"=CASE WHEN $5::text IS NULL THEN "successAt" ELSE now() END,
  "changedAt"=CASE WHEN digest IS NOT NULL AND $5::text IS NOT NULL AND digest<>$5 THEN now() ELSE "changedAt" END,
  "firstDigest"=coalesce("firstDigest",$5),digest=coalesce($5,digest),format=coalesce($6,format),
  failures=CASE WHEN $5::text IS NULL THEN failures+1 ELSE 0 END,
  "nextCheck"=now()+CASE
    WHEN $5::text IS NOT NULL THEN interval '24 hours'
    WHEN $4 IN ('blocked','address') THEN interval '7 days'
    WHEN failures=0 THEN interval '1 hour'
    WHEN failures=1 THEN interval '6 hours'
    ELSE interval '24 hours' END
WHERE id=$1 AND lease=$2 AND "nextCheck">now()`;

// Severity is per publication. A successful download is not an editorial review.
export const dashboardSql = `
WITH coverage AS (
 SELECT g.module,g.slug,g.summary->>'title' title,g.summary->>'reviewedOn' reviewed,
   count(s.id)::int total, count(*) FILTER(WHERE s.error IS NOT NULL)::int errors,
   count(*) FILTER(WHERE s.digest IS DISTINCT FROM coalesce(r.baseline,s."firstDigest"))::int changes,
   count(*) FILTER(WHERE s.id IS NOT NULL AND s."checkedAt" IS NULL)::int pending,
   bool_or(s.status IN (404,410) OR s.failures>=3) critical,
   min(s."successAt") oldest, max(s."checkedAt") latest
 FROM "EditorialEntry" g
 LEFT JOIN "EditorialReference" r ON r.module=g.module AND r.slug=g.slug
 LEFT JOIN "EditorialSource" s ON s.id=r.source
 WHERE g.live IS NOT NULL AND g.module=ANY($1::text[])
 GROUP BY g.module,g.slug
), graded AS (
 SELECT *, CASE
   WHEN critical THEN 1
   WHEN changes>0 THEN 2
   WHEN total=0 OR errors>0 OR reviewed IS NULL OR reviewed < to_char(current_date-90,'YYYY-MM-DD')
     OR oldest<now()-interval '48 hours' THEN 3
   WHEN pending>0 THEN 4
   ELSE 5 END AS severity
 FROM coverage
), page AS (
 SELECT * FROM graded WHERE ($2::integer=0 OR severity=$2)
   AND ($3::text='' OR strpos(lower(title||' '||slug),lower($3))>0)
 ORDER BY severity,reviewed NULLS FIRST,module,slug LIMIT 20 OFFSET $4::integer
)
SELECT (SELECT coalesce(jsonb_object_agg(severity,n),'{}') FROM (SELECT severity,count(*) n FROM graded GROUP BY severity) t) counts,
 (SELECT max(latest) FROM graded) latest,
 (SELECT count(DISTINCT source)::int FROM "EditorialReference" WHERE module=ANY($1::text[])) origins,
 (SELECT count(*)::int FROM "EditorialSource" s WHERE s."nextCheck"<=now()
    AND EXISTS (SELECT FROM "EditorialReference" r WHERE r.module=ANY($1::text[]) AND r.source=s.id)) due,
 (SELECT count(*)::int FROM graded WHERE ($2::integer=0 OR severity=$2) AND ($3::text='' OR strpos(lower(title||' '||slug),lower($3))>0)) matches,
 coalesce(jsonb_agg(to_jsonb(page)||jsonb_build_object('links',coalesce((
   SELECT jsonb_agg(jsonb_build_object('label',r.label,'url',s.url,'status',s.status,'error',s.error,'format',s.format,
     'checked',s."checkedAt",'changedAt',s."changedAt",'next',s."nextCheck",'failures',s.failures,
     'changed',s.digest IS DISTINCT FROM coalesce(r.baseline,s."firstDigest"))
     ORDER BY (s.error IS NOT NULL) DESC,(s.digest IS DISTINCT FROM coalesce(r.baseline,s."firstDigest")) DESC,r.label)
   FROM "EditorialReference" r JOIN "EditorialSource" s ON s.id=r.source
   WHERE r.module=page.module AND r.slug=page.slug
 ),'[]')) ORDER BY severity,reviewed NULLS FIRST,module,slug),'[]') AS items FROM page`;
