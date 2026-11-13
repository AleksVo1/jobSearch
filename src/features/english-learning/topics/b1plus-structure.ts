import type {
  GrammarGapFillExercise,
  GrammarProofreaderExercise,
  GrammarSentenceCombiningExercise,
  GrammarTopic,
} from "../grammar";

type GapSeed = [before: string, after: string, answers: string[]];
type CombineSeed = [sources: string[], answers: string[]];
type ProofSeed = [
  before: string,
  incorrect: string,
  after: string,
  answers: string[],
];

const localized = (en: string, uk: string) => ({ en, uk });

function makeGaps(
  prefix: string,
  rows: GapSeed[],
  hint: ReturnType<typeof localized>,
): GrammarGapFillExercise[] {
  return rows.map(([sentenceBefore, sentenceAfter, answers], index) => ({
    id: `${prefix}_gap_${String(index + 1).padStart(2, "0")}`,
    type: "gap_fill",
    prompt: localized(
      "Complete the sentence with the correct target structure.",
      "Доповніть речення правильною цільовою конструкцією.",
    ),
    sentenceBefore,
    sentenceAfter,
    answers,
    hint,
    explanation: hint,
  }));
}

function makeCombines(
  prefix: string,
  topicId: string,
  rows: CombineSeed[],
  hint: ReturnType<typeof localized>,
): GrammarSentenceCombiningExercise[] {
  return rows.map(([sourceSentences, answers], index) => ({
    id: `${prefix}_combine_${String(index + 1).padStart(2, "0")}`,
    topicId,
    type: "sentence_combining",
    prompt: localized(
      "Combine the ideas into one accurate sentence.",
      "Об’єднайте думки в одне граматично точне речення.",
    ),
    sourceSentences,
    answers,
    hint,
    explanation: hint,
  }));
}

function makeProofs(
  prefix: string,
  topicId: string,
  rows: ProofSeed[],
  hint: ReturnType<typeof localized>,
): GrammarProofreaderExercise[] {
  return rows.map(([before, incorrect, after, answers], index) => ({
    id: `${prefix}_proof_${String(index + 1).padStart(2, "0")}`,
    topicId,
    type: "proofreader",
    prompt: localized(
      "Select the incorrect fragment, then rewrite only that fragment.",
      "Виберіть помилковий фрагмент і перепишіть лише його.",
    ),
    segments: [before, incorrect, after],
    errorSegmentIndex: 1,
    answers,
    hint,
    explanation: hint,
  }));
}

const participleHint = localized(
  "Use an -ing clause for a simultaneous action and a past participle clause for a passive or completed action.",
  "Використовуйте конструкцію з -ing для одночасної дії, а V3 — для пасивної або завершеної дії.",
);
const relativeHint = localized(
  "Non-defining clauses add extra information and are separated by commas; do not use that.",
  "Невизначальні підрядні додають додаткову інформацію, відокремлюються комами й не вживають that.",
);
const cleftHint = localized(
  "Use a cleft structure to put deliberate emphasis on one part of the message.",
  "Використовуйте cleft-конструкцію, щоб свідомо підкреслити одну частину повідомлення.",
);

const participleGaps: GapSeed[] = [
  ["", "the logs, the engineer found the root cause.", ["Reviewing"]],
  ["", "by the security team, the fix was deployed.", ["Approved"]],
  ["", "the incident report, we noticed a missing timestamp.", ["Reading"]],
  [
    "",
    "during the migration, the service became unavailable.",
    ["Interrupted"],
  ],
  [
    "",
    "the client’s feedback, the team changed the priority.",
    ["Considering"],
  ],
  ["", "in production, the defect affected checkout users.", ["Released"]],
  [
    "",
    "the failed scenarios, she prepared a focused fix.",
    ["Analysing", "Analyzing"],
  ],
  [
    "",
    "with the new configuration, the application started normally.",
    ["Configured"],
  ],
  ["", "the deployment plan, we identified two dependencies.", ["Reviewing"]],
  [
    "",
    "by a monitoring alert, the on-call engineer investigated immediately.",
    ["Notified"],
  ],
];

