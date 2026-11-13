import type {
  GrammarGapFillExercise,
  GrammarProofreaderExercise,
  GrammarSentenceCombiningExercise,
  GrammarTopic,
  LocalizedText,
} from "../grammar";

type GapRow = readonly [before: string, after: string, answers: string[]];
type CombineRow = readonly [sources: string[], answers: string[]];
type ProofRow = readonly [
  before: string,
  incorrect: string,
  after: string,
  answers: string[],
];

const prompt = {
  en: "Complete the sentence with the correct target structure.",
  uk: "Доповніть речення правильною цільовою конструкцією.",
};

function gaps(
  prefix: string,
  rows: GapRow[],
  hint: LocalizedText,
): GrammarGapFillExercise[] {
  return rows.map(([sentenceBefore, sentenceAfter, answers], index) => ({
    id: `${prefix}_gap_${String(index + 1).padStart(2, "0")}`,
    type: "gap_fill",
    prompt,
    sentenceBefore,
    sentenceAfter,
    answers,
    hint,
    explanation: hint,
  }));
}

function combines(
  prefix: string,
  topicId: string,
  rows: CombineRow[],
  hint: LocalizedText,
): GrammarSentenceCombiningExercise[] {
  return rows.map(([sourceSentences, answers], index) => ({
    id: `${prefix}_combine_${String(index + 1).padStart(2, "0")}`,
    topicId,
    type: "sentence_combining",
    prompt: {
      en: "Combine the ideas into one accurate sentence.",
      uk: "Об’єднайте думки в одне граматично точне речення.",
    },
    sourceSentences,
    answers,
    hint,
    explanation: hint,
  }));
}

function proofs(
  prefix: string,
  topicId: string,
  rows: ProofRow[],
  hint: LocalizedText,
): GrammarProofreaderExercise[] {
  return rows.map(([before, incorrect, after, answers], index) => ({
    id: `${prefix}_proof_${String(index + 1).padStart(2, "0")}`,
    topicId,
    type: "proofreader",
    prompt: {
      en: "Select the incorrect fragment, then rewrite only that fragment.",
      uk: "Виберіть помилковий фрагмент і перепишіть лише його.",
    },
    segments: [before, incorrect, after],
    errorSegmentIndex: 1,
    answers,
    hint,
    explanation: hint,
  }));
}

const continuousHint = {
  en: "Focus on duration or an activity continuing up to now: have / has been + -ing.",
  uk: "Зосередьтеся на тривалості або дії до теперішнього моменту: have / has been + -ing.",
};
const habitsHint = {
  en: "Use used to for a past state or repeated habit that is no longer true.",
  uk: "Використовуйте used to для минулого стану чи звички, якої більше немає.",
};
const narrativeHint = {
  en: "Use Past Perfect for the earlier event and Past Simple for the later event in a past story.",
  uk: "Для ранішої події в минулій історії використовуйте Past Perfect, для пізнішої — Past Simple.",
};
const reportedHint = {
  en: "Report the message from the speaker's perspective; backshift the tense when the reporting verb is past.",
  uk: "Передайте повідомлення з позиції мовця; після дієслова в минулому часі зазвичай змістіть час назад.",
};

const continuousGap = gaps(
  "b1_ppc",
  [
    [
      "I",
      "the regression suite since 9 a.m.",
      ["have been running", "I've been running"],
    ],
    [
      "She",
      "with the same product team for three years.",
      ["has been working", "she's been working"],
    ],
    ["How long", "you investigating this incident?", ["have"]],
    [
      "The service",
      "more slowly since the last deployment.",
      ["has been responding", "it's been responding"],
    ],
    [
      "We",
      "to reproduce the defect all morning.",
      ["have been trying", "we've been trying"],
    ],
    [
      "They",
      "the onboarding flow recently.",
      ["have been improving", "they've been improving"],
    ],
    ["Why", "the alerts failing for two hours?", ["have"]],
    [
      "Our team",
      "extra support tickets this week.",
      ["has been handling", "it's been handling"],
    ],
    [
      "I",
      "English for interviews since January.",
      [
        "have been practising",
        "have been practicing",
        "I've been practising",
        "I've been practicing",
      ],
    ],
    [
      "The engineers",
      "the rollback plan since lunch.",
      ["have been reviewing", "they've been reviewing"],
    ],
  ],
  continuousHint,
);

