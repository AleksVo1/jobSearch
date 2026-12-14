-- Isolated owner deployment only, after 0025-0027. Deliberately not run by app startup or Drizzle.
-- No service login, password, owner binding or application grant is installed by this script.
BEGIN;
CREATE ROLE jobsearch_jobicy_write_definer NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;

CREATE TABLE jobsearch_source_stage1.jobicy_writer_binding (
  login_oid oid PRIMARY KEY,
  reader_oid oid NOT NULL UNIQUE REFERENCES jobsearch_source_stage1.jobicy_reader_binding(login_oid),
  configured_owner uuid NOT NULL,
  enabled boolean NOT NULL DEFAULT false,
  minimum_fence bigint NOT NULL DEFAULT 1 CHECK (minimum_fence > 0),
  CHECK (login_oid <> reader_oid)
);
REVOKE ALL ON jobsearch_source_stage1.jobicy_writer_binding FROM PUBLIC;
-- Reusing the reader trigger ensures disabling/rebinding either login invalidates earlier claims.
CREATE TRIGGER jobicy_writer_owner_revision BEFORE INSERT OR UPDATE ON jobsearch_source_stage1.jobicy_writer_binding
FOR EACH ROW EXECUTE FUNCTION jobsearch_source_stage1.set_jobicy_reader_fence();

-- All nested invokers must resolve the trusted schema before pg_temp, including on first use.
ALTER FUNCTION jobsearch_source_stage1.valid_scope(text,text,text,integer) SET search_path = pg_catalog, jobsearch_source_stage1, pg_temp;
ALTER FUNCTION jobsearch_source_stage1.valid_jobs(text,jsonb) SET search_path = pg_catalog, jobsearch_source_stage1, pg_temp;
ALTER FUNCTION jobsearch_source_stage1.valid_jobicy_detail_blocks(jsonb) SET search_path = pg_catalog, jobsearch_source_stage1, pg_temp;
ALTER FUNCTION jobsearch_source_stage1.claim(text,text,text,integer) SET search_path = pg_catalog, jobsearch_source_stage1, pg_temp;
ALTER FUNCTION jobsearch_source_stage1.reserve_request(text,text,text,integer,bigint) SET search_path = pg_catalog, jobsearch_source_stage1, pg_temp;
ALTER FUNCTION jobsearch_source_stage1.finish(text,text,text,integer,bigint,text,jsonb,bigint) SET search_path = pg_catalog, jobsearch_source_stage1, pg_temp;

-- Separate private publication primitive. Keep 0026 and the old fixture cap intact.
-- The 48-record input ceiling and both 512 KiB guards remain, not a first-eight cutoff.
CREATE FUNCTION jobsearch_source_stage1.finish_owned_jobicy_with_details(
  p_owner uuid, p_fence bigint, p_jobs jsonb, p_details jsonb
)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER
SET search_path = pg_catalog, jobsearch_source_stage1, pg_temp
AS $stage$
DECLARE
  saved jsonb;
  committed_at timestamptz;
  until_at timestamptz;
  expiry_text text;
  item jsonb;
  job jsonb;
  body jsonb;
  source_link text;
  apply_link text;
  id_text text;
  accepted integer := 0;
  budget integer := 0;
  cost integer;
