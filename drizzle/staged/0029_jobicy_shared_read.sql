-- STAGED ONLY: installing creates no credential, enabled binding or app
-- deployment. Only the designated fixed Jobicy catalog can be shared.
BEGIN;
SET LOCAL search_path = pg_catalog, pg_temp;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '35s';
DO $shared_setup$
BEGIN
  IF pg_catalog.current_setting('server_version_num')::integer >= 160000 THEN
    PERFORM pg_catalog.set_config('createrole_self_grant', 'set, inherit', true);
  END IF;
END
$shared_setup$;
--> statement-breakpoint
CREATE ROLE jobsearch_jobicy_shared_reader NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
CREATE ROLE jobsearch_jobicy_shared_read_definer NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
--> statement-breakpoint
CREATE TABLE jobsearch_source_stage1.jobicy_shared_reader_binding (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  login_oid oid NOT NULL,
  owner_reader_oid oid NOT NULL,
  owner_writer_oid oid NOT NULL,
  configured_owner uuid NOT NULL,
  enabled boolean NOT NULL DEFAULT false,
  minimum_fence bigint NOT NULL DEFAULT 1 CHECK (minimum_fence > 0),
  CHECK (login_oid <> owner_reader_oid AND login_oid <> owner_writer_oid AND owner_reader_oid <> owner_writer_oid)
);
REVOKE ALL ON jobsearch_source_stage1.jobicy_shared_reader_binding FROM PUBLIC;
--> statement-breakpoint
-- A new grant releases only publications after this transaction, not the
-- prior owner-only cache or a pass already in flight. Uses the existing gate lock.
CREATE TRIGGER jobicy_shared_reader_revision BEFORE INSERT OR UPDATE ON jobsearch_source_stage1.jobicy_shared_reader_binding
FOR EACH ROW EXECUTE FUNCTION jobsearch_source_stage1.set_jobicy_reader_fence();
--> statement-breakpoint
CREATE FUNCTION jobsearch_source_stage1.jobicy_shared_minimum_fence(p_owner uuid)
RETURNS bigint LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = pg_catalog, pg_temp
AS $stage$
  SELECT greatest(a.minimum_fence, b.minimum_fence, w.minimum_fence)
  FROM jobsearch_source_stage1.jobicy_shared_reader_binding a
  JOIN jobsearch_source_stage1.jobicy_writer_binding w ON w.login_oid = a.owner_writer_oid AND w.reader_oid = a.owner_reader_oid
  JOIN jobsearch_source_stage1.jobicy_reader_binding b ON b.login_oid = a.owner_reader_oid
  JOIN pg_catalog.pg_roles sr ON sr.oid = a.login_oid
  JOIN pg_catalog.pg_roles rd ON rd.oid = b.login_oid
  JOIN pg_catalog.pg_roles wr ON wr.oid = w.login_oid
  WHERE a.singleton AND a.enabled AND b.enabled AND w.enabled
    AND a.configured_owner = p_owner AND b.configured_owner = p_owner AND w.configured_owner = p_owner
    AND sr.rolname = SESSION_USER AND sr.rolname = 'jobsearch_jobicy_shared_reader'
    AND rd.rolname = 'jobsearch_jobicy_reader' AND wr.rolname = 'jobsearch_jobicy_writer'
    AND sr.rolcanlogin AND rd.rolcanlogin AND wr.rolcanlogin
    AND NOT (sr.rolsuper OR sr.rolbypassrls OR sr.rolcreatedb OR sr.rolcreaterole OR sr.rolreplication OR sr.rolinherit
      OR rd.rolsuper OR rd.rolbypassrls OR rd.rolcreatedb OR rd.rolcreaterole OR rd.rolreplication
      OR wr.rolsuper OR wr.rolbypassrls OR wr.rolcreatedb OR wr.rolcreaterole OR wr.rolreplication)
    AND NOT EXISTS (SELECT FROM pg_catalog.pg_auth_members m WHERE m.member IN (sr.oid, rd.oid, wr.oid));