const nondefiningGaps: GapSeed[] = [
  [
    "Our new QA lead,",
    ", joined the incident review.",
    ["who started last week"],
  ],
  [
    "The payment service,",
    ", was restored within ten minutes.",
    ["which had failed overnight"],
  ],
  [
    "Maria,",
    ", will present the findings.",
    ["whose team owns the mobile app"],
  ],
  [
    "The staging environment,",
    ", is unavailable today.",
    ["which we use for integration tests"],
  ],
  [
    "The client meeting,",
    ", was moved to Friday.",
    ["which had been planned for Thursday"],
  ],
  [
    "Our office in Kyiv,",
    ", remains open during the migration.",
    ["where the support team works"],
  ],
  [
    "The release manager,",
    ", approved the rollback.",
    ["who had reviewed the evidence"],
  ],
  [
    "The dashboard,",
    ", now includes latency alerts.",
    ["which was redesigned last month"],
  ],
  [
    "The security audit,",
    ", found no critical issues.",
    ["which took two weeks"],
  ],
  [
    "Friday,",
    ", is the final migration deadline.",
    ["when we will switch traffic"],
  ],
];

const cleftGaps: GapSeed[] = [
  ["", "the missing secret that caused the deployment to fail.", ["It was"]],
  ["", "we need is a reproducible test case.", ["What"]],
  ["", "the team needs most is clearer ownership.", ["What"]],
  ["It was the monitoring alert", "identified the issue first.", ["that"]],
  [
    "",
    "the release was delayed because of the security scan.",
    ["The reason why"],
  ],
  ["", "we need to verify is the rollback procedure.", ["What"]],
  ["It is the API gateway", "is returning the errors.", ["that"]],
  ["", "the team changed was the retry policy.", ["What"]],
  ["", "we need the client’s approval before proceeding.", ["The reason why"]],
  ["It was yesterday", "the first failure appeared.", ["that"]],
];

export const b1PlusStructureTopics: GrammarTopic[] = [
  {
    id: "b1_plus_participle_clauses",
    level: "B1+",
    title: localized(
      "Participle clauses for concise updates",
      "Дієприкметникові конструкції для стислих оновлень",
    ),
    summary: localized(
      "Make technical updates more concise while preserving sequence and cause.",
      "Робіть технічні оновлення коротшими, зберігаючи послідовність і причину.",
    ),
    formula: "V-ing, main clause · V3, main clause",
    markers: ["reviewing", "approved", "notified", "considering"],
    examples: [
      {
        correct: "Reviewing the logs, the engineer found the root cause.",
        translation: "Переглядаючи логи, інженер знайшов першопричину.",
      },
      {
        correct: "Approved by security, the fix was deployed.",
        translation: "Схвалене безпекою виправлення було розгорнуто.",
      },
    ],
    commonMistake: {
      incorrect: "Review the logs, the engineer found the cause.",
      correct: "Reviewing the logs, the engineer found the cause.",
    },
    exercises: makeGaps("b1p_participle", participleGaps, participleHint),
  },
  {
    id: "b1_plus_nondefining_relatives",
    level: "B1+",
    title: localized(
      "Non-defining relative clauses",
      "Невизначальні відносні підрядні",
    ),
    summary: localized(
      "Add useful but non-essential context about people, systems, and deadlines.",
      "Додавайте корисний, але не обов’язковий контекст про людей, системи й дедлайни.",
    ),
    formula: "noun, who / which / whose / where / when + clause,",
    markers: ["who", "which", "whose", "where", "when"],
    examples: [
      {
        correct:
          "The payment service, which had failed overnight, was restored quickly.",
        translation:
          "Платіжний сервіс, який вийшов з ладу вночі, швидко відновили.",
      },
      {
        correct:
          "Maria, whose team owns the mobile app, will present the findings.",
        translation:
          "Марія, чия команда відповідає за мобільний застосунок, представить висновки.",
      },
    ],
    commonMistake: {
      incorrect: "The service, that failed overnight, was restored.",
      correct: "The service, which failed overnight, was restored.",
    },
    exercises: makeGaps("b1p_nondef", nondefiningGaps, relativeHint),
  },
  {
    id: "b1_plus_emphasis_clefts",
    level: "B1+",
    title: localized(
      "Emphasis with cleft sentences",
      "Підсилення через cleft-речення",
    ),
    summary: localized(
      "Highlight the exact cause, action, or requirement in professional communication.",
      "Виділяйте точну причину, дію або вимогу в професійній комунікації.",
    ),
    formula:
      "It is / was + focus + that / who · What + clause + is / was + focus",
    markers: ["it was", "what we need", "the reason why"],
    examples: [
      {
        correct:
          "It was the missing secret that caused the deployment to fail.",
        translation: "Саме відсутній секрет спричинив збій розгортання.",
      },
      {
        correct: "What we need is a reproducible test case.",
        translation: "Нам потрібен відтворюваний тестовий сценарій.",
      },
    ],
    commonMistake: {
      incorrect: "What we need are a test case.",
      correct: "What we need is a test case.",
    },
    exercises: makeGaps("b1p_cleft", cleftGaps, cleftHint),
  },
];

