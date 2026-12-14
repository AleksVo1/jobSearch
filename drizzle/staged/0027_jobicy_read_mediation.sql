-- Staged only: no migration journal, application login, binding or grant to a
-- service login is installed by this file. Existing invoker ownership is unchanged.
BEGIN;
--> statement-breakpoint
CREATE ROLE jobsearch_jobicy_read_definer NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
--> statement-breakpoint
CREATE TABLE jobsearch_source_stage1.jobicy_reader_binding (
  login_oid oid PRIMARY KEY,
  configured_owner uuid NOT NULL,
  enabled boolean NOT NULL DEFAULT false,
  minimum_fence bigint NOT NULL DEFAULT 1 CHECK (minimum_fence > 0)
);
--> statement-breakpoint
REVOKE ALL ON jobsearch_source_stage1.jobicy_reader_binding FROM PUBLIC;
--> statement-breakpoint
-- Privileged setup/correction is serialized against the provider gate. An
-- already reserved lease predates the new owner's authority, even if it later
-- publishes, so never grant the new reader any fence it could have published.
CREATE FUNCTION jobsearch_source_stage1.set_jobicy_reader_fence()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER
SET search_path = pg_catalog, pg_temp
AS $stage$
DECLARE prior_fence bigint;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_roles r WHERE r.oid = NEW.login_oid AND r.rolcanlogin AND NOT r.rolsuper
      AND NOT r.rolcreaterole AND NOT r.rolcreatedb AND NOT r.rolreplication AND NOT r.rolbypassrls
  ) THEN
    RAISE EXCEPTION 'a dedicated ordinary login is required';
  END IF;
  SELECT g.fence INTO STRICT prior_fence FROM jobsearch_source_stage1.refresh_gate g WHERE g.provider = 'jobicy' FOR UPDATE;
  IF prior_fence = 9223372036854775807::bigint THEN RAISE EXCEPTION 'source fencing exhausted'; END IF;
  NEW.minimum_fence := prior_fence + 1;
  RETURN NEW;
END;
$stage$;
--> statement-breakpoint
CREATE TRIGGER jobicy_reader_owner_revision BEFORE INSERT OR UPDATE ON jobsearch_source_stage1.jobicy_reader_binding
FOR EACH ROW EXECUTE FUNCTION jobsearch_source_stage1.set_jobicy_reader_fence();
--> statement-breakpoint
CREATE FUNCTION jobsearch_source_stage1.jobicy_reader_minimum_fence(p_owner uuid)
RETURNS bigint LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = pg_catalog, pg_temp
AS $stage$
  SELECT b.minimum_fence
  FROM jobsearch_source_stage1.jobicy_reader_binding b
  JOIN pg_catalog.pg_roles r ON r.oid = b.login_oid
  WHERE r.rolname = SESSION_USER AND r.rolcanlogin AND NOT r.rolsuper AND NOT r.rolcreaterole
    AND NOT r.rolcreatedb AND NOT r.rolreplication AND NOT r.rolbypassrls
    AND b.enabled AND b.configured_owner = p_owner