BEGIN
  IF p_owner IS NULL OR p_fence IS NULL OR p_fence <= 0 THEN
    RETURN jsonb_build_object('kind', 'blocked', 'reason', 'invalid_completion');
  END IF;
  saved := jobsearch_source_stage1.finish('jobicy', 'UA', 'qa', 1, p_fence, 'complete', p_jobs, NULL);
  IF saved->>'kind' IS DISTINCT FROM 'recorded' OR saved->>'published' IS DISTINCT FROM 'true' THEN RETURN saved; END IF;

  SELECT s.fetched_at INTO STRICT committed_at FROM jobsearch_source_stage1.scope_snapshot s
    WHERE s.provider = 'jobicy' AND s.country = 'UA' AND s.qa_filter = 'qa' AND s.schema_version = 1
      AND s.published_fence = p_fence;
  -- Keep only one body generation, including when a successful snapshot has no
  -- acceptable body. No visitor/reader or failed refresh performs this cleanup.
  DELETE FROM jobsearch_source_stage1.jobicy_detail_receipt
    WHERE provider = 'jobicy' AND country = 'UA' AND qa_filter = 'qa' AND schema_version = 1;

  IF jsonb_typeof(p_details) IS DISTINCT FROM 'array' OR octet_length(p_details::text) > 524288 THEN
    RETURN saved || jsonb_build_object('detailsPublished', 0);
  END IF;
  IF jsonb_array_length(p_details) > 48 THEN RETURN saved || jsonb_build_object('detailsPublished', 0); END IF;
  FOR item IN SELECT element FROM jsonb_array_elements(p_details) AS details(element) LOOP
    IF jsonb_typeof(item) IS DISTINCT FROM 'object'
      OR item - 'externalId' - 'sourceUrl' - 'applicationUrl' - 'blocks' <> '{}'::jsonb
      OR jsonb_typeof(item->'externalId') IS DISTINCT FROM 'string'
      OR jsonb_typeof(item->'sourceUrl') IS DISTINCT FROM 'string'
      OR jsonb_typeof(item->'applicationUrl') IS DISTINCT FROM 'string' THEN CONTINUE; END IF;
    id_text := item->>'externalId';
    source_link := item->>'sourceUrl';
    apply_link := item->>'applicationUrl';
    body := item->'blocks';
    IF id_text !~ '^[1-9][0-9]{0,15}$' THEN CONTINUE; END IF;
    IF id_text::numeric > 9007199254740991 THEN CONTINUE; END IF;
    IF source_link <> apply_link OR octet_length(source_link) > 1500
      OR source_link !~ '^https://jobicy[.]com/jobs/[A-Za-z0-9][A-Za-z0-9-]*/?([?#][!-~]*)?$'
      OR length(split_part(split_part(source_link, '?', 1), '#', 1)) > length('https://jobicy.com/jobs/') + 302
      OR NOT jobsearch_source_stage1.valid_jobicy_detail_blocks(body) THEN CONTINUE; END IF;
    IF (SELECT count(*) FROM jsonb_array_elements(p_details) AS entries(element) WHERE element->>'externalId' = id_text) <> 1
      THEN CONTINUE; END IF;
    SELECT entry INTO job FROM jsonb_array_elements(p_jobs) AS jobs(entry)
      WHERE entry->>'source' = 'jobicy' AND entry->>'externalId' = id_text
        AND (entry->>'sourceUrl') COLLATE "C" = source_link COLLATE "C"
        AND (entry->>'applicationUrl') COLLATE "C" = apply_link COLLATE "C";
    IF NOT FOUND THEN CONTINUE; END IF;
    until_at := committed_at + interval '1 hour';
    expiry_text := job->>'expiresAt';
    IF expiry_text IS NOT NULL THEN
      IF expiry_text !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}([.][0-9]{1,3})?Z$' THEN CONTINUE; END IF;
      BEGIN
        until_at := least(until_at, expiry_text::timestamptz);
      EXCEPTION WHEN invalid_datetime_format OR datetime_field_overflow THEN CONTINUE;
      END;
    END IF;
    cost := octet_length(body::text) + octet_length(source_link) + octet_length(apply_link) + 128;
    IF until_at <= committed_at OR budget + cost > 524288 THEN CONTINUE; END IF;
    INSERT INTO jobsearch_source_stage1.jobicy_detail_receipt
      (provider, country, qa_filter, schema_version, owner_id, published_fence,
      external_id, source_url, application_url, recorded_at, read_until, blocks)
    VALUES ('jobicy', 'UA', 'qa', 1, p_owner, p_fence, id_text, source_link, apply_link, committed_at, until_at, body);
    accepted := accepted + 1;
    budget := budget + cost;
  END LOOP;
  RETURN saved || jsonb_build_object('detailsPublished', accepted);