const participleCombines: CombineSeed[] = [
  [
    ["The engineer reviewed the logs.", "She found the root cause."],
    ["Reviewing the logs, the engineer found the root cause."],
  ],
  [
    ["Security approved the fix.", "The fix was deployed."],
    ["Approved by security, the fix was deployed."],
  ],
  [
    ["We read the incident report.", "We noticed a missing timestamp."],
    ["Reading the incident report, we noticed a missing timestamp."],
  ],
  [
    ["The migration was interrupted.", "The service became unavailable."],
    ["Interrupted during the migration, the service became unavailable."],
  ],
  [
    ["The team considered the feedback.", "It changed the priority."],
    [
      "Considering the client’s feedback, the team changed the priority.",
      "Considering the client's feedback, the team changed the priority.",
    ],
  ],
  [
    ["The defect was released to production.", "It affected checkout users."],
    ["Released in production, the defect affected checkout users."],
  ],
  [
    ["She analysed failed scenarios.", "She prepared a focused fix."],
    [
      "Analysing the failed scenarios, she prepared a focused fix.",
      "Analyzing the failed scenarios, she prepared a focused fix.",
    ],
  ],
  [
    ["The application was configured correctly.", "It started normally."],
    ["Configured with the new settings, the application started normally."],
  ],
  [
    ["We reviewed the plan.", "We identified two dependencies."],
    ["Reviewing the deployment plan, we identified two dependencies."],
  ],
  [
    [
      "A monitoring alert notified the engineer.",
      "The engineer investigated immediately.",
    ],
    [
      "Notified by a monitoring alert, the on-call engineer investigated immediately.",
    ],
  ],
];

const nondefiningCombines: CombineSeed[] = [
  [
    ["Our new QA lead joined the review.", "She started last week."],
    ["Our new QA lead, who started last week, joined the incident review."],
  ],
  [
    ["The payment service was restored quickly.", "It had failed overnight."],
    ["The payment service, which had failed overnight, was restored quickly."],
  ],
  [
    ["Maria will present the findings.", "Her team owns the mobile app."],
    ["Maria, whose team owns the mobile app, will present the findings."],
  ],
  [
    [
      "The staging environment is unavailable.",
      "We use it for integration tests.",
    ],
    [
      "The staging environment, which we use for integration tests, is unavailable today.",
    ],
  ],
  [
    [
      "The client meeting was moved to Friday.",
      "It had been planned for Thursday.",
    ],
    [
      "The client meeting, which had been planned for Thursday, was moved to Friday.",
    ],
  ],
  [
    ["Our Kyiv office remains open.", "The support team works there."],
    [
      "Our office in Kyiv, where the support team works, remains open during the migration.",
    ],
  ],
  [
    [
      "The release manager approved the rollback.",
      "He had reviewed the evidence.",
    ],
    [
      "The release manager, who had reviewed the evidence, approved the rollback.",
    ],
  ],
  [
    ["The dashboard includes latency alerts.", "It was redesigned last month."],
    [
      "The dashboard, which was redesigned last month, now includes latency alerts.",
    ],
  ],
  [
    ["The security audit found no critical issues.", "It took two weeks."],
    ["The security audit, which took two weeks, found no critical issues."],
  ],
  [
    ["Friday is the deadline.", "We will switch traffic then."],
    ["Friday, when we will switch traffic, is the final migration deadline."],
  ],
];

const cleftCombines: CombineSeed[] = [
  [
    [
      "A missing secret caused the deployment to fail.",
      "This is the key fact.",
    ],
    ["It was the missing secret that caused the deployment to fail."],
  ],
  [
    ["We need a reproducible test case.", "This is the priority."],
    ["What we need is a reproducible test case."],
  ],
  [
    ["The team needs clearer ownership.", "This is most important."],
    ["What the team needs most is clearer ownership."],
  ],
  [
    ["The monitoring alert identified the issue first.", "Not the dashboard."],
    ["It was the monitoring alert that identified the issue first."],
  ],
  [
    ["The security scan delayed the release.", "This explains the delay."],
    ["The reason why the release was delayed was the security scan."],
  ],
  [
    ["We need to verify the rollback procedure.", "This is the item to check."],
    ["What we need to verify is the rollback procedure."],
  ],
  [
    ["The API gateway returns errors.", "This component is responsible."],
    ["It is the API gateway that is returning the errors."],
  ],
  [
    ["The team changed the retry policy.", "This was the only change."],
    ["What the team changed was the retry policy."],
  ],
  [
    ["We need the client’s approval.", "This is why we cannot proceed."],
    [
      "The reason why we cannot proceed is that we need the client’s approval.",
      "The reason why we cannot proceed is the client’s approval.",
      "The reason why we cannot proceed is the client's approval.",
    ],
  ],
  [
    ["The first failure appeared yesterday.", "This was the time."],
    ["It was yesterday that the first failure appeared."],
  ],
];

