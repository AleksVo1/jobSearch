import type {
  GrammarGapFillExercise,
  GrammarProofreaderExercise,
  GrammarSentenceCombiningExercise,
  GrammarTopic,
  LocalizedText,
} from "../grammar";

function extraGap(id: string, before: string, after: string, answers: string[], hint: LocalizedText): GrammarGapFillExercise {
  return { id, type: "gap_fill", prompt: { en: "Complete the professional sentence with the target structure.", uk: "Доповніть професійне речення цільовою конструкцією." }, sentenceBefore: before, sentenceAfter: after, answers, hint, explanation: hint };
}

function extraCombine(id: string, topicId: string, sources: string[], answers: string[], hint: LocalizedText): GrammarSentenceCombiningExercise {
  return { id, topicId, type: "sentence_combining", prompt: { en: "Combine the ideas into one precise sentence.", uk: "Об’єднайте думки в одне точне речення." }, sourceSentences: sources, answers, hint, explanation: hint };
}

function extraProof(id: string, topicId: string, segments: string[], answers: string[], hint: LocalizedText): GrammarProofreaderExercise {
  return { id, topicId, type: "proofreader", prompt: { en: "Select the incorrect fragment, then rewrite only that fragment.", uk: "Виберіть помилковий фрагмент і перепишіть лише його." }, segments, errorSegmentIndex: 1, answers, hint, explanation: hint };
}

const modalGapExtra = [
  extraGap("b1_modal_04", "Developers", "run unit tests before opening a pull request.", ["should", "should run"], { en: "Use should for a strong recommendation.", uk: "Для наполегливої рекомендації використовуйте should." }),
  extraGap("b1_modal_05", "Guests", "view production customer data.", ["must not", "mustn't", "cannot", "can't"], { en: "Use a negative modal for a firm restriction.", uk: "Для суворого обмеження використайте заперечне модальне дієслово." }),
  extraGap("b1_modal_06", "QA engineers", "reproduce the issue before closing it.", ["must"], { en: "Use must for a mandatory process step.", uk: "Для обов’язкового кроку процесу використайте must." }),
  extraGap("b1_modal_07", "You", "restart the service from this dashboard.", ["can"], { en: "Use can to express available permission.", uk: "Для доступного дозволу використайте can." }),
  extraGap("b1_modal_08", "We", "ignore a failing security check.", ["must not", "mustn't", "should not", "shouldn't"], { en: "Choose a negative modal that blocks unsafe behaviour.", uk: "Оберіть заперечне модальне дієслово для небезпечної дії." }),
  extraGap("b1_modal_09", "The team", "add monitoring before the public launch.", ["should"], { en: "Should presents a professional recommendation.", uk: "Should передає професійну рекомендацію." }),
  extraGap("b1_modal_10", "Only release managers", "approve an emergency rollback.", ["can"], { en: "Can expresses role-based permission.", uk: "Can виражає дозвіл, пов’язаний із роллю." }),
];

const conditionalGapExtra = [
  extraGap("b1p_cond_04", "If the API latency increases, we", "the alert threshold.", ["will review", "'ll review"], { en: "Use will + base verb for a likely future result.", uk: "Для ймовірного наслідку використайте will + базова форма." }),
  extraGap("b1p_cond_05", "If I knew the root cause, I", "a safer fix.", ["would propose", "'d propose", "could propose"], { en: "This hypothetical result needs would or could.", uk: "Гіпотетичний наслідок потребує would або could." }),
  extraGap("b1p_cond_06", "Unless the tests pass, we", "the release.", ["will not approve", "won't approve"], { en: "Unless means if not; use a future result.", uk: "Unless означає if not; використайте майбутній наслідок." }),
  extraGap("b1p_cond_07", "If the team", "more time, it would add contract tests.", ["had"], { en: "Use Past Simple in a second-conditional if-clause.", uk: "У частині з if другого умовного використайте Past Simple." }),
  extraGap("b1p_cond_08", "If we test the backup today, we", "the recovery time tomorrow.", ["will know", "'ll know"], { en: "The achievable action takes the first conditional.", uk: "Для реалістичної дії потрібен перший умовний." }),
  extraGap("b1p_cond_09", "If I", "the interviewer, I would ask for a concrete example.", ["were", "was"], { en: "Use were in formal hypothetical English.", uk: "У формальній гіпотетичній конструкції використовуйте were." }),
  extraGap("b1p_cond_10", "We could ship sooner if the blocker", "resolved.", ["were", "was"], { en: "Use a past form for the hypothetical condition.", uk: "Для гіпотетичної умови використайте минулу форму." }),
];

