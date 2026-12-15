-- Run only after staged 0029 in the intended database. Provision LOGIN and
-- its credential separately. Substitute the same UUID configured in the Jobicy
-- owner deployment; no viewer UUID, connection URL or password belongs here.
BEGIN;
SET LOCAL search_path = pg_catalog, pg_temp;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '15s';
SELECT pg_catalog.pg_advisory_xact_lock(1246708297, 20261214);

DO $jobicy_bind_shared$
DECLARE
  input_owner constant text := '<SUPABASE_OWNER_UUID>';
  owner_id uuid;
  shared_oid oid;
  reader_oid oid;
  writer_oid oid;
  existing record;
BEGIN
  IF input_owner !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' THEN
    RAISE EXCEPTION 'Use the existing Jobicy operator UUID for this database.';
  END IF;
  owner_id := input_owner::uuid;
  SELECT s.oid INTO STRICT shared_oid FROM pg_catalog.pg_roles s
    WHERE s.rolname = 'jobsearch_jobicy_shared_reader' AND s.rolcanlogin AND NOT s.rolinherit
      AND NOT (s.rolsuper OR s.rolbypassrls OR s.rolcreatedb OR s.rolcreaterole OR s.rolreplication)
      AND NOT EXISTS (SELECT FROM pg_catalog.pg_auth_members m WHERE m.member = s.oid);
  SELECT r.oid, w.oid INTO STRICT reader_oid, writer_oid
    FROM jobsearch_source_stage1.jobicy_reader_binding b
    JOIN jobsearch_source_stage1.jobicy_writer_binding wb ON wb.reader_oid = b.login_oid
    JOIN pg_catalog.pg_roles r ON r.oid = b.login_oid
    JOIN pg_catalog.pg_roles w ON w.oid = wb.login_oid
    WHERE b.enabled AND wb.enabled AND b.configured_owner = owner_id AND wb.configured_owner = owner_id
      AND r.rolname = 'jobsearch_jobicy_reader' AND w.rolname = 'jobsearch_jobicy_writer'
      AND r.rolcanlogin AND w.rolcanlogin;
  IF EXISTS (
    SELECT FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname IN ('public', 'auth', 'storage', 'jobsearch_source_stage1') AND c.relkind IN ('r','p','v','m','f')
      AND (pg_catalog.has_table_privilege(shared_oid, c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
        OR pg_catalog.has_any_column_privilege(shared_oid, c.oid, 'SELECT,INSERT,UPDATE,REFERENCES'))
  ) THEN
    RAISE EXCEPTION 'Unexpected privileges on application data. No audience changes were made.';
  END IF;
  SELECT a.* INTO existing FROM jobsearch_source_stage1.jobicy_shared_reader_binding a WHERE a.singleton;
  IF FOUND THEN
    IF existing.configured_owner IS DISTINCT FROM owner_id OR existing.login_oid IS DISTINCT FROM shared_oid
      OR existing.owner_reader_oid IS DISTINCT FROM reader_oid OR existing.owner_writer_oid IS DISTINCT FROM writer_oid THEN
      RAISE EXCEPTION 'A different shared Jobicy binding already exists. Nothing was changed.';
    END IF;
    IF existing.enabled THEN
      RAISE NOTICE 'Shared Jobicy binding already enabled; publication fence unchanged.';
      RETURN;
    END IF;
    UPDATE jobsearch_source_stage1.jobicy_shared_reader_binding SET enabled = true WHERE singleton;
  ELSE
    INSERT INTO jobsearch_source_stage1.jobicy_shared_reader_binding
      (login_oid, owner_reader_oid, owner_writer_oid, configured_owner, enabled)
    VALUES (shared_oid, reader_oid, writer_oid, owner_id, true);
  END IF;
  RAISE NOTICE 'Shared Jobicy binding enabled. A later successful operator refresh is required.';
END
$jobicy_bind_shared$;
COMMIT;
