-- STAGED ONLY: not registered in drizzle/meta/_journal.json. No runtime wiring.
CREATE TABLE jobsearch_source_stage1.jobicy_detail_receipt (
  provider text NOT NULL CHECK (provider = 'jobicy'),
  country text NOT NULL CHECK (country = 'UA'),
  qa_filter text NOT NULL CHECK (qa_filter = 'qa'),
  schema_version smallint NOT NULL CHECK (schema_version = 1),
  owner_id uuid NOT NULL,
  published_fence bigint NOT NULL CHECK (published_fence > 0),
  external_id text NOT NULL CHECK (external_id ~ '^[1-9][0-9]{0,15}$'),
  source_url text NOT NULL CHECK (octet_length(source_url) BETWEEN 1 AND 1500),
  application_url text NOT NULL CHECK (application_url = source_url),
  recorded_at timestamptz NOT NULL,
  read_until timestamptz NOT NULL CHECK (read_until > recorded_at AND read_until <= recorded_at + interval '1 hour'),
  blocks jsonb NOT NULL CHECK (jsonb_typeof(blocks) = 'array' AND octet_length(blocks::text) <= 114688),
  PRIMARY KEY (provider, country, qa_filter, schema_version, published_fence, external_id),
  FOREIGN KEY (provider, country, qa_filter, schema_version)
    REFERENCES jobsearch_source_stage1.scope_snapshot(provider, country, qa_filter, schema_version)
);
--> statement-breakpoint
REVOKE ALL ON jobsearch_source_stage1.jobicy_detail_receipt FROM PUBLIC;
--> statement-breakpoint
-- Independent structural guards; the application must still run the exact R2
-- full-description projector before and after storage. No raw HTML is stored.
CREATE FUNCTION jobsearch_source_stage1.valid_jobicy_detail_blocks(p_blocks jsonb)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE SECURITY INVOKER
SET search_path = pg_catalog, jobsearch_source_stage1
AS $stage$
DECLARE okay boolean;
BEGIN
  IF jsonb_typeof(p_blocks) IS DISTINCT FROM 'array' OR octet_length(p_blocks::text) > 114688 THEN RETURN false; END IF;
  IF jsonb_array_length(p_blocks) NOT BETWEEN 1 AND 240 THEN RETURN false; END IF;
  SELECT COALESCE(bool_and(CASE WHEN jsonb_typeof(block) = 'object' THEN COALESCE(block - 'kind' - 'text' = '{}'::jsonb
    AND jsonb_typeof(block->'kind') = 'string'
    AND block->>'kind' IN ('heading', 'paragraph', 'list_item')
    AND jsonb_typeof(block->'text') = 'string'
    AND length(block->>'text') BETWEEN 1 AND 32768
    AND length(btrim(block->>'text')) > 0
    AND translate(block->>'text', chr(9) || chr(10) || chr(13), '') !~ '[[:cntrl:]<>]'
    AND block->>'text' !~* '(mailto:|tel:|https?:|bearer[[:space:]]|@[A-Za-z0-9.-]+[.][A-Za-z]{2,})', false) ELSE false END), false)
    AND COALESCE(sum(octet_length(block->>'text')), 0) <= 98304
  INTO okay FROM jsonb_array_elements(p_blocks) AS rows(block);
  RETURN okay;
END;
$stage$;
--> statement-breakpoint
-- One SQL invocation and one transaction. Stage 1 retains its lock/fence,
-- cooldown and publication logic; a sibling write error aborts that update too.
CREATE FUNCTION jobsearch_source_stage1.finish_jobicy_with_details(
  p_owner uuid, p_fence bigint, p_jobs jsonb, p_details jsonb
)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER
SET search_path = pg_catalog, jobsearch_source_stage1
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
    EXIT WHEN accepted >= 8;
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
--> statement-breakpoint
CREATE FUNCTION jobsearch_source_stage1.read_jobicy_detail(
  p_owner uuid, p_fence bigint, p_external_id text, p_source_url text, p_application_url text
)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = pg_catalog, jobsearch_source_stage1
AS $stage$
  SELECT COALESCE((
    SELECT jsonb_build_object('kind', 'detail', 'provider', d.provider, 'country', d.country,
      'filter', d.qa_filter, 'version', d.schema_version, 'ownerId', d.owner_id::text,
      'fence', d.published_fence::text, 'externalId', d.external_id, 'sourceUrl', d.source_url,
      'applicationUrl', d.application_url, 'snapshotAt', d.recorded_at,
      'description', jsonb_build_object('state', 'complete', 'reason', NULL, 'blocks', d.blocks))
    FROM jobsearch_source_stage1.jobicy_detail_receipt d
    JOIN jobsearch_source_stage1.scope_snapshot s USING (provider, country, qa_filter, schema_version, published_fence)
    JOIN jobsearch_source_stage1.refresh_gate g USING (provider)
    WHERE d.provider = 'jobicy' AND d.country = 'UA' AND d.qa_filter = 'qa' AND d.schema_version = 1
      AND d.owner_id = p_owner AND d.published_fence = p_fence AND d.external_id = p_external_id
      AND d.source_url COLLATE "C" = p_source_url COLLATE "C"
      AND d.application_url COLLATE "C" = p_application_url COLLATE "C"
      AND s.latest_attempt_outcome = 'complete' AND s.latest_attempt_fence = d.published_fence
      AND s.fetched_at = d.recorded_at AND d.recorded_at <= statement_timestamp() AND d.read_until > statement_timestamp()
      AND g.cooldown_until <= statement_timestamp()
  ), '{"kind":"unavailable"}'::jsonb)
$stage$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION jobsearch_source_stage1.valid_jobicy_detail_blocks(jsonb),
  jobsearch_source_stage1.finish_jobicy_with_details(uuid, bigint, jsonb, jsonb),
  jobsearch_source_stage1.read_jobicy_detail(uuid, bigint, text, text, text) FROM PUBLIC;