export const b1ExtraTopics: GrammarTopic[] = [
  {
    id: "b1_modal_requirements",
    level: "B1",
    title: {
      en: "Modal verbs for requirements",
      uk: "Модальні дієслова для вимог",
    },
    summary: {
      en: "Express obligations, recommendations, permissions, and limitations in technical work.",
      uk: "Передавайте обов’язки, рекомендації, дозволи й обмеження в технічній роботі.",
    },
    formula: "subject + must / should / can + base verb",
    markers: ["must", "must not", "should", "should not", "can", "cannot"],
    examples: [
      {
        correct: "We must document every production change.",
        translation: "Ми повинні документувати кожну зміну в production.",
      },
      {
        correct: "You should verify the acceptance criteria first.",
        translation: "Спочатку варто перевірити критерії приймання.",
      },
    ],
    commonMistake: {
      incorrect: "The tester must to reproduce the issue.",
      correct: "The tester must reproduce the issue.",
    },
    exercises: [
      {
        id: "b1_modal_01",
        type: "gap_fill",
        prompt: {
          en: "Complete the requirement with “must” and the verb “document”.",
          uk: "Доповніть вимогу словом “must” і дієсловом “document”.",
        },
        sentenceBefore: "We",
        sentenceAfter: "every production change.",
        answers: ["must document"],
        hint: {
          en: "Use must directly before the base form. Do not add to.",
          uk: "Поставте must безпосередньо перед базовою формою. Не додавайте to.",
        },
        explanation: {
          en: "Must expresses a firm obligation and is followed by the base verb document.",
          uk: "Must виражає чіткий обов’язок і вживається з базовою формою document.",
        },
      },
      {
        id: "b1_modal_02",
        type: "gap_fill",
        prompt: {
          en: "Complete the recommendation with “should” and “verify”.",
          uk: "Доповніть рекомендацію словами “should” і “verify”.",
        },
        sentenceBefore: "You",
        sentenceAfter: "the acceptance criteria before testing.",
        answers: ["should verify"],
        hint: {
          en: "A recommendation uses should + base verb.",
          uk: "Для рекомендації використовуйте should + базова форма дієслова.",
        },
        explanation: {
          en: "Should verify gives professional advice without making it an absolute rule.",
          uk: "Should verify передає професійну рекомендацію, а не абсолютну вимогу.",
        },
      },
      {
        id: "b1_modal_03",
        type: "gap_fill",
        prompt: {
          en: "Complete the sentence with the negative form of “can access”.",
          uk: "Доповніть речення заперечною формою “can access”.",
        },
        sentenceBefore: "External users",
        sentenceAfter: "the internal monitoring dashboard.",
        answers: ["cannot access", "can't access"],
        hint: {
          en: "Use cannot or can’t followed by the base verb access.",
          uk: "Використайте cannot або can’t, а потім базову форму access.",
        },
        explanation: {
          en: "Cannot access describes a permission or capability restriction.",
          uk: "Cannot access описує обмеження дозволу або можливості.",
        },
      },
      ...modalGapExtra,
    ],
  },
  {
    id: "b1_plus_conditionals_risks",
    level: "B1+",
    title: {
      en: "Conditionals for risks and decisions",
      uk: "Умовні речення для ризиків і рішень",
    },
    summary: {
      en: "Discuss likely outcomes, hypothetical options, and safer technical decisions.",
      uk: "Обговорюйте ймовірні наслідки, гіпотетичні варіанти та безпечніші технічні рішення.",
    },
    formula: "If + Present, will + V1 · If + Past, would / could + V1",
    markers: ["if", "unless", "will", "would", "could", "in that case"],
    examples: [
      {
        correct: "If the build fails, we will stop the deployment.",
        translation: "Якщо збірка впаде, ми зупинимо розгортання.",
      },
      {
        correct: "If I had more time, I would automate this regression suite.",
        translation: "Якби я мав більше часу, я б автоматизував цей регресійний набір.",
      },
    ],
    commonMistake: {
      incorrect: "If the deployment will fail, we will roll back.",
      correct: "If the deployment fails, we will roll back.",
    },
    exercises: [
      {
        id: "b1p_cond_01",
        type: "gap_fill",
        prompt: {
          en: "Complete the result clause with the correct form of “notify”.",
          uk: "Доповніть головну частину правильною формою дієслова “notify”.",
        },
        sentenceBefore: "If the nightly build fails, we",
        sentenceAfter: "the release manager immediately.",
        answers: ["will notify", "'ll notify"],
        hint: {
          en: "This is a likely future result: will + base verb.",
          uk: "Це ймовірний майбутній наслідок: will + базова форма.",
        },
        explanation: {
          en: "The first conditional uses Present Simple after if and will notify in the result clause.",
          uk: "У першому умовному після if вживається Present Simple, а в головній частині — will notify.",
        },
      },
      {
        id: "b1p_cond_02",
        type: "gap_fill",
        prompt: {
          en: "Complete the hypothetical result with “would automate”.",
          uk: "Доповніть гіпотетичний наслідок формою “would automate”.",
        },
        sentenceBefore: "If I had more time, I",
        sentenceAfter: "the full regression suite.",
        answers: ["would automate", "'d automate"],
        hint: {
          en: "The situation is hypothetical. Use would + base verb.",
          uk: "Ситуація гіпотетична. Використайте would + базова форма.",
        },
        explanation: {
          en: "The second conditional presents an unreal or unlikely present situation and its result.",
          uk: "Другий умовний описує нереальну або малоймовірну теперішню ситуацію та її наслідок.",
        },
      },
      {
        id: "b1p_cond_03",
        type: "gap_fill",
        prompt: {
          en: "Complete the if-clause with the correct form of “test”.",
          uk: "Доповніть частину з if правильною формою дієслова “test”.",
        },
        sentenceBefore: "We would reduce release risk if we",
        sentenceAfter: "the migration on a production-like environment.",
        answers: ["tested"],
        hint: {
          en: "Would in the result clause signals the second conditional. Use Past Simple after if.",
          uk: "Would у головній частині вказує на другий умовний. Після if використайте Past Simple.",
        },
        explanation: {
          en: "Tested marks the hypothetical condition; would reduce describes its imagined result.",
          uk: "Tested позначає гіпотетичну умову, а would reduce — уявний наслідок.",
        },
      },
      ...conditionalGapExtra,
    ],
  },
];

