-- Generated operator script. Do not add passwords or connection URLs here.
-- Preview/staging only: open the SQL Editor in the isolated test Supabase project.
-- Replace this script's single owner UUID placeholder with the existing Preview user's ID.
-- Safe rerun: same installation is kept; different owner/partial prior setup stops.
BEGIN;
SET LOCAL search_path = pg_catalog, pg_temp;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '35s';
SELECT pg_catalog.pg_advisory_xact_lock(1246708297, 20261214);

DO $jobicy_preview_setup$
DECLARE
  input_owner constant text := '<SUPABASE_OWNER_UUID>';
  owner_id uuid;
  reader_oid oid;
  writer_oid oid;
  ownership_ok boolean;
  existing record;
BEGIN
  IF input_owner !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' THEN
    RAISE EXCEPTION 'Replace the owner UUID placeholder with the existing Preview Supabase user ID (lowercase).';
  END IF;
  owner_id := input_owner::uuid;
  IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles r WHERE r.rolname = CURRENT_USER AND (r.rolcreaterole OR r.rolsuper)) THEN
    RAISE EXCEPTION 'This setup requires the administrator of the intended Preview database, with CREATEROLE.';
  END IF;
  IF pg_catalog.to_regclass('auth.users') IS NULL THEN
    RAISE EXCEPTION 'This is not an initialized Supabase Auth database. Check the Preview project.';
  END IF;
  IF NOT EXISTS (SELECT FROM auth.users u WHERE u.id = owner_id) THEN
    RAISE EXCEPTION 'Owner UUID not found in this project. Check the Preview project and user ID.';
  END IF;

  IF pg_catalog.to_regclass('jobsearch_source_stage1.jobicy_preview_install') IS NOT NULL THEN
    SELECT m.* INTO existing FROM jobsearch_source_stage1.jobicy_preview_install m WHERE m.singleton;
    IF NOT FOUND OR existing.version IS DISTINCT FROM 1 OR existing.configured_owner IS DISTINCT FROM owner_id THEN
      RAISE EXCEPTION 'Jobicy setup belongs to a different owner/version. Nothing was changed.';
    END IF;
    SELECT EXISTS (
      SELECT FROM jobsearch_source_stage1.jobicy_reader_binding b
      JOIN jobsearch_source_stage1.jobicy_writer_binding w ON w.reader_oid = b.login_oid
      JOIN pg_catalog.pg_roles r ON r.oid = b.login_oid
      JOIN pg_catalog.pg_roles s ON s.oid = w.login_oid
      WHERE b.configured_owner = owner_id AND w.configured_owner = owner_id
        AND b.login_oid = existing.reader_oid AND w.login_oid = existing.writer_oid
        AND r.rolname = 'jobsearch_jobicy_reader' AND s.rolname = 'jobsearch_jobicy_writer'
    ) INTO ownership_ok;
    IF NOT ownership_ok THEN RAISE EXCEPTION 'Existing installation is inconsistent. Nothing was changed.'; END IF;
    RAISE NOTICE 'Existing Jobicy setup verified. No passwords, login state, permissions, bindings or cache changed.';
    RETURN;
  END IF;
  IF pg_catalog.to_regnamespace('jobsearch_source_stage1') IS NOT NULL
    OR EXISTS (
      SELECT FROM pg_catalog.pg_roles r WHERE r.rolname IN (
        'jobsearch_jobicy_reader', 'jobsearch_jobicy_writer', 'jobsearch_jobicy_read_definer', 'jobsearch_jobicy_write_definer'
      )
    )
  THEN
    RAISE EXCEPTION 'An unmanaged Jobicy schema or role already exists. No automatic adoption or overwrite.';
  END IF;

  -- PostgreSQL 16+ CREATEROLE normally receives ADMIN but not SET ROLE on a
  -- role it creates. Its grants on the two new definer roles also need INHERIT.
  IF pg_catalog.current_setting('server_version_num')::integer >= 160000 THEN
    PERFORM pg_catalog.set_config('createrole_self_grant', 'set, inherit', true);
  END IF;
  EXECUTE $jobicy_stage_ddl$