$stage$;
--> statement-breakpoint
-- Reproduce canonical Stage 1 cache semantics without elevating its older invoker.
-- Never return a prior owner's snapshot/attempt when the protected floor changed.
CREATE FUNCTION jobsearch_source_stage1.read_owned_jobicy_scope(p_owner uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
SET timezone = 'UTC'
SET datestyle = 'ISO, YMD'
AS $stage$
DECLARE
  floor_fence bigint;
  entry record;
  gate record;
  db_now timestamptz := statement_timestamp();
  attempt_outcome text;
  freshness text := 'unavailable';
BEGIN
  floor_fence := jobsearch_source_stage1.jobicy_reader_minimum_fence(p_owner);
  IF floor_fence IS NULL THEN RETURN '{"kind":"unavailable"}'::jsonb; END IF;

  -- Don't elevate the older invoker: its own search path does not place
  -- pg_temp last and its table references aren't schema-qualified.
  SELECT g.fence, g.lease_until, g.cooldown_until INTO gate
    FROM jobsearch_source_stage1.refresh_gate g WHERE g.provider = 'jobicy';
  IF NOT FOUND THEN RETURN '{"kind":"unavailable"}'::jsonb; END IF;
  SELECT s.latest_attempt_fence, s.latest_attempt_at, s.latest_attempt_outcome, s.published_fence, s.fetched_at, s.jobs
    INTO entry FROM jobsearch_source_stage1.scope_snapshot s WHERE s.provider = 'jobicy'
    AND s.country = 'UA' AND s.qa_filter = 'qa' AND s.schema_version = 1;
  IF entry.latest_attempt_fence >= floor_fence THEN
    attempt_outcome := entry.latest_attempt_outcome;
    IF attempt_outcome = 'running' AND (gate.fence <> entry.latest_attempt_fence OR gate.lease_until IS NULL OR gate.lease_until <= db_now) THEN
      attempt_outcome := 'interrupted';
    END IF;
  END IF;
  IF entry.published_fence >= floor_fence AND entry.fetched_at <= db_now AND entry.fetched_at > db_now - interval '24 hours' THEN
    freshness := CASE WHEN attempt_outcome = 'complete' AND entry.fetched_at > db_now - interval '1 hour' THEN 'fresh' ELSE 'stale' END;
  END IF;
  RETURN jsonb_build_object('kind', 'snapshot', 'freshness', freshness,
    'fence', CASE WHEN freshness <> 'unavailable' THEN entry.published_fence::text ELSE NULL END,
    'fetchedAt', CASE WHEN freshness <> 'unavailable' THEN entry.fetched_at ELSE NULL END,
    'jobs', CASE WHEN freshness <> 'unavailable' THEN entry.jobs ELSE NULL END,
    'latestAttempt', CASE WHEN attempt_outcome IS NOT NULL THEN
      jsonb_build_object('fence', entry.latest_attempt_fence::text, 'at', entry.latest_attempt_at, 'outcome', attempt_outcome) ELSE NULL END,
    'cooldownActive', gate.cooldown_until > db_now,
    'retryAt', CASE WHEN gate.cooldown_until > db_now AND isfinite(gate.cooldown_until) THEN gate.cooldown_until ELSE NULL END);
END;
$stage$;
--> statement-breakpoint
CREATE FUNCTION jobsearch_source_stage1.read_owned_jobicy_detail(
  p_owner uuid, p_fence bigint, p_external_id text, p_source_url text, p_application_url text, p_snapshot_at text
)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
SET timezone = 'UTC'
SET datestyle = 'ISO, YMD'
AS $stage$
DECLARE
  floor_fence bigint;
  receipt jsonb;
BEGIN
  floor_fence := jobsearch_source_stage1.jobicy_reader_minimum_fence(p_owner);
  IF floor_fence IS NULL OR p_fence IS NULL OR p_fence < floor_fence
    OR p_snapshot_at IS NULL OR octet_length(p_snapshot_at) NOT BETWEEN 1 AND 64
    OR p_external_id IS NULL OR p_external_id !~ '^[1-9][0-9]{0,15}$'
    OR p_source_url IS NULL OR octet_length(p_source_url) NOT BETWEEN 1 AND 1500
    OR p_application_url IS NULL OR octet_length(p_application_url) NOT BETWEEN 1 AND 1500 THEN
    RETURN '{"kind":"unavailable"}'::jsonb;
  END IF;

  receipt := jobsearch_source_stage1.read_jobicy_detail(p_owner, p_fence, p_external_id, p_source_url, p_application_url);
  IF receipt->>'kind' IS DISTINCT FROM 'detail'
    OR (receipt->>'snapshotAt') COLLATE "C" IS DISTINCT FROM p_snapshot_at COLLATE "C" THEN
    RETURN '{"kind":"unavailable"}'::jsonb;
  END IF;
  RETURN receipt;
END;
$stage$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION jobsearch_source_stage1.set_jobicy_reader_fence(),
  jobsearch_source_stage1.jobicy_reader_minimum_fence(uuid),
  jobsearch_source_stage1.read_owned_jobicy_scope(uuid),
  jobsearch_source_stage1.read_owned_jobicy_detail(uuid, bigint, text, text, text, text) FROM PUBLIC;
--> statement-breakpoint
-- Only the internal NOLOGIN role can run trusted invokers across the private
-- boundary; no grants or group membership are assigned to an app login here.
GRANT USAGE, CREATE ON SCHEMA jobsearch_source_stage1 TO jobsearch_jobicy_read_definer;
GRANT SELECT (provider, fence, lease_until, cooldown_until)
  ON jobsearch_source_stage1.refresh_gate TO jobsearch_jobicy_read_definer;
GRANT SELECT (provider, country, qa_filter, schema_version, latest_attempt_fence,
  latest_attempt_at, latest_attempt_outcome, published_fence, fetched_at, jobs)
  ON jobsearch_source_stage1.scope_snapshot TO jobsearch_jobicy_read_definer;
GRANT SELECT (provider, country, qa_filter, schema_version, owner_id, published_fence,
  external_id, source_url, application_url, recorded_at, read_until, blocks)
  ON jobsearch_source_stage1.jobicy_detail_receipt TO jobsearch_jobicy_read_definer;
GRANT SELECT (login_oid, configured_owner, enabled, minimum_fence)
  ON jobsearch_source_stage1.jobicy_reader_binding TO jobsearch_jobicy_read_definer;
GRANT EXECUTE ON FUNCTION jobsearch_source_stage1.jobicy_reader_minimum_fence(uuid),
  jobsearch_source_stage1.read_jobicy_detail(uuid, bigint, text, text, text) TO jobsearch_jobicy_read_definer;
ALTER FUNCTION jobsearch_source_stage1.read_owned_jobicy_scope(uuid) OWNER TO jobsearch_jobicy_read_definer;
ALTER FUNCTION jobsearch_source_stage1.read_owned_jobicy_detail(uuid, bigint, text, text, text, text) OWNER TO jobsearch_jobicy_read_definer;
REVOKE CREATE ON SCHEMA jobsearch_source_stage1 FROM jobsearch_jobicy_read_definer;
--> statement-breakpoint
COMMIT;
