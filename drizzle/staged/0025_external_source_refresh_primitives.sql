-- STAGED, deliberately not in drizzle/meta/_journal.json. No application wiring.
CREATE SCHEMA jobsearch_source_stage1;
--> statement-breakpoint
REVOKE ALL ON SCHEMA jobsearch_source_stage1 FROM PUBLIC;
--> statement-breakpoint
CREATE TABLE jobsearch_source_stage1.refresh_gate (
  provider text PRIMARY KEY CHECK (provider IN ('jobicy', 'himalayas')),
  fence bigint NOT NULL DEFAULT 0 CHECK (fence >= 0),
  lease_until timestamptz,
  lease_filter text CHECK (lease_filter IN ('qa', 'manual-qa', 'automation-qa')),
  next_pass_at timestamptz NOT NULL DEFAULT '-infinity'::timestamptz,
  next_request_at timestamptz NOT NULL DEFAULT '-infinity'::timestamptz,
  cooldown_until timestamptz NOT NULL DEFAULT '-infinity'::timestamptz,
  attempts smallint NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
  CHECK ((lease_until IS NULL) = (lease_filter IS NULL))
);
--> statement-breakpoint
INSERT INTO jobsearch_source_stage1.refresh_gate (provider) VALUES ('jobicy'), ('himalayas');
--> statement-breakpoint
CREATE TABLE jobsearch_source_stage1.scope_snapshot (
  provider text NOT NULL REFERENCES jobsearch_source_stage1.refresh_gate(provider),
  country text NOT NULL CHECK (country = 'UA'),
  qa_filter text NOT NULL CHECK (qa_filter IN ('qa', 'manual-qa', 'automation-qa')),
  schema_version smallint NOT NULL CHECK (schema_version = 1),
  latest_attempt_fence bigint NOT NULL CHECK (latest_attempt_fence > 0),
  latest_attempt_at timestamptz NOT NULL,
  latest_attempt_outcome text NOT NULL CHECK (latest_attempt_outcome IN ('running', 'complete', 'partial', 'outage', 'backoff', 'aborted')),
  published_fence bigint,
  fetched_at timestamptz,
  jobs jsonb,
  PRIMARY KEY (provider, country, qa_filter, schema_version),
  CHECK (
    (published_fence IS NULL AND fetched_at IS NULL AND jobs IS NULL)
    OR (published_fence IS NOT NULL AND published_fence > 0 AND published_fence <= latest_attempt_fence
      AND fetched_at IS NOT NULL AND jobs IS NOT NULL AND jsonb_typeof(jobs) = 'array'
      AND octet_length(jobs::text) <= 262144
      AND CASE WHEN jsonb_typeof(jobs) = 'array' THEN jsonb_array_length(jobs) <= 50 ELSE false END)
  )
);
--> statement-breakpoint
CREATE FUNCTION jobsearch_source_stage1.valid_scope(p_provider text, p_country text, p_filter text, p_version integer)
RETURNS boolean LANGUAGE sql IMMUTABLE
SET search_path = pg_catalog, jobsearch_source_stage1
AS $stage$
  SELECT COALESCE(p_provider IN ('jobicy', 'himalayas') AND p_country = 'UA'
    AND p_filter IN ('qa', 'manual-qa', 'automation-qa') AND p_version = 1, false)
$stage$;
--> statement-breakpoint
CREATE FUNCTION jobsearch_source_stage1.valid_jobs(p_provider text, p_jobs jsonb)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE
SET search_path = pg_catalog, jobsearch_source_stage1
AS $stage$
DECLARE
  invalid_count integer;
  unique_count integer;
BEGIN
  IF jsonb_typeof(p_jobs) IS DISTINCT FROM 'array' THEN RETURN false; END IF;
  IF jsonb_array_length(p_jobs) > 50 OR octet_length(p_jobs::text) > 262144 THEN RETURN false; END IF;
  SELECT count(*) FILTER (WHERE jsonb_typeof(item) IS DISTINCT FROM 'object'
    OR item->>'source' IS DISTINCT FROM p_provider
    OR jsonb_typeof(item->'externalId') IS DISTINCT FROM 'string'
    OR COALESCE(length(btrim(item->>'externalId')) NOT BETWEEN 1 AND 1024, true)
    OR item->>'externalId' IS DISTINCT FROM btrim(item->>'externalId')
    OR COALESCE(item->>'availability' NOT IN ('active', 'unknown'), true)
  ), count(DISTINCT item->>'externalId')
  INTO invalid_count, unique_count
  FROM jsonb_array_elements(p_jobs) AS rows(item);
  RETURN invalid_count = 0 AND unique_count = jsonb_array_length(p_jobs);
