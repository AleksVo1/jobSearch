import type {
  GrammarProofreaderExercise,
  GrammarSentenceCombiningExercise,
  GrammarTopic,
} from "../grammar";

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
    ],
  },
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
];