const modalCombineExtra = [
  extraCombine("b1_modal_combine_04", "b1_modal_requirements", ["The rule is mandatory.", "Every change needs a ticket."], ["Every change must have a ticket."], { en: "Use must to turn the policy into an obligation.", uk: "Використайте must, щоб передати обов’язкове правило." }),
  extraCombine("b1_modal_combine_05", "b1_modal_requirements", ["You have read access.", "You are allowed to view the logs."], ["You can view the logs because you have read access."], { en: "Use can for permission and because for the reason.", uk: "Для дозволу використайте can, а для причини — because." }),
  extraCombine("b1_modal_combine_06", "b1_modal_requirements", ["Do not share this token.", "It is a strict security rule."], ["You must not share this token.", "You mustn't share this token."], { en: "Use must not for a strict prohibition.", uk: "Для суворої заборони використайте must not." }),
  extraCombine("b1_modal_combine_07", "b1_modal_requirements", ["Check the rollback plan.", "This is good advice before deployment."], ["You should check the rollback plan before deployment."], { en: "Use should to express advice.", uk: "Для поради використайте should." }),
  extraCombine("b1_modal_combine_08", "b1_modal_requirements", ["Only admins have permission.", "They reset production passwords."], ["Only admins can reset production passwords."], { en: "Use can for role-based permission.", uk: "Для дозволу за роллю використайте can." }),
  extraCombine("b1_modal_combine_09", "b1_modal_requirements", ["Critical tests are failing.", "Releasing is not allowed."], ["We must not release while critical tests are failing."], { en: "Use must not for the blocked action.", uk: "Для заблокованої дії використайте must not." }),
  extraCombine("b1_modal_combine_10", "b1_modal_requirements", ["Review the metrics first.", "Then decide whether to scale."], ["You should review the metrics before you decide whether to scale."], { en: "Use should and before to order the recommendation.", uk: "Використайте should і before для послідовності рекомендації." }),
];

