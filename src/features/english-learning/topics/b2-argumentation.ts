import type {
  GrammarGapFillExercise,
  GrammarProofreaderExercise,
  GrammarSentenceCombiningExercise,
  GrammarTopic,
  LocalizedText,
} from "../grammar";

type GapSeed = readonly [before: string, after: string, answers: string[]];
type CombineSeed = readonly [sources: string[], answers: string[]];
type ProofSeed = readonly [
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
  rows: GapSeed[],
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
  rows: CombineSeed[],
  hint: LocalizedText,
): GrammarSentenceCombiningExercise[] {
  return rows.map(([sourceSentences, answers], index) => ({
    id: `${prefix}_combine_${String(index + 1).padStart(2, "0")}`,
    topicId,
    type: "sentence_combining",
    prompt: {
      en: "Combine the ideas into one precise professional sentence.",
      uk: "Об’єднайте думки в одне точне професійне речення.",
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
  rows: ProofSeed[],
  hint: LocalizedText,
): GrammarProofreaderExercise[] {
  return rows.map(([before, incorrect, after, answers], index) => ({
    id: `${prefix}_proof_${String(index + 1).padStart(2, "0")}`,
    topicId,
    type: "proofreader",
    prompt: {
      en: "Select the incorrect fragment, then rewrite only that fragment.",
      uk: "Виберіть помилковий фрагмент, а потім перепишіть лише його.",
    },
    segments: [before, incorrect, after],
    errorSegmentIndex: 1,
    answers,
    hint,
    explanation: hint,
  }));
}

const conditionalsHint: LocalizedText = {
  en: "Use a past form after if for a hypothetical condition, and would / could + base verb for its result.",
  uk: "Для гіпотетичної умови використовуйте минулу форму після if, а для наслідку — would / could + базова форма.",
};

const concessionHint: LocalizedText = {
  en: "Choose a linker whose grammar fits the phrase or full clause that follows it.",
  uk: "Оберіть сполучник, граматика якого відповідає словосполученню або повному реченню після нього.",
};

const relativeHint: LocalizedText = {
  en: "Reduce a relative clause only when the meaning and the modified noun remain clear.",
  uk: "Скорочуйте означальне підрядне лише тоді, коли зміст і означуваний іменник залишаються зрозумілими.",
};

const conditionalGaps: GapSeed[] = [
  [
    "If the monitoring data",
    "more reliable, we could make a firmer recommendation.",
    ["were"],
  ],
  [
    "If the team",
    "the dependency risk earlier, it would have chosen a different provider.",
    ["had identified"],
  ],
  [
    "Were the evidence stronger, I",
    "the proposal to the architecture board.",
    ["would submit"],
  ],
  [
    "If we",
    "the rollback plan, the outage might have lasted longer.",
    ["had not prepared"],
  ],
  [
    "The release could proceed sooner if the security review",
    "today.",
    ["were completed"],
  ],
  [
    "If the candidate",
    "a clearer example, the panel would better understand the impact.",
    ["gave"],
  ],
  [
    "Had the alert",
    "earlier, the on-call engineer could have prevented the incident.",
    ["fired"],
  ],
  [
    "If the service",
    "less tightly coupled, this change would be safer to deploy.",
    ["were"],
  ],
  [
    "We would not be debating the workaround now if the root cause",
    "last sprint.",
    ["had been fixed"],
  ],
  [
    "If I",
    "responsible for the migration, I would schedule a rehearsal first.",
    ["were"],
  ],
];

const concessionGaps: GapSeed[] = [
  [
    "",
    "the patch passed unit tests, the team delayed the release until load testing finished.",
    ["Although", "Even though"],
  ],
  [
    "",
    "having limited access to logs, the analyst reconstructed the timeline.",
    ["Despite", "In spite of"],
  ],
  [
    "The design was approved,",
    "several operational risks remained open.",
    ["although", "though"],
  ],
  [
    "",
    "the initial cost, the managed service reduced long-term maintenance work.",
    ["Despite", "In spite of"],
  ],
  [
    "The report was concise;",
    ", it included all required evidence.",
    ["nevertheless", "nonetheless"],
  ],
  [
    "",
    "the environment was unstable, the team completed the regression run.",
    ["Although", "Even though"],
  ],
  [
    "The candidate communicated calmly,",
    "the question was deliberately ambiguous.",
    ["even though", "although", "though"],
  ],
  [
    "",
    "being a temporary fix, the feature flag reduced customer impact immediately.",
    ["Despite", "In spite of"],
  ],
  [
    "The API documentation was complete. ",
    ", the integration team raised several questions.",
    ["Nevertheless", "Nonetheless"],
  ],
  [
    "",
    "the database had been restored, performance remained below the target.",
    ["Although", "Even though"],
  ],
];

const relativeGaps: GapSeed[] = [
  [
    "The scenarios",
    "by the QA lead cover the highest-risk payment flows.",
    ["selected"],
  ],
  [
    "Engineers",
    "on the migration should attend the readiness review.",
    ["working"],
  ],
  [
    "The evidence",
    "in the incident report supports the proposed timeline.",
    ["included"],
  ],
  [
    "Any changes",
    "after the code freeze require release-manager approval.",
    ["introduced"],
  ],
  [
    "The service",
    "the highest volume of requests needs additional monitoring.",
    ["handling"],
  ],
  [
    "Applicants",
    "for this role should be able to explain a production investigation.",
    ["applying"],
  ],
  [
    "The configuration",
    "by the deployment job is stored in version control.",
    ["used"],
  ],
  [
    "Teams",
    "with customer data must follow the retention policy.",
    ["working"],
  ],
  [
    "The alert",
    "during the incident highlighted an unexpected latency increase.",
    ["triggered"],
  ],
  [
    "The next engineer",
    "the change should verify the audit trail.",
    ["reviewing"],
  ],
];

const conditionalCombines: CombineSeed[] = [
  [
    [
      "The team has more capacity.",
      "It can add contract tests before release.",
    ],
    [
      "If the team had more capacity, it could add contract tests before release.",
    ],
  ],
  [
    [
      "The team did not validate the assumptions.",
      "The recommendation was less reliable.",
    ],
    [
      "If the team had validated the assumptions, the recommendation would have been more reliable.",
    ],
  ],
  [
    ["The evidence is clearer.", "I will support the proposal."],
    ["If the evidence were clearer, I would support the proposal."],
  ],
  [
    ["The dashboard alerted us earlier.", "We could have limited the impact."],
    [
      "If the dashboard had alerted us earlier, we could have limited the impact.",
    ],
  ],
  [
    ["I lead the retrospective.", "I would start with customer impact."],
    [
      "If I were leading the retrospective, I would start with customer impact.",
    ],
  ],
  [
    ["The service was not so coupled.", "The migration would be simpler."],
    [
      "If the service were not so tightly coupled, the migration would be simpler.",
    ],
  ],
  [
    ["The team prepared a rollback.", "The release felt safer."],
    ["If the team had prepared a rollback, the release would have felt safer."],
  ],
  [
    [
      "The interviewer asks for a difficult example.",
      "I would describe the incident clearly.",
    ],
    [
      "If the interviewer asked for a difficult example, I would describe the incident clearly.",
    ],
  ],
  [
    [
      "The root cause had been documented.",
      "We would not be repeating the same investigation.",
    ],
    [
      "If the root cause had been documented, we would not be repeating the same investigation.",
    ],
  ],
  [
    ["The security review is complete.", "The board can approve the release."],
    [
      "If the security review were complete, the board could approve the release.",
    ],
  ],
];

const concessionCombines: CombineSeed[] = [
  [
    [
      "The release deadline was tight.",
      "The team completed accessibility testing.",
    ],
    [
      "Although the release deadline was tight, the team completed accessibility testing.",
    ],
  ],
  [
    [
      "The telemetry was incomplete.",
      "The team identified the faulty service.",
    ],
    [
      "Despite the incomplete telemetry, the team identified the faulty service.",
    ],
  ],
  [
    ["The patch passed automated checks.", "The release was postponed."],
    ["Although the patch passed automated checks, the release was postponed."],
  ],
  [
    ["The implementation was expensive.", "It reduced manual support work."],
    ["Despite its cost, the implementation reduced manual support work."],
  ],
  [
    [
      "The requirements changed late.",
      "The team preserved the key acceptance criteria.",
    ],
    [
      "Even though the requirements changed late, the team preserved the key acceptance criteria.",
    ],
  ],
  [
    [
      "The environment was unreliable.",
      "The QA team completed the exploratory session.",
    ],
    [
      "Despite the unreliable environment, the QA team completed the exploratory session.",
    ],
  ],
  [
    [
      "The API was documented.",
      "The integration still required clarification.",
    ],
    [
      "Although the API was documented, the integration still required clarification.",
    ],
  ],
  [
    [
      "The deployment was successful.",
      "The team kept enhanced monitoring overnight.",
    ],
    [
      "The deployment was successful; nevertheless, the team kept enhanced monitoring overnight.",
    ],
  ],
  [
    [
      "The candidate had limited domain experience.",
      "They explained their testing strategy convincingly.",
    ],
    [
      "Despite having limited domain experience, the candidate explained their testing strategy convincingly.",
    ],
  ],
  [
    [
      "The database was restored.",
      "The application response time stayed high.",
    ],
    [
      "Although the database was restored, the application response time stayed high.",
    ],
  ],
];

const relativeCombines: CombineSeed[] = [
  [
    [
      "The QA lead selected the scenarios.",
      "The scenarios cover payment risks.",
    ],
    ["The scenarios selected by the QA lead cover payment risks."],
  ],
  [
    [
      "Engineers work on the migration.",
      "They need access to the test dataset.",
    ],
    ["Engineers working on the migration need access to the test dataset."],
  ],
  [
    ["The report includes evidence.", "The evidence supports the conclusion."],
    ["The report includes evidence supporting the conclusion."],
  ],
  [
    [
      "The deployment job uses a configuration.",
      "The configuration is stored in version control.",
    ],
    [
      "The configuration used by the deployment job is stored in version control.",
    ],
  ],
  [
    ["The service handles customer requests.", "It needs stronger monitoring."],
    ["The service handling customer requests needs stronger monitoring."],
  ],
  [
    [
      "The candidate applies for the role.",
      "The candidate should prepare a production example.",
    ],
    [
      "The candidate applying for the role should prepare a production example.",
    ],
  ],
  [
    [
      "The alert was triggered during the incident.",
      "It showed a latency increase.",
    ],
    ["The alert triggered during the incident showed a latency increase."],
  ],
  [
    [
      "The next reviewer checks the change.",
      "The reviewer should inspect the audit trail.",
    ],
    ["The next reviewer checking the change should inspect the audit trail."],
  ],
  [
    ["The policy applies to teams.", "The teams process customer data."],
    ["The policy applies to teams processing customer data."],
  ],
  [
    [
      "The issue was found in staging.",
      "It was fixed before production deployment.",
    ],
    ["The issue found in staging was fixed before production deployment."],
  ],
];

const conditionalProofs: ProofSeed[] = [
  [
    "If the evidence ",
    "will be clearer",
    ", I would support the proposal.",
    ["were clearer"],
  ],
  [
    "If the team had prepared a rollback, the incident ",
    "would be shorter",
    ".",
    ["would have been shorter"],
  ],
  [
    "Had the alert fired earlier, we ",
    "can have reduced",
    " the impact.",
    ["could have reduced"],
  ],
  [
    "If I ",
    "would lead",
    " the review, I would start with customer impact.",
    ["led", "were leading"],
  ],
  [
    "If the service ",
    "had less coupling",
    ", the migration would be safer.",
    ["were less tightly coupled"],
  ],
  [
    "If the team had documented the cause, we ",
    "would not repeat",
    " this investigation now.",
    ["would not be repeating"],
  ],
  [
    "Were the review complete, the board ",
    "will approve",
    " the release.",
    ["could approve", "would approve"],
  ],
  [
    "If the dashboard had alerted us, we ",
    "would limit",
    " the impact.",
    ["could have limited"],
  ],
  [
    "If the candidate gave a clearer example, the panel ",
    "understood",
    " the impact better.",
    ["would understand"],
  ],
  [
    "If we ",
    "didn't prepare",
    " the rollback, the outage might have lasted longer.",
    ["hadn't prepared", "had not prepared"],
  ],
];

const concessionProofs: ProofSeed[] = [
  [
    "",
    "Despite the deadline was tight",
    ", the team completed testing.",
    ["Although the deadline was tight", "Despite the tight deadline"],
  ],
  [
    "",
    "Although limited telemetry",
    ", the analyst found the dependency.",
    ["Despite limited telemetry", "Although the telemetry was limited"],
  ],
  [
    "The patch passed automated checks. ",
    "Although",
    ", the release was postponed.",
    ["Nevertheless", "Nonetheless"],
  ],
  [
    "",
    "In spite of the environment was unstable",
    ", QA completed the session.",
    [
      "Although the environment was unstable",
      "In spite of the unstable environment",
    ],
  ],
  [
    "Although the API was documented, ",
    "however the team",
    " needed clarification.",
    ["the team"],
  ],
  [
    "The implementation was expensive; ",
    "despite",
    ", it reduced support work.",
    ["nevertheless", "nonetheless"],
  ],
  [
    "",
    "Despite it was a temporary fix",
    ", the feature flag reduced impact.",
    ["Although it was a temporary fix", "Despite being a temporary fix"],
  ],
  [
    "Even though the database was restored, ",
    "but performance",
    " stayed below target.",
    ["performance"],
  ],
  [
    "The candidate explained the strategy well, ",
    "despite",
    " having little domain experience.",
    ["despite"],
  ],
  [
    "",
    "Although the high cost",
    ", the service reduced maintenance effort.",
    ["Despite the high cost", "Although the service was expensive"],
  ],
];

const relativeProofs: ProofSeed[] = [
  [
    "The scenarios ",
    "selecting by the QA lead",
    " cover payment risks.",
    ["selected by the QA lead"],
  ],
  [
    "Engineers ",
    "work on",
    " the migration need dataset access.",
    ["working on"],
  ],
  [
    "The configuration ",
    "using by",
    " the deployment job is versioned.",
    ["used by"],
  ],
  [
    "The service ",
    "handles",
    " customer requests needs monitoring.",
    ["handling"],
  ],
  [
    "The issue ",
    "finding in staging",
    " was fixed before release.",
    ["found in staging"],
  ],
  [
    "Applicants ",
    "apply for",
    " this role should prepare an incident example.",
    ["applying for"],
  ],
  [
    "The evidence ",
    "include in",
    " the report supports the conclusion.",
    ["included in"],
  ],
  [
    "Teams ",
    "process",
    " customer data must follow retention rules.",
    ["processing"],
  ],
  [
    "The alert ",
    "triggering during",
    " the incident showed latency growth.",
    ["triggered during"],
  ],
  [
    "The next reviewer ",
    "checks",
    " the change should inspect the audit trail.",
    ["checking"],
  ],
];

export const b2ArgumentationTopics: GrammarTopic[] = [
  {
    id: "b2_conditionals_hypotheses",
    level: "B2",
    title: {
      en: "Conditionals for hypotheses",
      uk: "Умовні речення для гіпотез",
    },
    summary: {
      en: "Evaluate alternatives, missed opportunities, and implications in professional decisions.",
      uk: "Оцінюйте альтернативи, втрачені можливості та наслідки у професійних рішеннях.",
    },
    formula: "If + Past / Past Perfect, would / could + V1 / have + V3",
    markers: ["if", "were", "had", "would", "could", "might have"],
    examples: [
      {
        correct:
          "If the alert had fired earlier, we could have reduced the impact.",
        translation: "Якби алерт спрацював раніше, ми могли б зменшити вплив.",
      },
      {
        correct: "If the evidence were clearer, I would support the proposal.",
        translation: "Якби докази були чіткішими, я б підтримав пропозицію.",
      },
    ],
    commonMistake: {
      incorrect: "If the evidence will be clearer, I would support it.",
      correct: "If the evidence were clearer, I would support it.",
    },
    exercises: gaps("b2_hypothesis", conditionalGaps, conditionalsHint),
  },
  {
    id: "b2_concession_adverbials",
    level: "B2",
    title: { en: "Concession and contrast", uk: "Поступка та контраст" },
    summary: {
      en: "Acknowledge limitations while presenting a balanced technical argument.",
      uk: "Визнавайте обмеження, водночас подаючи зважену технічну аргументацію.",
    },
    formula:
      "although + clause · despite + noun / V-ing · nevertheless + clause",
    markers: [
      "although",
      "even though",
      "despite",
      "in spite of",
      "nevertheless",
    ],
    examples: [
      {
        correct:
          "Although the patch passed tests, the team delayed the release.",
        translation: "Хоча патч пройшов тести, команда відклала реліз.",
      },
      {
        correct:
          "Despite limited telemetry, the analyst found the faulty dependency.",
        translation:
          "Попри обмежену телеметрію, аналітик знайшов проблемну залежність.",
      },
    ],
    commonMistake: {
      incorrect:
        "Despite the environment was unstable, QA completed the session.",
      correct:
        "Although the environment was unstable, QA completed the session.",
    },
    exercises: gaps("b2_concession", concessionGaps, concessionHint),
  },
  {
    id: "b2_reduced_relative_clauses",
    level: "B2",
    title: {
      en: "Reduced relative clauses",
      uk: "Скорочені означальні підрядні",
    },
    summary: {
      en: "Condense formal reports without losing essential technical detail.",
      uk: "Скорочуйте формальні звіти без втрати важливих технічних деталей.",
    },
    formula: "noun + V-ing · noun + V3 · noun + to + V1",
    markers: ["working on", "used by", "selected for", "handling", "found in"],
    examples: [
      {
        correct: "The scenarios selected by the QA lead cover payment risks.",
        translation: "Сценарії, відібрані QA-лідом, охоплюють ризики платежів.",
      },
      {
        correct: "Engineers working on the migration need dataset access.",
        translation:
          "Інженерам, які працюють над міграцією, потрібен доступ до набору даних.",
      },
    ],
    commonMistake: {
      incorrect: "The service handles customer requests needs monitoring.",
      correct: "The service handling customer requests needs monitoring.",
    },
    exercises: gaps("b2_reduced_relative", relativeGaps, relativeHint),
  },
];

export const b2ArgumentationSentenceCombiningExercises: GrammarSentenceCombiningExercise[] =
  [
    ...combines(
      "b2_hypothesis",
      "b2_conditionals_hypotheses",
      conditionalCombines,
      conditionalsHint,
    ),
    ...combines(
      "b2_concession",
      "b2_concession_adverbials",
      concessionCombines,
      concessionHint,
    ),
    ...combines(
      "b2_reduced_relative",
      "b2_reduced_relative_clauses",
      relativeCombines,
      relativeHint,
    ),
  ];

export const b2ArgumentationProofreaderExercises: GrammarProofreaderExercise[] =
  [
    ...proofs(
      "b2_hypothesis",
      "b2_conditionals_hypotheses",
      conditionalProofs,
      conditionalsHint,
    ),
    ...proofs(
      "b2_concession",
      "b2_concession_adverbials",
      concessionProofs,
      concessionHint,
    ),
    ...proofs(
      "b2_reduced_relative",
      "b2_reduced_relative_clauses",
      relativeProofs,
      relativeHint,
    ),
  ];