const habitsGap = gaps(
  "b1_habits",
  [
    [
      "I",
      "manual smoke tests before we introduced automation.",
      ["used to run"],
    ],
    ["There", "be a separate release meeting every Friday.", ["used to"]],
    ["She didn't", "work with cloud infrastructure.", ["use to"]],
    ["Did your team", "deploy on weekends?", ["use to"]],
    ["We", "all defects in a shared spreadsheet.", ["used to track"]],
    ["The application", "crash whenever traffic increased.", ["used to"]],
    [
      "I",
      "nervous before technical interviews, but I am more confident now.",
      ["used to be"],
    ],
    [
      "Developers",
      "send release notes by email before the portal existed.",
      ["used to"],
    ],
    ["My previous manager", "weekly feedback sessions.", ["used to hold"]],
    ["The dashboard didn't", "show mobile errors.", ["use to"]],
  ],
  habitsHint,
);

const narrativeGap = gaps(
  "b1_narrative",
  [
    [
      "By the time QA started testing, the developers",
      "the critical fix.",
      ["had deployed"],
    ],
    [
      "We",
      "the incident report before the client asked for it.",
      ["had prepared"],
    ],
    [
      "When I joined the call, the team",
      "the root cause.",
      ["had already found"],
    ],
    ["After the build", ", we started the smoke tests.", ["had completed"]],
    [
      "The system failed because someone",
      "the wrong environment variables.",
      ["had used"],
    ],
    ["I couldn't log in because I", "my password.", ["had forgotten"]],
    [
      "Before the interview, I",
      "the company and its product.",
      ["had researched"],
    ],
    ["The alert arrived after the monitoring job", "running.", ["had stopped"]],
    ["Once we", "the database, the errors disappeared.", ["had restored"]],
    [
      "She was calm because she",
      "the presentation several times.",
      ["had practised", "had practiced"],
    ],
  ],
  narrativeHint,
);

const reportedGap = gaps(
  "b1_reported",
  [
    ["The manager said that the release", "ready.", ["was"]],
    [
      "The recruiter told me that they",
      "my application the next day.",
      ["would review"],
    ],
    ["She asked whether I", "worked with APIs before.", ["had"]],
    ["The engineer said that they", "the issue already.", ["had fixed"]],
    ["He told us", "the production dashboard.", ["not to change"]],
    ["The client asked when we", "the report.", ["would send"]],
    ["They said that the migration", "the previous weekend.", ["had started"]],
    ["My lead told me that I", "the test plan carefully.", ["should read"]],
    ["The interviewer asked why I", "the role.", ["had applied for"]],
    ["She said that she", "the following week.", ["would be away"]],
  ],
  reportedHint,
);