const conditionalCombineExtra = [
  extraCombine("b1p_cond_combine_04", "b1_plus_conditionals_risks", ["The certificate expires.", "The integration will stop working."], ["If the certificate expires, the integration will stop working."], { en: "Use the first conditional for a realistic risk.", uk: "Для реального ризику використайте перший умовний." }),
  extraCombine("b1p_cond_combine_05", "b1_plus_conditionals_risks", ["I do not own the service.", "I cannot change its alert policy."], ["If I owned the service, I could change its alert policy."], { en: "Use a second conditional for the unreal present situation.", uk: "Для нереальної теперішньої ситуації використайте другий умовний." }),
  extraCombine("b1p_cond_combine_06", "b1_plus_conditionals_risks", ["The smoke tests must pass.", "Otherwise we will not deploy."], ["Unless the smoke tests pass, we will not deploy.", "We will not deploy unless the smoke tests pass."], { en: "Use unless to mean if the tests do not pass.", uk: "Використайте unless у значенні якщо тести не пройдуть." }),
  extraCombine("b1p_cond_combine_07", "b1_plus_conditionals_risks", ["We may add caching.", "Response time will improve."], ["If we add caching, response time will improve."], { en: "Use Present Simple after if and will for the result.", uk: "Після if використайте Present Simple, а для наслідку — will." }),
  extraCombine("b1p_cond_combine_08", "b1_plus_conditionals_risks", ["The team has no staging clone.", "Testing the migration is harder."], ["If the team had a staging clone, testing the migration would be easier."], { en: "Present the alternative as a second conditional.", uk: "Передайте альтернативу через другий умовний." }),
  extraCombine("b1p_cond_combine_09", "b1_plus_conditionals_risks", ["Monitor the queue depth.", "Then you will detect overload earlier."], ["If you monitor the queue depth, you will detect overload earlier."], { en: "Use the first conditional for an achievable action and benefit.", uk: "Для реалістичної дії та користі використайте перший умовний." }),
  extraCombine("b1p_cond_combine_10", "b1_plus_conditionals_risks", ["I am not the release manager.", "I would postpone this deployment."], ["If I were the release manager, I would postpone this deployment."], { en: "Use If I were for a hypothetical role.", uk: "Для гіпотетичної ролі використайте If I were." }),
];

