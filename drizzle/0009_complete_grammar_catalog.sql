INSERT INTO "english_grammar_topics" (
  "id", "level", "title", "summary", "rule", "typical_errors",
  "exercise_types", "sort_order"
) VALUES
  (
    'a2_present_simple_roles', 'a2',
    '{"en":"Present Simple for roles and routines","uk":"Present Simple для ролей і робочих рутин"}'::jsonb,
    '{"en":"Describe responsibilities, tools, and recurring tasks.","uk":"Описуйте обов’язки, інструменти та регулярні задачі."}'::jsonb,
    '{"formula":"I / we / you / they + V1 · he / she / it + V-s"}'::jsonb,
    '[{"incorrect":"She check the acceptance criteria.","correct":"She checks the acceptance criteria."}]'::jsonb,
    ARRAY['gap_fill', 'sentence_combining', 'proofreader'], 5
  ),
  (
    'a2_past_simple_projects', 'a2',
    '{"en":"Past Simple for completed projects","uk":"Past Simple для завершених проєктів"}'::jsonb,
    '{"en":"Explain what you did and what happened next.","uk":"Пояснюйте, що ви зробили та що відбулося далі."}'::jsonb,
    '{"formula":"subject + V2 / did not + V1"}'::jsonb,
    '[{"incorrect":"I did not tested the fix.","correct":"I did not test the fix."}]'::jsonb,
    ARRAY['gap_fill', 'sentence_combining', 'proofreader'], 10
  ),
  (
    'a2_everyday_prepositions', 'a2',
    '{"en":"Everyday time and place prepositions","uk":"Прийменники часу й місця на щодень"}'::jsonb,
    '{"en":"Choose in, on, and at in common situations.","uk":"Правильно обирайте in, on та at у типових ситуаціях."}'::jsonb,
    '{"formula":"at + precise point · on + day/date · in + period/area"}'::jsonb,
    '[{"incorrect":"The interview is in Monday.","correct":"The interview is on Monday."}]'::jsonb,
    ARRAY['gap_fill', 'sentence_combining', 'proofreader'], 15
  ),
  (
    'b1_modal_requirements', 'b1',
    '{"en":"Modal verbs for requirements","uk":"Модальні дієслова для вимог"}'::jsonb,
    '{"en":"Express obligations, recommendations, and permissions clearly.","uk":"Чітко передавайте обов’язки, рекомендації та дозволи."}'::jsonb,
    '{"formula":"subject + must / should / can + base verb"}'::jsonb,
    '[{"incorrect":"The tester must to reproduce the issue.","correct":"The tester must reproduce the issue."}]'::jsonb,
    ARRAY['gap_fill', 'sentence_combining', 'proofreader'], 20
  ),
  (
    'b1_plus_conditionals_risks', 'b1_plus',
    '{"en":"Conditionals for risks and decisions","uk":"Умовні речення для ризиків і рішень"}'::jsonb,
    '{"en":"Discuss likely outcomes and alternative actions.","uk":"Обговорюйте ймовірні наслідки й альтернативні дії."}'::jsonb,
    '{"formula":"If + Present, will + V1 · If + Past, would / could + V1"}'::jsonb,
    '[{"incorrect":"If the deployment will fail, we will roll back.","correct":"If the deployment fails, we will roll back."}]'::jsonb,
    ARRAY['gap_fill', 'sentence_combining', 'proofreader'], 30
  ),
  (
    'b2_passive_reporting', 'b2',
    '{"en":"Passive voice for reports and incidents","uk":"Пасивний стан для звітів та інцидентів"}'::jsonb,
    '{"en":"Keep reports objective and focus on actions and results.","uk":"Пишіть об’єктивні звіти з фокусом на діях і результатах."}'::jsonb,
    '{"formula":"be + past participle (V3)"}'::jsonb,
    '[{"incorrect":"The issue was detect in production.","correct":"The issue was detected in production."}]'::jsonb,
    ARRAY['gap_fill', 'sentence_combining', 'proofreader'], 40
  ),
  (
    'b2_complex_ideas', 'b2',
    '{"en":"Linking complex ideas","uk":"Поєднання складних думок"}'::jsonb,
    '{"en":"Build clear arguments with contrast, cause, and concession.","uk":"Будуйте чіткі аргументи через контраст, причину та поступку."}'::jsonb,
    '{"formula":"although + clause · despite + noun / V-ing · whereas + clause"}'::jsonb,
    '[{"incorrect":"Despite the build failed, we continued testing.","correct":"Although the build failed, we continued testing."}]'::jsonb,
    ARRAY['gap_fill', 'sentence_combining', 'proofreader'], 50
  ),
  (
    'c1_hedging_diplomacy', 'c1',
    '{"en":"Hedging and diplomatic disagreement","uk":"Пом’якшення та дипломатична незгода"}'::jsonb,
    '{"en":"Challenge ideas precisely without sounding confrontational.","uk":"Точно заперечуйте ідеї без конфронтаційного тону."}'::jsonb,
    '{"formula":"It seems / appears that… · might / may… · I would suggest…"}'::jsonb,
    '[{"incorrect":"You are wrong about the release risk.","correct":"I am not sure the current assessment fully reflects the release risk."}]'::jsonb,
    ARRAY['gap_fill', 'sentence_combining', 'proofreader'], 60
  ),
  (
    'c1_inversion_emphasis', 'c1',
    '{"en":"Inversion for emphasis","uk":"Інверсія для підсилення"}'::jsonb,
    '{"en":"Use advanced emphasis in formal speech and writing.","uk":"Використовуйте просунуте підсилення у формальному мовленні й письмі."}'::jsonb,
    '{"formula":"negative adverbial + auxiliary + subject + verb"}'::jsonb,
    '[{"incorrect":"Rarely we encounter this race condition.","correct":"Rarely do we encounter this race condition."}]'::jsonb,
    ARRAY['gap_fill', 'sentence_combining', 'proofreader'], 70
  )
ON CONFLICT ("id") DO NOTHING;