END;
$stage$;
REVOKE ALL ON FUNCTION jobsearch_source_stage1.finish_owned_jobicy_with_details(uuid,bigint,jsonb,jsonb) FROM PUBLIC;

CREATE FUNCTION jobsearch_source_stage1.write_owned_jobicy(
  p_owner uuid, p_action text, p_fence bigint, p_jobs jsonb, p_details jsonb, p_retry_ms bigint
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
SET timezone = 'UTC'
SET datestyle = 'ISO, YMD'
AS $stage$
DECLARE
  floor_fence bigint;
  attempts_made smallint;
  denied constant jsonb := '{"kind":"blocked","reason":"unavailable"}'::jsonb;
BEGIN
  -- Serialize authority checks with reader/writer changes, lease allocation and finish.
  SELECT g.attempts INTO STRICT attempts_made FROM jobsearch_source_stage1.refresh_gate g
    WHERE g.provider = 'jobicy' FOR UPDATE NOWAIT;
  SELECT greatest(w.minimum_fence, b.minimum_fence) INTO floor_fence
    FROM jobsearch_source_stage1.jobicy_writer_binding w
    JOIN jobsearch_source_stage1.jobicy_reader_binding b ON b.login_oid = w.reader_oid
    JOIN pg_catalog.pg_roles wr ON wr.oid = w.login_oid
    JOIN pg_catalog.pg_roles rd ON rd.oid = w.reader_oid
    WHERE w.enabled AND b.enabled AND w.configured_owner = p_owner AND b.configured_owner = p_owner
      AND wr.rolname = SESSION_USER AND wr.rolname = 'jobsearch_jobicy_writer'
      AND rd.rolname = 'jobsearch_jobicy_reader'
      AND wr.rolcanlogin AND rd.rolcanlogin
      AND NOT (wr.rolsuper OR wr.rolbypassrls OR wr.rolcreatedb OR wr.rolcreaterole OR wr.rolreplication
        OR rd.rolsuper OR rd.rolbypassrls OR rd.rolcreatedb OR rd.rolcreaterole OR rd.rolreplication)
      AND NOT EXISTS (SELECT 1 FROM pg_catalog.pg_auth_members m WHERE m.member IN (wr.oid, rd.oid));
  IF floor_fence IS NULL THEN RETURN denied; END IF;
  IF p_action = 'claim' AND p_fence IS NULL AND p_jobs IS NULL AND p_details IS NULL AND p_retry_ms IS NULL THEN
    RETURN jobsearch_source_stage1.claim('jobicy','UA','qa',1);
  END IF;
  IF p_fence IS NULL OR p_fence < floor_fence THEN
    RETURN '{"kind":"blocked","reason":"stale_lease"}'::jsonb;
  END IF;
  IF p_action = 'reserve' AND p_jobs IS NULL AND p_details IS NULL AND p_retry_ms IS NULL THEN
    IF attempts_made >= 3 THEN RETURN '{"kind":"blocked","reason":"attempt_limit"}'::jsonb; END IF;
    RETURN jobsearch_source_stage1.reserve_request('jobicy','UA','qa',1,p_fence);
  END IF;
  IF p_action = 'complete' AND p_retry_ms IS NULL AND jsonb_typeof(p_jobs) = 'array' AND jsonb_typeof(p_details) = 'array' THEN
    -- The server-side projector has already discarded provider payloads and private fields.
    -- Reject extra fields rather than silently storing an unprojected response.
    IF NOT jobsearch_source_stage1.valid_jobs('jobicy',p_jobs) OR jsonb_array_length(p_jobs) > 48
      OR EXISTS (
        SELECT 1 FROM jsonb_array_elements(p_jobs) AS rows(j)
        WHERE j - ARRAY['source','externalId','title','company','sourceUrl','applicationUrl','attribution','geography',
          'publishedAt','updatedAt','expiresAt','checkedAt','availability','salary']::text[] <> '{}'::jsonb
          OR j->>'availability' IS DISTINCT FROM 'unknown'
          OR j->'checkedAt' IS DISTINCT FROM 'null'::jsonb OR j->'updatedAt' IS DISTINCT FROM 'null'::jsonb
          OR j->>'externalId' !~ '^[1-9][0-9]{0,15}$'
          OR j->>'sourceUrl' IS DISTINCT FROM j->>'applicationUrl'
          OR NOT coalesce(j->>'sourceUrl' ~ '^https://jobicy[.]com/jobs/[A-Za-z0-9][A-Za-z0-9-]*/?([?#][!-~]*)?$',false)
          OR j->'attribution' IS DISTINCT FROM '{"label":"Jobicy","distribution":"first_party_private"}'::jsonb
          OR jsonb_typeof(j->'geography') IS DISTINCT FROM 'object'
          OR (j->'geography') - ARRAY['target','providerSignal','independentlyConfirmed','needsReview']::text[] <> '{}'::jsonb
          OR jsonb_typeof(j->'salary') IS DISTINCT FROM 'object'
          OR (j->'salary') - ARRAY['min','max','currency','period']::text[] <> '{}'::jsonb
          OR jsonb_typeof(j->'title') IS DISTINCT FROM 'string' OR jsonb_typeof(j->'company') IS DISTINCT FROM 'string'
          OR (j->>'title') ~ '[<>[:cntrl:]]' OR (j->>'company') ~ '[<>[:cntrl:]]'
      ) THEN RETURN '{"kind":"blocked","reason":"invalid_snapshot"}'::jsonb; END IF;
    RETURN jobsearch_source_stage1.finish_owned_jobicy_with_details(p_owner,p_fence,p_jobs,p_details);
  END IF;
  IF p_action IN ('partial','outage','backoff','aborted') AND p_jobs IS NULL AND p_details IS NULL THEN
    RETURN jobsearch_source_stage1.finish('jobicy','UA','qa',1,p_fence,p_action,NULL,p_retry_ms);
  END IF;
  RETURN '{"kind":"blocked","reason":"invalid_completion"}'::jsonb;
EXCEPTION WHEN lock_not_available THEN
  RETURN '{"kind":"blocked","reason":"busy"}'::jsonb;
END;
$stage$;

REVOKE ALL ON FUNCTION jobsearch_source_stage1.write_owned_jobicy(uuid,text,bigint,jsonb,jsonb,bigint) FROM PUBLIC;
GRANT USAGE, CREATE ON SCHEMA jobsearch_source_stage1 TO jobsearch_jobicy_write_definer;
GRANT SELECT ON jobsearch_source_stage1.jobicy_writer_binding, jobsearch_source_stage1.jobicy_reader_binding TO jobsearch_jobicy_write_definer;
GRANT SELECT, UPDATE ON jobsearch_source_stage1.refresh_gate TO jobsearch_jobicy_write_definer;
GRANT SELECT, INSERT, UPDATE ON jobsearch_source_stage1.scope_snapshot TO jobsearch_jobicy_write_definer;
GRANT INSERT, DELETE, SELECT(provider,country,qa_filter,schema_version)
  ON jobsearch_source_stage1.jobicy_detail_receipt TO jobsearch_jobicy_write_definer;
GRANT EXECUTE ON FUNCTION jobsearch_source_stage1.valid_scope(text,text,text,integer),
  jobsearch_source_stage1.valid_jobs(text,jsonb), jobsearch_source_stage1.valid_jobicy_detail_blocks(jsonb),
  jobsearch_source_stage1.claim(text,text,text,integer),
  jobsearch_source_stage1.reserve_request(text,text,text,integer,bigint),
  jobsearch_source_stage1.finish(text,text,text,integer,bigint,text,jsonb,bigint),
  jobsearch_source_stage1.finish_owned_jobicy_with_details(uuid,bigint,jsonb,jsonb) TO jobsearch_jobicy_write_definer;
ALTER FUNCTION jobsearch_source_stage1.write_owned_jobicy(uuid,text,bigint,jsonb,jsonb,bigint) OWNER TO jobsearch_jobicy_write_definer;
REVOKE CREATE ON SCHEMA jobsearch_source_stage1 FROM jobsearch_jobicy_write_definer;
COMMIT;