export const b1ExtraSentenceCombiningExercises: GrammarSentenceCombiningExercise[] = [
  {
    id: "b1_modal_combine_01",
    topicId: "b1_modal_requirements",
    type: "sentence_combining",
    prompt: {
      en: "Combine the rule using “must”.",
      uk: "Об’єднайте правило за допомогою “must”.",
    },
    sourceSentences: ["Every production change requires documentation.", "This is mandatory."],
    answers: ["We must document every production change."],
    hint: {
      en: "Express the mandatory rule as must + document.",
      uk: "Передайте обов’язкове правило через must + document.",
    },
    explanation: {
      en: "Must turns the policy into a direct obligation.",
      uk: "Must перетворює політику на пряму вимогу.",
    },
  },
  {
    id: "b1_modal_combine_02",
    topicId: "b1_modal_requirements",
    type: "sentence_combining",
    prompt: {
      en: "Combine the recommendation using “should” and “before”.",
      uk: "Об’єднайте рекомендацію за допомогою “should” і “before”.",
    },
    sourceSentences: ["Verify the acceptance criteria.", "Start exploratory testing after that."],
    answers: ["You should verify the acceptance criteria before you start exploratory testing."],
    hint: {
      en: "Start with You should verify, then add the sequence with before.",
      uk: "Почніть з You should verify, а послідовність додайте через before.",
    },
    explanation: {
      en: "Should presents the first step as professional advice.",
      uk: "Should подає перший крок як професійну рекомендацію.",
    },
  },
  {
    id: "b1_modal_combine_03",
    topicId: "b1_modal_requirements",
    type: "sentence_combining",
    prompt: {
      en: "Combine the permission and condition using “can” and “if”.",
      uk: "Об’єднайте дозвіл і умову за допомогою “can” та “if”.",
    },
    sourceSentences: ["You have reviewer access.", "You are allowed to approve the pull request."],
    answers: ["You can approve the pull request if you have reviewer access."],
    hint: {
      en: "Use can approve for permission and if for the condition.",
      uk: "Для дозволу використайте can approve, а для умови — if.",
    },
    explanation: {
      en: "Can expresses permission that depends on the access condition.",
      uk: "Can виражає дозвіл, який залежить від умови доступу.",
    },
  },
  {
    id: "b1p_cond_combine_01",
    topicId: "b1_plus_conditionals_risks",
    type: "sentence_combining",
    prompt: {
      en: "Combine the likely condition and result.",
      uk: "Об’єднайте ймовірну умову та наслідок.",
    },
    sourceSentences: ["The logs may be missing.", "The investigation will be delayed."],
    answers: ["If the logs are missing, the investigation will be delayed."],
    hint: {
      en: "Use Present Simple after if and will in the result.",
      uk: "Після if використайте Present Simple, а в наслідку — will.",
    },
    explanation: {
      en: "The first conditional connects a realistic risk with its future consequence.",
      uk: "Перший умовний поєднує реальний ризик із його майбутнім наслідком.",
    },
  },
  {
    id: "b1p_cond_combine_02",
    topicId: "b1_plus_conditionals_risks",
    type: "sentence_combining",
    prompt: {
      en: "Combine the hypothetical condition and result.",
      uk: "Об’єднайте гіпотетичну умову та наслідок.",
    },
    sourceSentences: ["I do not have admin access.", "I cannot reproduce the production issue."],
    answers: ["If I had admin access, I could reproduce the production issue."],
    hint: {
      en: "Change the unreal present condition to if I had and use could in the result.",
      uk: "Передайте нереальну теперішню умову через if I had, а в наслідку використайте could.",
    },
    explanation: {
      en: "The second conditional explains what would be possible under a different present condition.",
      uk: "Другий умовний пояснює, що було б можливим за іншої теперішньої умови.",
    },
  },
  {
    id: "b1p_cond_combine_03",
    topicId: "b1_plus_conditionals_risks",
    type: "sentence_combining",
    prompt: {
      en: "Combine the action and likely benefit using the first conditional.",
      uk: "Об’єднайте дію та ймовірну користь через перший умовний.",
    },
    sourceSentences: ["We test the integration earlier.", "We will catch defects before release."],
    answers: ["If we test the integration earlier, we will catch defects before release."],
    hint: {
      en: "Put the action after if in Present Simple.",
      uk: "Поставте дію після if у Present Simple.",
    },
    explanation: {
      en: "The first conditional describes the probable benefit of an achievable action.",
      uk: "Перший умовний описує ймовірну користь від реалістичної дії.",
    },
  },
  ...modalCombineExtra,
  ...conditionalCombineExtra,
];