export const b1TensesNarrativeTopics: GrammarTopic[] = [
  {
    id: "b1_present_perfect_continuous",
    level: "B1",
    title: {
      en: "Present Perfect Continuous for ongoing work",
      uk: "Present Perfect Continuous для тривалої роботи",
    },
    summary: {
      en: "Describe activities that started earlier and are still continuing or have a visible current result.",
      uk: "Описуйте дії, що почалися раніше та досі тривають або мають помітний результат.",
    },
    formula: "have / has been + V-ing",
    markers: ["since", "for", "all morning", "recently", "how long"],
    examples: [
      {
        correct: "I have been testing the release since 9 a.m.",
        translation: "Я тестую реліз із дев’ятої ранку.",
      },
      {
        correct: "The team has been improving the onboarding flow.",
        translation: "Команда покращує процес онбордингу.",
      },
    ],
    commonMistake: {
      incorrect: "I have testing the release since 9 a.m.",
      correct: "I have been testing the release since 9 a.m.",
    },
    exercises: continuousGap,
  },
  {
    id: "b1_past_habits",
    level: "B1",
    title: { en: "Past habits and states", uk: "Минулі звички та стани" },
    summary: {
      en: "Contrast former work routines and states with the present using used to.",
      uk: "Порівнюйте колишні робочі звички й стани з теперішнім за допомогою used to.",
    },
    formula: "used to + V1 · did not use to + V1",
    markers: ["before", "in the past", "no longer", "when I started"],
    examples: [
      {
        correct: "We used to test releases manually.",
        translation: "Раніше ми тестували релізи вручну.",
      },
      {
        correct: "The dashboard did not use to show mobile errors.",
        translation: "Раніше дашборд не показував мобільні помилки.",
      },
    ],
    commonMistake: {
      incorrect: "We used to tested releases manually.",
      correct: "We used to test releases manually.",
    },
    exercises: habitsGap,
  },
  {
    id: "b1_narrative_tenses",
    level: "B1",
    title: {
      en: "Narrative tenses for incidents",
      uk: "Часи для опису інцидентів",
    },
    summary: {
      en: "Sequence earlier and later events clearly when explaining an incident or project story.",
      uk: "Чітко впорядковуйте ранніші та пізніші події, описуючи інцидент або історію проєкту.",
    },
    formula: "Past Perfect + Past Simple",
    markers: ["by the time", "before", "after", "once", "because"],
    examples: [
      {
        correct: "The team had fixed the defect before QA retested it.",
        translation:
          "Команда виправила дефект до того, як QA його повторно протестував.",
      },
      {
        correct: "I had prepared the report before the client called.",
        translation: "Я підготував звіт до дзвінка клієнта.",
      },
    ],
    commonMistake: {
      incorrect: "The team had fixed the defect before QA had retested it.",
      correct: "The team had fixed the defect before QA retested it.",
    },
    exercises: narrativeGap,
  },
  {
    id: "b1_reported_speech",
    level: "B1",
    title: {
      en: "Reported speech for updates and feedback",
      uk: "Непряма мова для оновлень і фідбеку",
    },
    summary: {
      en: "Report requests, updates, and interview feedback accurately and professionally.",
      uk: "Точно та професійно передавайте запити, оновлення й фідбек зі співбесіди.",
    },
    formula: "said / told / asked + backshifted clause",
    markers: ["said that", "told me", "asked whether", "would", "had"],
    examples: [
      {
        correct: "The manager said that the release was ready.",
        translation: "Менеджер сказав, що реліз готовий.",
      },
      {
        correct: "The recruiter asked whether I had worked with APIs.",
        translation: "Рекрутер запитав, чи працював я з API.",
      },
    ],
    commonMistake: {
      incorrect: "She told that the release was ready.",
      correct: "She said that the release was ready.",
    },
    exercises: reportedGap,
  },
];

