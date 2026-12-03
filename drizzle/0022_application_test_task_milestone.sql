ALTER TABLE IF EXISTS "public"."application_pipeline_events"
  DROP CONSTRAINT IF EXISTS "application_pipeline_events_stage_check";

ALTER TABLE IF EXISTS "public"."application_pipeline_events"
  ADD CONSTRAINT "application_pipeline_events_stage_check"
  CHECK ("stage" IN ('applied', 'screening', 'technical', 'test_task', 'offer'));