const modalProofExtra = [
  extraProof("b1_modal_proof_04", "b1_modal_requirements", ["Every hotfix ", "must to include", " a rollback plan."], ["must include"], { en: "A modal is followed by the base verb without to.", uk: "Після модального дієслова вживається базова форма без to." }),
  extraProof("b1_modal_proof_05", "b1_modal_requirements", ["Only owners ", "can approves", " access requests."], ["can approve"], { en: "Use the base form after can.", uk: "Після can використовуйте базову форму." }),
  extraProof("b1_modal_proof_06", "b1_modal_requirements", ["You ", "should to verify", " the checksum first."], ["should verify"], { en: "Remove to after should.", uk: "Приберіть to після should." }),
  extraProof("b1_modal_proof_07", "b1_modal_requirements", ["External users ", "mustn't to see", " internal comments."], ["mustn't see", "must not see"], { en: "Must not takes the base verb directly.", uk: "Після must not одразу вживається базова форма." }),
  extraProof("b1_modal_proof_08", "b1_modal_requirements", ["The team ", "can to restore", " the previous version."], ["can restore"], { en: "Can is followed by restore, not to restore.", uk: "Після can потрібне restore, а не to restore." }),
  extraProof("b1_modal_proof_09", "b1_modal_requirements", ["We ", "shouldn't ignoring", " repeated flaky failures."], ["shouldn't ignore", "should not ignore"], { en: "Use the base verb after should not.", uk: "Після should not використовуйте базову форму." }),
  extraProof("b1_modal_proof_10", "b1_modal_requirements", ["A reviewer ", "must signs", " the release checklist."], ["must sign"], { en: "The verb after must has no -s ending.", uk: "Дієслово після must не має закінчення -s." }),
];

const conditionalProofExtra = [
  extraProof("b1p_cond_proof_04", "b1_plus_conditionals_risks", ["If latency ", "will increase", ", the alert will fire."], ["increases"], { en: "Use Present Simple in a first-conditional if-clause.", uk: "У частині з if першого умовного використовуйте Present Simple." }),
  extraProof("b1p_cond_proof_05", "b1_plus_conditionals_risks", ["If I ", "would own", " the service, I would change the threshold."], ["owned"], { en: "Use Past Simple, not would, after if.", uk: "Після if використовуйте Past Simple, а не would." }),
  extraProof("b1p_cond_proof_06", "b1_plus_conditionals_risks", ["Unless the tests ", "won't pass", ", we cannot release."], ["pass"], { en: "Unless already contains the negative meaning.", uk: "Unless уже містить заперечне значення." }),
  extraProof("b1p_cond_proof_07", "b1_plus_conditionals_risks", ["If the cache were larger, it ", "will store", " more responses."], ["would store", "could store"], { en: "Match the hypothetical condition with would or could.", uk: "Узгодьте гіпотетичну умову з would або could." }),
  extraProof("b1p_cond_proof_08", "b1_plus_conditionals_risks", ["If we ", "will add", " tracing, we will diagnose failures faster."], ["add"], { en: "The if-clause takes Present Simple.", uk: "У частині з if потрібен Present Simple." }),
  extraProof("b1p_cond_proof_09", "b1_plus_conditionals_risks", ["If I ", "was you", ", I would ask for another review."], ["were you"], { en: "Use were in the formal phrase If I were you.", uk: "У формальній фразі If I were you використовуйте were." }),
  extraProof("b1p_cond_proof_10", "b1_plus_conditionals_risks", ["We would catch the regression if we ", "test", " the full workflow."], ["tested"], { en: "A second-conditional if-clause needs Past Simple.", uk: "У частині з if другого умовного потрібен Past Simple." }),
];