export const b1TensesNarrativeSentenceCombiningExercises: GrammarSentenceCombiningExercise[] =
  [
    ...combines(
      "b1_ppc",
      "b1_present_perfect_continuous",
      [
        [
          ["I started testing at nine.", "I am still testing."],
          ["I have been testing since nine."],
        ],
        [
          [
            "The team started improving the flow last month.",
            "The work continues.",
          ],
          ["The team has been improving the flow since last month."],
        ],
        [
          [
            "She started working with the product team three years ago.",
            "She still works with it.",
          ],
          ["She has been working with the product team for three years."],
        ],
        [
          [
            "We started investigating this incident this morning.",
            "We have not finished.",
          ],
          ["We have been investigating this incident since this morning."],
        ],
        [
          [
            "The service began responding slowly after deployment.",
            "It is still slow.",
          ],
          ["The service has been responding slowly since the deployment."],
        ],
        [
          [
            "I started practising interview answers in January.",
            "I still practise them.",
          ],
          [
            "I have been practising interview answers since January.",
            "I have been practicing interview answers since January.",
          ],
        ],
        [
          [
            "The engineers started reviewing the plan at lunch.",
            "They are still reviewing it.",
          ],
          ["The engineers have been reviewing the plan since lunch."],
        ],
        [
          [
            "Support began handling extra tickets this week.",
            "The situation continues.",
          ],
          ["Support has been handling extra tickets this week."],
        ],
        [
          [
            "We started trying to reproduce the defect two hours ago.",
            "We are still trying.",
          ],
          ["We have been trying to reproduce the defect for two hours."],
        ],
        [
          ["The alerts began failing at noon.", "They are failing now."],
          ["The alerts have been failing since noon."],
        ],
      ],
      continuousHint,
    ),
    ...combines(
      "b1_habits",
      "b1_past_habits",
      [
        [
          [
            "We ran smoke tests manually in the past.",
            "We do not do this now.",
          ],
          ["We used to run smoke tests manually."],
        ],
        [
          [
            "There was a release meeting every Friday.",
            "There is not one now.",
          ],
          ["There used to be a release meeting every Friday."],
        ],
        [
          [
            "She worked with cloud infrastructure before.",
            "She does not work with it now.",
          ],
          ["She used to work with cloud infrastructure."],
        ],
        [
          [
            "The dashboard showed mobile errors in the past.",
            "It does not show them now.",
          ],
          ["The dashboard used to show mobile errors."],
        ],
        [
          ["I felt nervous before interviews.", "I do not feel that way now."],
          ["I used to feel nervous before interviews."],
        ],
        [
          [
            "Developers sent release notes by email.",
            "They use the portal now.",
          ],
          ["Developers used to send release notes by email."],
        ],
        [
          ["My manager held weekly feedback sessions.", "That practice ended."],
          ["My manager used to hold weekly feedback sessions."],
        ],
        [
          ["The application crashed when traffic rose.", "It is stable now."],
          ["The application used to crash when traffic rose."],
        ],
        [
          ["We tracked defects in a spreadsheet.", "We use a tool now."],
          ["We used to track defects in a spreadsheet."],
        ],
        [
          ["The team deployed at weekends.", "The policy changed."],
          ["The team used to deploy at weekends."],
        ],
      ],
      habitsHint,
    ),
    ...combines(
      "b1_narrative",
      "b1_narrative_tenses",
      [
        [
          ["Developers deployed the fix.", "QA started testing later."],
          ["The developers had deployed the fix before QA started testing."],
        ],
        [
          ["We prepared the report.", "The client requested it later."],
          ["We had prepared the report before the client requested it."],
        ],
        [
          ["The team found the root cause.", "I joined the call later."],
          ["The team had found the root cause before I joined the call."],
        ],
        [
          ["The build completed.", "We started smoke tests."],
          ["After the build had completed, we started the smoke tests."],
        ],
        [
          ["Someone used wrong variables.", "The system failed later."],
          ["The system failed because someone had used the wrong variables."],
        ],
        [
          ["I forgot my password.", "I could not log in."],
          ["I could not log in because I had forgotten my password."],
        ],
        [
          ["I researched the company.", "The interview began later."],
          ["I had researched the company before the interview began."],
        ],
        [
          ["The monitoring job stopped.", "The alert arrived afterwards."],
          ["The monitoring job had stopped before the alert arrived."],
        ],
        [
          ["We restored the database.", "The errors disappeared afterwards."],
          ["Once we had restored the database, the errors disappeared."],
        ],
        [
          ["She practised the presentation.", "She felt calm at the meeting."],
          [
            "She felt calm because she had practised the presentation.",
            "She felt calm because she had practiced the presentation.",
          ],
        ],
      ],
      narrativeHint,
    ),
    ...combines(
      "b1_reported",
      "b1_reported_speech",
      [
        [
          ["The manager said: ‘The release is ready.’", "Report the update."],
          ["The manager said that the release was ready."],
        ],
        [
          [
            "The recruiter said: ‘We will review your application tomorrow.’",
            "Report the update.",
          ],
          [
            "The recruiter said that they would review my application the next day.",
          ],
        ],
        [
          [
            "She asked: ‘Have you worked with APIs before?’",
            "Report the question.",
          ],
          ["She asked whether I had worked with APIs before."],
        ],
        [
          [
            "The engineer said: ‘We have fixed the issue.’",
            "Report the update.",
          ],
          ["The engineer said that they had fixed the issue."],
        ],
        [
          [
            "He said: ‘Do not change the production dashboard.’",
            "Report the instruction.",
          ],
          ["He told us not to change the production dashboard."],
        ],
        [
          [
            "The client asked: ‘When will you send the report?’",
            "Report the question.",
          ],
          ["The client asked when we would send the report."],
        ],
        [
          [
            "They said: ‘The migration started last weekend.’",
            "Report the update.",
          ],
          ["They said that the migration had started the previous weekend."],
        ],
        [
          ["My lead said: ‘You should read the plan.’", "Report the advice."],
          ["My lead told me that I should read the plan."],
        ],
        [
          [
            "The interviewer asked: ‘Why did you apply for the role?’",
            "Report the question.",
          ],
          ["The interviewer asked why I had applied for the role."],
        ],
        [
          ["She said: ‘I will be away next week.’", "Report the update."],
          ["She said that she would be away the following week."],
        ],
      ],
      reportedHint,
    ),
  ];

