INSERT INTO "english_grammar_topics" (
  "id",
  "level",
  "title",
  "summary",
  "rule",
  "typical_errors",
  "exercise_types",
  "sort_order"
) VALUES (
  'a2_present_simple_roles',
  'a2',
  '{"en":"Present Simple for roles and routines","uk":"Present Simple для ролей і робочих рутин"}'::jsonb,
  '{"en":"Describe responsibilities, tools, and recurring tasks in a clear professional way.","uk":"Чітко описуйте обов’язки, інструменти та регулярні робочі задачі."}'::jsonb,
  '{"formula":"I / we / you / they + V1 · he / she / it + V-s","markers":["usually","often","every day","always","sometimes","never"]}'::jsonb,
  '[{"incorrect":"She check the acceptance criteria.","correct":"She checks the acceptance criteria."}]'::jsonb,
  ARRAY['gap_fill', 'sentence_combining', 'proofreader'],
  5
) ON CONFLICT ("id") DO NOTHING;