export const b1ExtraProofreaderExercises: GrammarProofreaderExercise[] = [
  {
    id: "b1_modal_proof_01",
    topicId: "b1_modal_requirements",
    type: "proofreader",
    prompt: {
      en: "Select the incorrect fragment, then rewrite only that fragment.",
      uk: "Виберіть помилковий фрагмент, а потім перепишіть лише його.",
    },
    segments: ["Before release, the team ", "must to fix", " all critical defects."],
    errorSegmentIndex: 1,
    answers: ["must fix"],
    hint: {
      en: "Must is followed directly by the base verb.",
      uk: "Після must одразу вживається базова форма дієслова.",
    },
    explanation: {
      en: "Remove to: the correct modal structure is must fix.",
      uk: "Приберіть to: правильна модальна конструкція — must fix.",
    },
  },
  {
    id: "b1_modal_proof_02",
    topicId: "b1_modal_requirements",
    type: "proofreader",
    prompt: {
      en: "Select the incorrect fragment, then rewrite only that fragment.",
      uk: "Виберіть помилковий фрагмент, а потім перепишіть лише його.",
    },
    segments: ["The reviewer ", "should verifies", " the rollback plan before approval."],
    errorSegmentIndex: 1,
    answers: ["should verify"],
    hint: {
      en: "After should, the verb stays in its base form.",
      uk: "Після should дієслово залишається в базовій формі.",
    },
    explanation: {
      en: "Modal verbs do not take the third-person -s ending on the following verb.",
      uk: "Після модального дієслова наступне дієслово не отримує закінчення -s.",
    },
  },
  {
    id: "b1_modal_proof_03",
    topicId: "b1_modal_requirements",
    type: "proofreader",
    prompt: {
      en: "Select the incorrect fragment, then rewrite only that fragment.",
      uk: "Виберіть помилковий фрагмент, а потім перепишіть лише його.",
    },
    segments: ["Only administrators ", "can accesses", " the audit log."],
    errorSegmentIndex: 1,
    answers: ["can access"],
    hint: {
      en: "Use the base form access after can.",
      uk: "Після can використайте базову форму access.",
    },
    explanation: {
      en: "Can access is the correct structure for ability or permission.",
      uk: "Can access — правильна конструкція для можливості або дозволу.",
    },
  },
  {
    id: "b1p_cond_proof_01",
    topicId: "b1_plus_conditionals_risks",
    type: "proofreader",
    prompt: {
      en: "Select the incorrect fragment, then rewrite only that fragment.",
      uk: "Виберіть помилковий фрагмент, а потім перепишіть лише його.",
    },
    segments: ["If the deployment ", "will fail", ", we will roll back immediately."],
    errorSegmentIndex: 1,
    answers: ["fails"],
    hint: {
      en: "Do not use will in the if-clause of the first conditional.",
      uk: "Не використовуйте will у частині з if першого умовного.",
    },
    explanation: {
      en: "Use Present Simple after if: If the deployment fails.",
      uk: "Після if використовуйте Present Simple: If the deployment fails.",
    },
  },
  {
    id: "b1p_cond_proof_02",
    topicId: "b1_plus_conditionals_risks",
    type: "proofreader",
    prompt: {
      en: "Select the incorrect fragment, then rewrite only that fragment.",
      uk: "Виберіть помилковий фрагмент, а потім перепишіть лише його.",
    },
    segments: ["If ", "I would know", " the root cause, I would explain it to the team."],
    errorSegmentIndex: 1,
    answers: ["I knew"],
    hint: {
      en: "The if-clause of the second conditional uses Past Simple, not would.",
      uk: "У частині з if другого умовного використовується Past Simple, а не would.",
    },
    explanation: {
      en: "Use If I knew for the hypothetical condition and would explain for its result.",
      uk: "Для гіпотетичної умови використовуйте If I knew, а для наслідку — would explain.",
    },
  },
  {
    id: "b1p_cond_proof_03",
    topicId: "b1_plus_conditionals_risks",
    type: "proofreader",
    prompt: {
      en: "Select the incorrect fragment, then rewrite only that fragment.",
      uk: "Виберіть помилковий фрагмент, а потім перепишіть лише його.",
    },
    segments: ["If we had a staging environment, ", "we will test", " the migration there first."],
    errorSegmentIndex: 1,
    answers: ["we would test", "we'd test"],
    hint: {
      en: "The past form had signals a hypothetical second conditional result.",
      uk: "Форма had вказує на гіпотетичний наслідок другого умовного.",
    },
    explanation: {
      en: "Match If we had with we would test.",
      uk: "Узгодьте If we had із формою we would test.",
    },
  },
  ...modalProofExtra,
  ...conditionalProofExtra,
];
