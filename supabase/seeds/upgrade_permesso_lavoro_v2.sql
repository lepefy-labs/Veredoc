-- Solo per database con la prima edizione lavoro già pubblicata (6855483).
DO $upgrade$
DECLARE
  prev text := 'pv_permesso_soggiorno_lavoro_1';
  next_id text := 'pv_permesso_soggiorno_lavoro_2';
  flow jsonb;
BEGIN
  SELECT definition INTO STRICT flow FROM "ProcedureVersion"
    WHERE id=prev AND status='PUBLISHED' AND version=1 FOR UPDATE;
  IF flow #>> '{questions,0,options,0,label}' IS DISTINCT FROM 'In proprio'
    OR (SELECT count(*) FROM jsonb_array_elements(flow->'steps') s WHERE s ? 'when') <> 6
    THEN RAISE EXCEPTION 'Edizione lavoro inattesa'; END IF;
  SELECT jsonb_set(flow, '{steps}', jsonb_agg(
    CASE s #>> '{when,equals}'
      WHEN 'caso_0' THEN jsonb_set(s,'{when,equals}','"caso_1"')
      WHEN 'caso_1' THEN jsonb_set(s,'{when,equals}','"caso_2"')
      WHEN 'caso_2' THEN jsonb_set(s,'{when,equals}','"caso_0"')
      ELSE s END ORDER BY n))
    INTO flow FROM jsonb_array_elements(flow->'steps') WITH ORDINALITY AS steps(s,n);
  INSERT INTO "ProcedureVersion" (id,"procedureId",version,definition,status)
    SELECT next_id,"procedureId",2,flow,'DRAFT' FROM "ProcedureVersion" WHERE id=prev;
  INSERT INTO "ProcedureCitation" (id,"procedureVersionId","sourceId","revisionId","instructionIds")
    SELECT replace(id,prev,next_id),next_id,"sourceId","revisionId","instructionIds"
    FROM "ProcedureCitation" WHERE "procedureVersionId"=prev;
  UPDATE "ProcedureVersion" SET status='RETIRED' WHERE id=prev;
  UPDATE "ProcedureVersion" SET status='PUBLISHED',"approvedAt"=now(),"effectiveAt"=now() WHERE id=next_id;
  INSERT INTO "KnowledgeAudit" (id,"entityType","entityId",action,metadata) VALUES
    ('retire_'||prev,'PROCEDURE_VERSION',prev,'RETIRED',jsonb_build_object('replacement',next_id)),
    ('audit_'||next_id,'PROCEDURE_VERSION',next_id,'PUBLISHED',jsonb_build_object('reason','Correzione documenti per tipo di lavoro','executedBy','Codex'));
END;
$upgrade$;