export const b1PlusStructureSentenceCombiningExercises = [
  ...makeCombines(
    "b1p_participle",
    "b1_plus_participle_clauses",
    participleCombines,
    participleHint,
  ),
  ...makeCombines(
    "b1p_nondef",
    "b1_plus_nondefining_relatives",
    nondefiningCombines,
    relativeHint,
  ),
  ...makeCombines(
    "b1p_cleft",
    "b1_plus_emphasis_clefts",
    cleftCombines,
    cleftHint,
  ),
];

const participleProofs: ProofSeed[] = [
  [
    "",
    "Review",
    " the logs, the engineer found the root cause.",
    ["Reviewing"],
  ],
  ["", "Approving", " by security, the fix was deployed.", ["Approved"]],
  [
    "",
    "Read",
    " the incident report, we noticed a missing timestamp.",
    ["Reading"],
  ],
  [
    "",
    "Interrupting",
    " during migration, the service became unavailable.",
    ["Interrupted"],
  ],
  [
    "",
    "Consider",
    " the feedback, the team changed priority.",
    ["Considering"],
  ],
  ["", "Releasing", " in production, the defect affected users.", ["Released"]],
  [
    "",
    "Analyse",
    " failed scenarios, she prepared a focused fix.",
    ["Analysing", "Analyzing"],
  ],
  [
    "",
    "Configuring",
    " with the new settings, the application started normally.",
    ["Configured"],
  ],
  ["", "Review", " the plan, we identified two dependencies.", ["Reviewing"]],
  [
    "",
    "Notify",
    " by an alert, the engineer investigated immediately.",
    ["Notified"],
  ],
];

const nondefiningProofs: ProofSeed[] = [
  ["Our QA lead, ", "that", " started last week, joined the review.", ["who"]],
  [
    "The payment service, ",
    "that",
    " had failed overnight, was restored.",
    ["which"],
  ],
  ["Maria, ", "who's", " team owns mobile, will present findings.", ["whose"]],
  [
    "The staging environment, ",
    "that",
    " we use for tests, is unavailable.",
    ["which"],
  ],
  [
    "The meeting, ",
    "that",
    " had been planned for Thursday, moved to Friday.",
    ["which"],
  ],
  [
    "Our Kyiv office, ",
    "that",
    " the support team works, remains open.",
    ["where"],
  ],
  [
    "The release manager, ",
    "that",
    " reviewed the evidence, approved rollback.",
    ["who"],
  ],
  [
    "The dashboard, ",
    "that",
    " was redesigned last month, includes alerts.",
    ["which"],
  ],
  [
    "The audit, ",
    "that",
    " took two weeks, found no critical issues.",
    ["which"],
  ],
  ["Friday, ", "that", " we switch traffic, is the deadline.", ["when"]],
];

const cleftProofs: ProofSeed[] = [
  [
    "",
    "It is",
    " the missing secret that caused the deployment to fail.",
    ["It was"],
  ],
  ["", "What we need are", " a reproducible test case.", ["What we need is"]],
  [
    "",
    "What the team needs are",
    " clearer ownership.",
    ["What the team needs is"],
  ],
  [
    "It was the monitoring alert ",
    "who",
    " identified the issue first.",
    ["that"],
  ],
  [
    "",
    "The reason because",
    " the release was delayed was the security scan.",
    ["The reason why"],
  ],
  [
    "",
    "What we need verify",
    " is the rollback procedure.",
    ["What we need to verify"],
  ],
  ["It is the API gateway ", "who", " is returning the errors.", ["that"]],
  [
    "",
    "What the team change",
    " was the retry policy.",
    ["What the team changed"],
  ],
  [
    "",
    "The reason why we cannot proceed are",
    " the client’s approval.",
    ["The reason why we cannot proceed is"],
  ],
  ["It was yesterday ", "when", " the first failure appeared.", ["that"]],
];

export const b1PlusStructureProofreaderExercises = [
  ...makeProofs(
    "b1p_participle",
    "b1_plus_participle_clauses",
    participleProofs,
    participleHint,
  ),
  ...makeProofs(
    "b1p_nondef",
    "b1_plus_nondefining_relatives",
    nondefiningProofs,
    relativeHint,
  ),
  ...makeProofs("b1p_cleft", "b1_plus_emphasis_clefts", cleftProofs, cleftHint),
];