END;
$stage$;
--> statement-breakpoint
CREATE FUNCTION jobsearch_source_stage1.claim(p_provider text, p_country text, p_filter text, p_version integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER
SET search_path = pg_catalog, jobsearch_source_stage1
AS $stage$
DECLARE
  gate refresh_gate%ROWTYPE;
  db_now timestamptz;
  new_fence bigint;
  new_until timestamptz;
BEGIN
  IF NOT valid_scope(p_provider, p_country, p_filter, p_version) THEN
    RETURN jsonb_build_object('kind', 'blocked', 'reason', 'invalid_scope');
  END IF;
  SELECT * INTO gate FROM refresh_gate WHERE provider = p_provider FOR UPDATE NOWAIT;
  IF NOT FOUND THEN RETURN jsonb_build_object('kind', 'blocked', 'reason', 'unavailable'); END IF;
  db_now := clock_timestamp();
  IF gate.cooldown_until > db_now THEN
    RETURN jsonb_build_object('kind', 'blocked', 'reason', 'cooldown', 'retryAt',
      CASE WHEN isfinite(gate.cooldown_until) THEN greatest(gate.cooldown_until, gate.next_pass_at) ELSE NULL END);
  END IF;
  IF gate.lease_until > db_now THEN
    RETURN jsonb_build_object('kind', 'blocked', 'reason', 'busy', 'retryAt', greatest(gate.lease_until, gate.next_pass_at));
  END IF;
  IF gate.next_pass_at > db_now THEN
    RETURN jsonb_build_object('kind', 'blocked', 'reason', 'hourly_limit', 'retryAt', gate.next_pass_at);
  END IF;
  IF gate.fence = 9223372036854775807::bigint THEN
    RETURN jsonb_build_object('kind', 'blocked', 'reason', 'unavailable');
  END IF;
  new_fence := gate.fence + 1;
  new_until := db_now + interval '30 seconds';
  UPDATE refresh_gate
    SET fence = new_fence, lease_until = new_until, lease_filter = p_filter,
      next_pass_at = db_now + interval '1 hour', attempts = 0
    WHERE provider = p_provider;
  INSERT INTO scope_snapshot
    (provider, country, qa_filter, schema_version, latest_attempt_fence, latest_attempt_at, latest_attempt_outcome)
    VALUES (p_provider, p_country, p_filter, p_version, new_fence, db_now, 'running')
    ON CONFLICT (provider, country, qa_filter, schema_version) DO UPDATE
      SET latest_attempt_fence = EXCLUDED.latest_attempt_fence, latest_attempt_at = EXCLUDED.latest_attempt_at,
        latest_attempt_outcome = EXCLUDED.latest_attempt_outcome;
  RETURN jsonb_build_object('kind', 'granted', 'fence', new_fence::text, 'startedAt', db_now, 'leaseUntil', new_until,
    'nextPassAt', db_now + interval '1 hour');
EXCEPTION WHEN lock_not_available THEN
  RETURN jsonb_build_object('kind', 'blocked', 'reason', 'busy');
END;
$stage$;
--> statement-breakpoint
CREATE FUNCTION jobsearch_source_stage1.reserve_request(p_provider text, p_country text, p_filter text, p_version integer, p_fence bigint)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER
SET search_path = pg_catalog, jobsearch_source_stage1
AS $stage$
DECLARE
  gate refresh_gate%ROWTYPE;
  db_now timestamptz;
BEGIN
  IF NOT valid_scope(p_provider, p_country, p_filter, p_version) THEN
    RETURN jsonb_build_object('kind', 'blocked', 'reason', 'invalid_scope');
  END IF;
  SELECT * INTO gate FROM refresh_gate WHERE provider = p_provider FOR UPDATE NOWAIT;
  db_now := clock_timestamp();
  IF NOT FOUND OR gate.fence IS DISTINCT FROM p_fence OR gate.lease_filter IS DISTINCT FROM p_filter
    OR gate.lease_until IS NULL OR gate.lease_until <= db_now + interval '5 seconds' THEN
    RETURN jsonb_build_object('kind', 'blocked', 'reason', 'stale_lease');
  END IF;
  IF gate.cooldown_until > db_now THEN
    RETURN jsonb_build_object('kind', 'blocked', 'reason', 'cooldown', 'retryAt',
      CASE WHEN isfinite(gate.cooldown_until) THEN gate.cooldown_until ELSE NULL END);
  END IF;
  IF gate.attempts >= 5 THEN RETURN jsonb_build_object('kind', 'blocked', 'reason', 'attempt_limit'); END IF;
  IF gate.next_request_at > db_now THEN
    RETURN jsonb_build_object('kind', 'blocked', 'reason', 'request_spacing', 'retryAt', gate.next_request_at);
  END IF;
  UPDATE refresh_gate SET attempts = gate.attempts + 1, next_request_at = db_now + interval '1 second' WHERE provider = p_provider;
  RETURN jsonb_build_object('kind', 'reserved', 'attempt', gate.attempts + 1, 'reservedAt', db_now,
    'leaseUntil', gate.lease_until);
EXCEPTION WHEN lock_not_available THEN
  RETURN jsonb_build_object('kind', 'blocked', 'reason', 'busy');
END;
$stage$;
--> statement-breakpoint
CREATE FUNCTION jobsearch_source_stage1.finish(
  p_provider text, p_country text, p_filter text, p_version integer, p_fence bigint,
  p_outcome text, p_jobs jsonb, p_retry_ms bigint
)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER
SET search_path = pg_catalog, jobsearch_source_stage1
AS $stage$
DECLARE
  gate refresh_gate%ROWTYPE;
  db_now timestamptz;
  cooldown timestamptz;
BEGIN
  IF NOT valid_scope(p_provider, p_country, p_filter, p_version) THEN
    RETURN jsonb_build_object('kind', 'blocked', 'reason', 'invalid_scope');
  END IF;
  IF NOT COALESCE(p_outcome IN ('complete', 'partial', 'outage', 'backoff', 'aborted'), false)
    OR (p_outcome <> 'complete' AND p_jobs IS NOT NULL)
    OR (p_outcome <> 'backoff' AND p_retry_ms IS NOT NULL)
    OR p_retry_ms < 0 THEN
    RETURN jsonb_build_object('kind', 'blocked', 'reason', 'invalid_completion');
  END IF;
  IF p_outcome = 'complete' AND NOT valid_jobs(p_provider, p_jobs) THEN
    RETURN jsonb_build_object('kind', 'blocked', 'reason', 'invalid_snapshot');
  END IF;
  SELECT * INTO gate FROM refresh_gate WHERE provider = p_provider FOR UPDATE NOWAIT;
  db_now := clock_timestamp();
  IF NOT FOUND OR gate.fence IS DISTINCT FROM p_fence OR gate.lease_filter IS DISTINCT FROM p_filter
    OR gate.lease_until IS NULL OR gate.lease_until <= db_now THEN
    RETURN jsonb_build_object('kind', 'blocked', 'reason', 'stale_lease');
  END IF;
  IF p_outcome IN ('complete', 'backoff') AND gate.attempts = 0 THEN
    RETURN jsonb_build_object('kind', 'blocked', 'reason', 'no_attempt');
  END IF;
  UPDATE scope_snapshot SET latest_attempt_outcome = p_outcome,
    published_fence = CASE WHEN p_outcome = 'complete' THEN p_fence ELSE published_fence END,
    fetched_at = CASE WHEN p_outcome = 'complete' THEN db_now ELSE fetched_at END,
    jobs = CASE WHEN p_outcome = 'complete' THEN p_jobs ELSE jobs END
    WHERE provider = p_provider AND country = p_country AND qa_filter = p_filter AND schema_version = p_version
      AND latest_attempt_fence = p_fence AND latest_attempt_outcome = 'running';
  IF NOT FOUND THEN RETURN jsonb_build_object('kind', 'blocked', 'reason', 'stale_lease'); END IF;
  cooldown := gate.cooldown_until;
  IF p_outcome = 'backoff' THEN
    -- If an accepted duration exceeds the bounded interval arithmetic, pause
    -- rather than clipping it and violating the requested backoff.
    cooldown := greatest(cooldown, CASE WHEN p_retry_ms > 2678400000 THEN 'infinity'::timestamptz
      ELSE db_now + greatest(COALESCE(p_retry_ms, 60000), 1000)::double precision * interval '1 millisecond' END);
  END IF;
  UPDATE refresh_gate SET lease_until = NULL, lease_filter = NULL, cooldown_until = cooldown WHERE provider = p_provider;
  RETURN jsonb_build_object('kind', 'recorded', 'outcome', p_outcome, 'published', p_outcome = 'complete',
    'recordedAt', db_now, 'cooldownActive', cooldown > db_now,
    'retryAt', CASE WHEN cooldown > db_now AND isfinite(cooldown) THEN cooldown ELSE NULL END);
EXCEPTION WHEN lock_not_available THEN
  RETURN jsonb_build_object('kind', 'blocked', 'reason', 'busy');
END;
$stage$;
--> statement-breakpoint
CREATE FUNCTION jobsearch_source_stage1.read_scope(p_provider text, p_country text, p_filter text, p_version integer)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER
SET search_path = pg_catalog, jobsearch_source_stage1
AS $stage$
DECLARE
  entry scope_snapshot%ROWTYPE;
  gate refresh_gate%ROWTYPE;
  db_now timestamptz := statement_timestamp();
  current_outcome text;
  freshness text := 'unavailable';
BEGIN
  IF NOT valid_scope(p_provider, p_country, p_filter, p_version) THEN
    RETURN jsonb_build_object('kind', 'blocked', 'reason', 'invalid_scope');
  END IF;
  SELECT * INTO gate FROM refresh_gate WHERE provider = p_provider;
  IF NOT FOUND THEN RETURN jsonb_build_object('kind', 'blocked', 'reason', 'unavailable'); END IF;
  SELECT * INTO entry FROM scope_snapshot WHERE provider = p_provider AND country = p_country
    AND qa_filter = p_filter AND schema_version = p_version;
  current_outcome := entry.latest_attempt_outcome;
  IF current_outcome = 'running' AND (gate.fence <> entry.latest_attempt_fence OR gate.lease_until IS NULL OR gate.lease_until <= db_now) THEN
    current_outcome := 'interrupted';
  END IF;
  IF entry.fetched_at <= db_now AND entry.fetched_at > db_now - interval '24 hours' THEN
    freshness := CASE WHEN current_outcome = 'complete' AND entry.fetched_at > db_now - interval '1 hour' THEN 'fresh' ELSE 'stale' END;
  END IF;
  RETURN jsonb_build_object('kind', 'snapshot', 'freshness', freshness,
    'fence', CASE WHEN freshness <> 'unavailable' THEN entry.published_fence::text ELSE NULL END,
    'fetchedAt', CASE WHEN freshness <> 'unavailable' THEN entry.fetched_at ELSE NULL END,
    'jobs', CASE WHEN freshness <> 'unavailable' THEN entry.jobs ELSE NULL END,
    'latestAttempt', CASE WHEN entry.latest_attempt_fence IS NOT NULL THEN
      jsonb_build_object('fence', entry.latest_attempt_fence::text, 'at', entry.latest_attempt_at, 'outcome', current_outcome) ELSE NULL END,
    'cooldownActive', gate.cooldown_until > db_now,
    'retryAt', CASE WHEN gate.cooldown_until > db_now AND isfinite(gate.cooldown_until) THEN gate.cooldown_until ELSE NULL END);
END;
$stage$;
--> statement-breakpoint
REVOKE ALL ON ALL TABLES IN SCHEMA jobsearch_source_stage1 FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA jobsearch_source_stage1 FROM PUBLIC;