export const b1TensesNarrativeProofreaderExercises: GrammarProofreaderExercise[] =
  [
    ...proofs(
      "b1_ppc",
      "b1_present_perfect_continuous",
      [
        ["I ", "have testing", " the suite since nine.", ["have been testing"]],
        [
          "She ",
          "has working",
          " with the team for three years.",
          ["has been working"],
        ],
        [
          "How long ",
          "are you investigating",
          " this incident?",
          ["have you been investigating"],
        ],
        [
          "The service ",
          "has responded",
          " slowly since the deployment.",
          ["has been responding"],
        ],
        [
          "We ",
          "have tried",
          " to reproduce it all morning.",
          ["have been trying"],
        ],
        [
          "They ",
          "have improve",
          " the flow recently.",
          ["have been improving"],
        ],
        [
          "Why ",
          "have the alerts fail",
          " for two hours?",
          ["have the alerts been failing"],
        ],
        [
          "Our team ",
          "have been handling",
          " extra tickets this week.",
          ["has been handling"],
        ],
        [
          "I ",
          "am practising",
          " interview answers since January.",
          ["have been practising", "have been practicing"],
        ],
        [
          "The engineers ",
          "have reviewed",
          " the plan since lunch.",
          ["have been reviewing"],
        ],
      ],
      continuousHint,
    ),
    ...proofs(
      "b1_habits",
      "b1_past_habits",
      [
        ["We ", "used to ran", " smoke tests manually.", ["used to run"]],
        [
          "There ",
          "used to was",
          " a release meeting every Friday.",
          ["used to be"],
        ],
        [
          "She didn't ",
          "used to work",
          " with cloud infrastructure.",
          ["use to work"],
        ],
        [
          "Did your team ",
          "used to deploy",
          " on weekends?",
          ["use to deploy"],
        ],
        ["I ", "use to feel", " nervous before interviews.", ["used to feel"]],
        [
          "The dashboard ",
          "didn't used to show",
          " mobile errors.",
          ["didn't use to show", "did not use to show"],
        ],
        [
          "Developers ",
          "used to sent",
          " release notes by email.",
          ["used to send"],
        ],
        [
          "My manager ",
          "used to held",
          " weekly feedback sessions.",
          ["used to hold"],
        ],
        [
          "The app ",
          "used to crashed",
          " when traffic increased.",
          ["used to crash"],
        ],
        [
          "We ",
          "were used to track",
          " defects in a spreadsheet.",
          ["used to track"],
        ],
      ],
      habitsHint,
    ),
    ...proofs(
      "b1_narrative",
      "b1_narrative_tenses",
      [
        [
          "By the time QA started, developers ",
          "deployed",
          " the fix.",
          ["had deployed"],
        ],
        [
          "We ",
          "had prepare",
          " the report before the client asked.",
          ["had prepared"],
        ],
        [
          "When I joined, the team ",
          "already found",
          " the root cause.",
          ["had already found"],
        ],
        [
          "After the build ",
          "had complete",
          ", we ran smoke tests.",
          ["had completed"],
        ],
        [
          "The system failed because someone ",
          "had use",
          " wrong variables.",
          ["had used"],
        ],
        [
          "I could not log in because I ",
          "forgot",
          " my password.",
          ["had forgotten"],
        ],
        [
          "Before the interview, I ",
          "had research",
          " the company.",
          ["had researched"],
        ],
        ["The alert arrived after the job ", "had stop", ".", ["had stopped"]],
        [
          "Once we ",
          "restored",
          " the database, the errors disappeared.",
          ["had restored"],
        ],
        [
          "She was calm because she ",
          "had practised",
          " the presentation after the meeting started.",
          ["practised", "practiced"],
        ],
      ],
      narrativeHint,
    ),
    ...proofs(
      "b1_reported",
      "b1_reported_speech",
      [
        ["The manager said that the release ", "is", " ready.", ["was"]],
        [
          "The recruiter told me they ",
          "will review",
          " my application the next day.",
          ["would review"],
        ],
        [
          "She asked whether I ",
          "have worked",
          " with APIs before.",
          ["had worked"],
        ],
        ["The engineer said they ", "have fixed", " the issue.", ["had fixed"]],
        ["He told us ", "don't change", " the dashboard.", ["not to change"]],
        [
          "The client asked when we ",
          "will send",
          " the report.",
          ["would send"],
        ],
        [
          "They said the migration ",
          "started",
          " the previous weekend.",
          ["had started"],
        ],
        [
          "My lead told me that I ",
          "should to read",
          " the plan.",
          ["should read"],
        ],
        [
          "The interviewer asked why I ",
          "applied",
          " for the role.",
          ["had applied"],
        ],
        ["She said she ", "will be", " away the following week.", ["would be"]],
      ],
      reportedHint,
    ),
  ];