$stage$;
--> statement-breakpoint
CREATE FUNCTION jobsearch_source_stage1.read_shared_jobicy_scope(p_owner uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
SET timezone = 'UTC'
SET datestyle = 'ISO, YMD'
AS $stage$
DECLARE
  floor_fence bigint := jobsearch_source_stage1.jobicy_shared_minimum_fence(p_owner);
  entry record;
  gate record;
  db_now timestamptz := statement_timestamp();
  attempt_outcome text;
  freshness text := 'unavailable';
  cooldown boolean;
BEGIN
  IF floor_fence IS NULL THEN RETURN '{"kind":"unavailable"}'::jsonb; END IF;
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
    freshness := CASE WHEN attempt_outcome = 'complete' AND entry.latest_attempt_fence = entry.published_fence
      AND entry.fetched_at > db_now - interval '1 hour' THEN 'fresh' ELSE 'stale' END;
  END IF;
  cooldown := gate.fence >= floor_fence AND gate.cooldown_until > db_now;
  -- The fixed writer already accepts only allowlisted, provider-attributed
  -- projection. No arbitrary data store, per-viewer or owner profile is joined.
  RETURN jsonb_build_object('kind', 'snapshot', 'freshness', freshness,
    'fence', CASE WHEN freshness <> 'unavailable' THEN entry.published_fence::text ELSE NULL END,
    'fetchedAt', CASE WHEN freshness <> 'unavailable' THEN entry.fetched_at ELSE NULL END,
    'jobs', CASE WHEN freshness <> 'unavailable' THEN entry.jobs ELSE NULL END,
    'latestAttempt', CASE WHEN attempt_outcome IS NOT NULL THEN
      jsonb_build_object('fence', entry.latest_attempt_fence::text, 'at', entry.latest_attempt_at, 'outcome', attempt_outcome) ELSE NULL END,
    'cooldownActive', cooldown,
    'retryAt', CASE WHEN cooldown AND isfinite(gate.cooldown_until) THEN gate.cooldown_until ELSE NULL END);
END;
$stage$;
--> statement-breakpoint
CREATE FUNCTION jobsearch_source_stage1.read_shared_jobicy_detail(
  p_owner uuid, p_fence bigint, p_external_id text, p_source_url text, p_application_url text, p_snapshot_at text
)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
SET timezone = 'UTC'
SET datestyle = 'ISO, YMD'
AS $stage$
DECLARE
  floor_fence bigint := jobsearch_source_stage1.jobicy_shared_minimum_fence(p_owner);
  receipt jsonb;
BEGIN
  IF floor_fence IS NULL OR p_fence IS NULL OR p_fence < floor_fence
    OR p_snapshot_at IS NULL OR octet_length(p_snapshot_at) NOT BETWEEN 1 AND 64
    OR p_external_id IS NULL OR p_external_id !~ '^[1-9][0-9]{0,15}$'
    OR p_source_url IS NULL OR octet_length(p_source_url) NOT BETWEEN 1 AND 1500
    OR p_application_url IS DISTINCT FROM p_source_url THEN
    RETURN '{"kind":"unavailable"}'::jsonb;
  END IF;
  receipt := jobsearch_source_stage1.read_jobicy_detail(p_owner, p_fence, p_external_id, p_source_url, p_application_url);
  IF receipt->>'kind' IS DISTINCT FROM 'detail'
    OR (receipt->>'snapshotAt') COLLATE "C" IS DISTINCT FROM p_snapshot_at COLLATE "C" THEN
    RETURN '{"kind":"unavailable"}'::jsonb;
  END IF;
  RETURN receipt - 'ownerId';
END;
$stage$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION jobsearch_source_stage1.jobicy_shared_minimum_fence(uuid),
  jobsearch_source_stage1.read_shared_jobicy_scope(uuid),
  jobsearch_source_stage1.read_shared_jobicy_detail(uuid,bigint,text,text,text,text) FROM PUBLIC;
GRANT USAGE, CREATE ON SCHEMA jobsearch_source_stage1 TO jobsearch_jobicy_shared_read_definer;
GRANT SELECT (provider, fence, lease_until, cooldown_until)
  ON jobsearch_source_stage1.refresh_gate TO jobsearch_jobicy_shared_read_definer;
GRANT SELECT (provider, country, qa_filter, schema_version, latest_attempt_fence,
  latest_attempt_at, latest_attempt_outcome, published_fence, fetched_at, jobs)
  ON jobsearch_source_stage1.scope_snapshot TO jobsearch_jobicy_shared_read_definer;
GRANT SELECT (provider, country, qa_filter, schema_version, owner_id, published_fence,
  external_id, source_url, application_url, recorded_at, read_until, blocks)
  ON jobsearch_source_stage1.jobicy_detail_receipt TO jobsearch_jobicy_shared_read_definer;
GRANT SELECT (singleton, login_oid, owner_reader_oid, owner_writer_oid, configured_owner, enabled, minimum_fence)
  ON jobsearch_source_stage1.jobicy_shared_reader_binding TO jobsearch_jobicy_shared_read_definer;
GRANT SELECT (login_oid, configured_owner, enabled, minimum_fence)
  ON jobsearch_source_stage1.jobicy_reader_binding TO jobsearch_jobicy_shared_read_definer;
GRANT SELECT (login_oid, reader_oid, configured_owner, enabled, minimum_fence)
  ON jobsearch_source_stage1.jobicy_writer_binding TO jobsearch_jobicy_shared_read_definer;
GRANT EXECUTE ON FUNCTION jobsearch_source_stage1.jobicy_shared_minimum_fence(uuid),
  jobsearch_source_stage1.read_jobicy_detail(uuid,bigint,text,text,text) TO jobsearch_jobicy_shared_read_definer;
ALTER FUNCTION jobsearch_source_stage1.read_shared_jobicy_scope(uuid) OWNER TO jobsearch_jobicy_shared_read_definer;
ALTER FUNCTION jobsearch_source_stage1.read_shared_jobicy_detail(uuid,bigint,text,text,text,text) OWNER TO jobsearch_jobicy_shared_read_definer;
REVOKE CREATE ON SCHEMA jobsearch_source_stage1 FROM jobsearch_jobicy_shared_read_definer;
GRANT USAGE ON SCHEMA jobsearch_source_stage1 TO jobsearch_jobicy_shared_reader;
GRANT EXECUTE ON FUNCTION jobsearch_source_stage1.read_shared_jobicy_scope(uuid),
  jobsearch_source_stage1.read_shared_jobicy_detail(uuid,bigint,text,text,text,text) TO jobsearch_jobicy_shared_reader;
--> statement-breakpoint
COMMIT;