-- @JOBICY_DDL@
$jobicy_stage_ddl$;

  -- These roles must be LOGIN while their fenced bindings are inserted. The
  -- entire transaction is still invisible to other sessions. They commit
  -- NOLOGIN with no password; provision their credentials outside SQL Editor.
  CREATE ROLE jobsearch_jobicy_reader LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD NULL;
  CREATE ROLE jobsearch_jobicy_writer LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD NULL;

  SELECT r.oid INTO STRICT reader_oid FROM pg_catalog.pg_roles r WHERE r.rolname = 'jobsearch_jobicy_reader';
  SELECT r.oid INTO STRICT writer_oid FROM pg_catalog.pg_roles r WHERE r.rolname = 'jobsearch_jobicy_writer';
  IF EXISTS (
    SELECT FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname IN ('public','auth','storage') AND c.relkind IN ('r','p','v','m','f')
      AND (pg_catalog.has_table_privilege(reader_oid, c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
        OR pg_catalog.has_table_privilege(writer_oid, c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
        OR pg_catalog.has_any_column_privilege(reader_oid, c.oid, 'SELECT,INSERT,UPDATE,REFERENCES')
        OR pg_catalog.has_any_column_privilege(writer_oid, c.oid, 'SELECT,INSERT,UPDATE,REFERENCES'))
  ) THEN
    RAISE EXCEPTION 'Default grants give a Jobicy role access to another application schema. No changes were installed.';
  END IF;

  GRANT USAGE ON SCHEMA jobsearch_source_stage1 TO jobsearch_jobicy_reader, jobsearch_jobicy_writer;
  GRANT EXECUTE ON FUNCTION jobsearch_source_stage1.read_owned_jobicy_scope(uuid),
    jobsearch_source_stage1.read_owned_jobicy_detail(uuid,bigint,text,text,text,text) TO jobsearch_jobicy_reader;
  GRANT EXECUTE ON FUNCTION jobsearch_source_stage1.write_owned_jobicy(uuid,text,bigint,jsonb,jsonb,bigint) TO jobsearch_jobicy_writer;

  INSERT INTO jobsearch_source_stage1.jobicy_reader_binding(login_oid, configured_owner, enabled)
    VALUES (reader_oid, owner_id, true);
  INSERT INTO jobsearch_source_stage1.jobicy_writer_binding(login_oid, reader_oid, configured_owner, enabled)
    VALUES (writer_oid, reader_oid, owner_id, true);
  ALTER ROLE jobsearch_jobicy_reader NOLOGIN;
  ALTER ROLE jobsearch_jobicy_writer NOLOGIN;

  CREATE TABLE jobsearch_source_stage1.jobicy_preview_install (
    singleton boolean PRIMARY KEY CHECK (singleton),
    version smallint NOT NULL CHECK (version = 1),
    configured_owner uuid NOT NULL,
    reader_oid oid NOT NULL,
    writer_oid oid NOT NULL CHECK (reader_oid <> writer_oid)
  );
  REVOKE ALL ON jobsearch_source_stage1.jobicy_preview_install FROM PUBLIC;
  INSERT INTO jobsearch_source_stage1.jobicy_preview_install
    VALUES (true, 1, owner_id, reader_oid, writer_oid);
  RAISE NOTICE 'Jobicy Preview schema and bindings installed. Both app roles remain NOLOGIN and passwordless.';
END
$jobicy_preview_setup$;
COMMIT;

-- SQL Editor's final result is safe to display: no UUID, passwords or DSNs.
SELECT r.rolname AS role, r.rolcanlogin AS login_enabled
FROM pg_catalog.pg_roles r
WHERE r.rolname IN ('jobsearch_jobicy_reader','jobsearch_jobicy_writer')
ORDER BY r.rolname;
