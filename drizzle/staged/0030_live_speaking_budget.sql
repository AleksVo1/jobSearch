-- Staged only. Deliberately absent from the migration journal. One dedicated
-- Workers Free account, one shared counter, one writer. No transcripts or audio.
BEGIN;
CREATE ROLE jobsearch_voice_budget_writer NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS NOREPLICATION;
CREATE SCHEMA jobsearch_voice_private;
REVOKE ALL ON SCHEMA jobsearch_voice_private FROM PUBLIC;
CREATE TABLE jobsearch_voice_private.budget (
  singleton boolean PRIMARY KEY CHECK (singleton),
  utc_day date NOT NULL,
  attempts smallint NOT NULL CHECK (attempts BETWEEN 0 AND 64),
  actors jsonb NOT NULL CHECK (jsonb_typeof(actors) = 'object')
);
REVOKE ALL ON TABLE jobsearch_voice_private.budget FROM PUBLIC;
INSERT INTO jobsearch_voice_private.budget VALUES (true, (clock_timestamp() AT TIME ZONE 'UTC')::date, 0, '{}');

-- Never refund a failed attempt: either inference request may have been billed.
-- 64 shared reservations/day; 8/actor/day. Daily HMACs, replaced on next use.
CREATE FUNCTION jobsearch_voice_private.reserve(actor text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, jobsearch_voice_private, pg_temp AS $fn$
DECLARE
  b jobsearch_voice_private.budget%ROWTYPE;
  utc_now timestamp;
  used integer;
BEGIN
  IF actor IS NULL OR actor !~ '^[a-f0-9]{64}$' THEN RETURN 'disabled'; END IF;
  SELECT * INTO b FROM jobsearch_voice_private.budget WHERE singleton FOR UPDATE;
  IF NOT FOUND THEN RETURN 'disabled'; END IF;
  utc_now := clock_timestamp() AT TIME ZONE 'UTC';
  IF b.utc_day > utc_now::date OR utc_now::time >= time '23:59:00' THEN RETURN 'busy'; END IF;
  IF b.utc_day < utc_now::date THEN
    b.attempts := 0;
    b.actors := '{}';
  END IF;
  used := COALESCE((b.actors ->> actor)::int, 0);
  IF b.attempts >= 64 OR used >= 8 THEN RETURN 'quota'; END IF;
  UPDATE jobsearch_voice_private.budget SET utc_day = utc_now::date, attempts = b.attempts + 1,
    actors = jsonb_set(b.actors, ARRAY[actor], to_jsonb(used + 1)) WHERE singleton;
  IF NOT FOUND THEN RETURN 'disabled'; END IF;
  RETURN 'granted';
END
$fn$;
REVOKE ALL ON FUNCTION jobsearch_voice_private.reserve(text) FROM PUBLIC;
GRANT USAGE ON SCHEMA jobsearch_voice_private TO jobsearch_voice_budget_writer;
GRANT EXECUTE ON FUNCTION jobsearch_voice_private.reserve(text) TO jobsearch_voice_budget_writer;
COMMIT;
