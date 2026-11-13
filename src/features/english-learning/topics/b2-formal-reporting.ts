import type {
  GrammarGapFillExercise,
  GrammarProofreaderExercise,
  GrammarSentenceCombiningExercise,
  GrammarTopic,
  LocalizedText,
} from "../grammar";

type GapSeed = [before: string, after: string, answers: string[]];
type CombineSeed = [sources: string[], answers: string[]];
type ProofSeed = [
  before: string,
  incorrect: string,
  after: string,
  answers: string[],
];

const text = (en: string, uk: string): LocalizedText => ({ en, uk });

function gaps(
  prefix: string,
  rows: GapSeed[],
  hint: LocalizedText,
): GrammarGapFillExercise[] {
  return rows.map(([sentenceBefore, sentenceAfter, answers], index) => ({
    id: `${prefix}_gap_${String(index + 1).padStart(2, "0")}`,
    type: "gap_fill",
    prompt: text(
      "Complete the formal statement with the target structure.",
      "Доповніть формальне повідомлення цільовою конструкцією.",
    ),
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
    prompt: text(
      "Combine the details into one precise formal sentence.",
      "Об’єднайте деталі в одне точне формальне речення.",
    ),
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
    prompt: text(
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

const modalHint = text(
  "Use modal + have + past participle to assess an earlier action or result.",
  "Використовуйте modal + have + V3, щоб оцінити попередню дію або результат.",
);
const reportingHint = text(
  "Choose a reporting verb whose pattern matches the following clause, infinitive, or -ing form.",
  "Оберіть дієслово повідомлення з конструкцією, що відповідає наступній частині, інфінітиву або формі -ing.",
);
const nominalHint = text(
  "Use a precise noun phrase to make the report concise and appropriately formal.",
  "Використовуйте точну іменникову конструкцію, щоб зробити звіт лаконічним і формальним.",
);

const modalGaps: GapSeed[] = [
  [
    "The release manager",
    "the failed health check before approving deployment.",
    ["should have reviewed"],
  ],
  [
    "The timeout",
    "caused by the new gateway rule; the timing matches exactly.",
    ["must have been"],
  ],
  [
    "The team",
    "the client earlier, but the escalation record is incomplete.",
    ["might have notified"],
  ],
  [
    "This regression",
    "in the final smoke test because it is covered by an existing scenario.",
    ["cannot have passed", "can't have passed"],
  ],
  [
    "We",
    "the database migration without a rollback plan.",
    ["should not have started", "shouldn't have started"],
  ],
  [
    "The engineer",
    "the wrong environment; the logs show a staging endpoint.",
    ["may have used", "might have used"],
  ],
  [
    "The alert",
    "suppressed accidentally, so the on-call team never saw it.",
    ["could have been"],
  ],
  [
    "The vendor",
    "the certificate before its expiry date.",
    ["ought to have renewed", "should have renewed"],
  ],
  [
    "The outage",
    "longer if traffic had not been redirected.",
    ["could have lasted"],
  ],
  [
    "The credentials",
    "rotated before the audit; the old key remained active.",
    ["should have been"],
  ],
];

const reportingGaps: GapSeed[] = [
  ["The incident lead", "that the customer impact was limited.", ["confirmed"]],
  ["Security", "all service owners to rotate their access tokens.", ["asked"]],
  [
    "The architect",
    "moving the retry logic to a shared library.",
    ["recommended"],
  ],
  [
    "The analyst",
    "that the event sequence needed further validation.",
    ["pointed out"],
  ],
  ["The manager", "the team not to bypass the approval workflow.", ["warned"]],
  [
    "The client",
    "to receive a written root-cause analysis by Friday.",
    ["expected"],
  ],
  ["The reviewer", "whether the rollback had been tested.", ["asked"]],
  [
    "The team",
    "having changed the configuration without a peer review.",
    ["admitted"],
  ],
  ["The vendor", "that the patch would be available that evening.", ["stated"]],
  ["The postmortem", "that monitoring coverage be expanded.", ["recommended"]],
];

const nominalGaps: GapSeed[] = [
  [
    "The",
    "of the new access policy reduced manual approvals.",
    ["introduction"],
  ],
  [
    "We need a thorough",
    "of the failed deployment before retrying it.",
    ["investigation"],
  ],
  [
    "The report describes the",
    "of customer data during the incident.",
    ["exposure"],
  ],
  ["A delayed", "to the alert increased the recovery time.", ["response"]],
  [
    "The",
    "of the legacy component is planned for the next quarter.",
    ["replacement"],
  ],
  ["The team reached an", "to postpone the public launch.", ["agreement"]],
  [
    "The audit found insufficient",
    "of privileged account activity.",
    ["monitoring"],
  ],
  ["The change requires formal", "from the release manager.", ["approval"]],
  ["The", "of the request queue caused intermittent failures.", ["overload"]],
  [
    "We received confirmation of the successful",
    "of the backup.",
    ["restoration"],
  ],
];

export const b2FormalReportingTopics: GrammarTopic[] = [
  {
    id: "b2_modal_perfects",
    level: "B2",
    title: text(
      "Modal perfects for review",
      "Модальні перфектні форми для аналізу",
    ),
    summary: text(
      "Assess past decisions, missed actions, and likely technical causes precisely.",
      "Точно оцінюйте минулі рішення, пропущені дії та ймовірні технічні причини.",
    ),
    formula: "must / might / could / should + have + V3",
    markers: [
      "must have",
      "might have",
      "should have",
      "could have",
      "cannot have",
    ],
    examples: [
      {
        correct: "The migration should have been tested at production scale.",
        translation:
          "Міграцію слід було протестувати на даних production-масштабу.",
      },
      {
        correct: "The new rule might have caused the timeout.",
        translation: "Нове правило могло спричинити таймаут.",
      },
    ],
    commonMistake: {
      incorrect: "The team should have test the rollback.",
      correct: "The team should have tested the rollback.",
    },
    exercises: gaps("b2_modalperfect", modalGaps, modalHint),
  },
  {
    id: "b2_reporting_verbs",
    level: "B2",
    title: text(
      "Reporting verbs for formal updates",
      "Дієслова повідомлення для формальних оновлень",
    ),
    summary: text(
      "Report findings, recommendations, and requests with the right verb pattern.",
      "Передавайте висновки, рекомендації та прохання через правильні дієслівні конструкції.",
    ),
    formula: "reporting verb + that-clause / to + V1 / V-ing",
    markers: ["confirmed", "recommended", "admitted", "warned", "pointed out"],
    examples: [
      {
        correct: "The reviewer recommended expanding monitoring coverage.",
        translation: "Рев’юер рекомендував розширити покриття моніторингом.",
      },
      {
        correct: "Security asked the team to rotate the tokens.",
        translation: "Безпека попросила команду змінити токени.",
      },
    ],
    commonMistake: {
      incorrect: "The lead recommended to add logging.",
      correct: "The lead recommended adding logging.",
    },
    exercises: gaps("b2_report", reportingGaps, reportingHint),
  },
  {
    id: "b2_nominalisation_formal",
    level: "B2",
    title: text(
      "Nominalisation for formal reports",
      "Номіналізація для формальних звітів",
    ),
    summary: text(
      "Turn actions and processes into precise noun phrases for reports and documentation.",
      "Перетворюйте дії та процеси на точні іменникові конструкції для звітів і документації.",
    ),
    formula: "verb / adjective → noun phrase (investigate → investigation)",
    markers: [
      "introduction",
      "investigation",
      "approval",
      "replacement",
      "restoration",
    ],
    examples: [
      {
        correct: "The introduction of the policy reduced manual work.",
        translation: "Запровадження політики зменшило ручну роботу.",
      },
      {
        correct: "Approval is required before deployment.",
        translation: "Перед розгортанням потрібне погодження.",
      },
    ],
    commonMistake: {
      incorrect: "The team did an investigate of the issue.",
      correct: "The team conducted an investigation of the issue.",
    },
    exercises: gaps("b2_nominal", nominalGaps, nominalHint),
  },
];

const modalCombines: CombineSeed[] = [
  [
    ["The team did not review the dashboard.", "They approved the release."],
    [
      "The team should have reviewed the dashboard before approving the release.",
    ],
  ],
  [
    ["The new rule was enabled at 09:00.", "The timeout started at 09:01."],
    ["The new rule might have caused the timeout."],
  ],
  [
    ["The smoke test is covered.", "The regression appeared in production."],
    ["The regression cannot have passed the smoke test."],
  ],
  [
    ["The vendor did not renew the certificate.", "The certificate expired."],
    ["The vendor should have renewed the certificate before it expired."],
  ],
  [
    ["The team redirected traffic.", "The outage became shorter."],
    ["Redirecting traffic could have shortened the outage."],
  ],
  [
    ["The alert did not reach on-call.", "It may have been suppressed."],
    ["The alert may have been suppressed before it reached the on-call team."],
  ],
  [
    ["The script ran in staging.", "The logs show a staging endpoint."],
    ["The engineer might have used the staging script."],
  ],
  [
    ["There was no rollback plan.", "The migration started."],
    ["The migration should not have started without a rollback plan."],
  ],
  [
    ["The old key remained active.", "The audit started later."],
    ["The credentials should have been rotated before the audit started."],
  ],
  [
    ["Traffic was not redirected.", "The outage continued."],
    ["The outage could have lasted longer without traffic redirection."],
  ],
];

const reportingCombines: CombineSeed[] = [
  [
    ["The impact was limited.", "The incident lead said this."],
    ["The incident lead confirmed that the impact was limited."],
  ],
  [
    [
      "Service owners need to rotate tokens.",
      "Security asked them to do this.",
    ],
    ["Security asked service owners to rotate their tokens."],
  ],
  [
    [
      "Move the retry logic to a shared library.",
      "The architect advised this.",
    ],
    ["The architect recommended moving the retry logic to a shared library."],
  ],
  [
    [
      "The team changed configuration without review.",
      "The team accepted this.",
    ],
    ["The team admitted changing the configuration without review."],
  ],
  [
    ["Do not bypass the approval workflow.", "The manager told the team."],
    ["The manager warned the team not to bypass the approval workflow."],
  ],
  [
    ["The rollback had been tested.", "The reviewer wanted to know."],
    ["The reviewer asked whether the rollback had been tested."],
  ],
  [
    ["The patch would arrive that evening.", "The vendor said this."],
    ["The vendor stated that the patch would be available that evening."],
  ],
  [
    ["Expand monitoring coverage.", "The postmortem suggested this."],
    ["The postmortem recommended that monitoring coverage be expanded."],
  ],
  [
    ["The event sequence needs validation.", "The analyst highlighted this."],
    [
      "The analyst pointed out that the event sequence needed further validation.",
    ],
  ],
  [
    ["A root-cause analysis is due Friday.", "The client expects this."],
    ["The client expects to receive a root-cause analysis by Friday."],
  ],
];

const nominalCombines: CombineSeed[] = [
  [
    ["The policy was introduced.", "Manual approvals fell."],
    ["The introduction of the policy reduced manual approvals."],
  ],
  [
    ["We investigated the deployment.", "We retried it afterwards."],
    [
      "A thorough investigation of the deployment is required before retrying it.",
    ],
  ],
  [
    ["Customer data was exposed.", "The report records this."],
    ["The report records the exposure of customer data during the incident."],
  ],
  [
    ["The alert received a late response.", "Recovery took longer."],
    ["A delayed response to the alert increased the recovery time."],
  ],
  [
    ["The legacy component will be replaced.", "This is planned next quarter."],
    ["The replacement of the legacy component is planned for next quarter."],
  ],
  [
    ["The team agreed.", "They postponed the launch."],
    ["The team reached an agreement to postpone the public launch."],
  ],
  [
    ["Privileged activity was not monitored enough.", "The audit found this."],
    ["The audit found insufficient monitoring of privileged account activity."],
  ],
  [
    ["The release manager must approve the change.", "This is mandatory."],
    ["The change requires formal approval from the release manager."],
  ],
  [
    ["The request queue was overloaded.", "Failures followed."],
    ["The overload of the request queue caused intermittent failures."],
  ],
  [
    ["The backup was restored successfully.", "We received confirmation."],
    ["We received confirmation of the successful restoration of the backup."],
  ],
];

const modalProofs: ProofSeed[] = [
  [
    "The team ",
    "should have review",
    " the dashboard before approval.",
    ["should have reviewed"],
  ],
  [
    "The new gateway rule ",
    "must caused",
    " the timeout.",
    ["must have caused"],
  ],
  [
    "The alert ",
    "might suppressed",
    " before on-call saw it.",
    ["might have been suppressed"],
  ],
  [
    "This regression ",
    "cannot passed",
    " the final smoke test.",
    ["cannot have passed", "can't have passed"],
  ],
  [
    "We ",
    "should not started",
    " the migration without a rollback plan.",
    ["should not have started", "shouldn't have started"],
  ],
  [
    "The vendor ",
    "may renewed",
    " the certificate too late.",
    ["may have renewed"],
  ],
  [
    "The credentials ",
    "should have rotate",
    " before the audit.",
    ["should have been rotated"],
  ],
  [
    "The outage ",
    "could lasted",
    " longer without traffic redirection.",
    ["could have lasted"],
  ],
  [
    "The engineer ",
    "might used",
    " the staging endpoint.",
    ["might have used"],
  ],
  [
    "The script ",
    "ought tested",
    " at production scale.",
    ["ought to have been tested", "should have been tested"],
  ],
];

const reportingProofs: ProofSeed[] = [
  [
    "The lead ",
    "recommended to expand",
    " monitoring coverage.",
    ["recommended expanding"],
  ],
  [
    "Security ",
    "asked that service owners rotate",
    " their tokens.",
    ["asked service owners to rotate"],
  ],
  [
    "The team ",
    "admitted to change",
    " configuration without review.",
    ["admitted changing"],
  ],
  [
    "The manager ",
    "warned the team do not bypass",
    " the workflow.",
    ["warned the team not to bypass"],
  ],
  [
    "The reviewer ",
    "asked did the rollback",
    " have a test record.",
    ["asked whether the rollback had"],
  ],
  [
    "The vendor ",
    "stated the patch will be",
    " available that evening.",
    ["stated that the patch would be"],
  ],
  [
    "The analyst ",
    "pointed out the sequence needs",
    " validation.",
    ["pointed out that the sequence needed"],
  ],
  [
    "The client ",
    "expected receiving",
    " an analysis by Friday.",
    ["expected to receive"],
  ],
  [
    "The postmortem ",
    "recommended to expand",
    " monitoring coverage.",
    [
      "recommended expanding",
      "recommended that monitoring coverage be expanded",
    ],
  ],
  [
    "The lead ",
    "confirmed the impact to be",
    " limited.",
    ["confirmed that the impact was"],
  ],
];

const nominalProofs: ProofSeed[] = [
  [
    "The policy's ",
    "introduce",
    " reduced manual approvals.",
    ["introduction"],
  ],
  [
    "We need an ",
    "investigate",
    " before retrying the deployment.",
    ["investigation"],
  ],
  [
    "The report records the data ",
    "expose",
    " during the incident.",
    ["exposure"],
  ],
  ["A delayed ", "respond", " increased recovery time.", ["response"]],
  [
    "The legacy component's ",
    "replace",
    " is planned next quarter.",
    ["replacement"],
  ],
  ["The team reached an ", "agree", " to postpone the launch.", ["agreement"]],
  [
    "The audit found insufficient ",
    "monitor",
    " of privileged accounts.",
    ["monitoring"],
  ],
  [
    "The change requires formal ",
    "approve",
    " from the release manager.",
    ["approval"],
  ],
  ["The queue ", "overload", " caused intermittent failures.", ["overload"]],
  [
    "We received confirmation of the backup's successful ",
    "restore",
    ".",
    ["restoration"],
  ],
];

export const b2FormalReportingSentenceCombiningExercises: GrammarSentenceCombiningExercise[] =
  [
    ...combines(
      "b2_modalperfect",
      "b2_modal_perfects",
      modalCombines,
      modalHint,
    ),
    ...combines(
      "b2_report",
      "b2_reporting_verbs",
      reportingCombines,
      reportingHint,
    ),
    ...combines(
      "b2_nominal",
      "b2_nominalisation_formal",
      nominalCombines,
      nominalHint,
    ),
  ];

export const b2FormalReportingProofreaderExercises: GrammarProofreaderExercise[] =
  [
    ...proofs("b2_modalperfect", "b2_modal_perfects", modalProofs, modalHint),
    ...proofs(
      "b2_report",
      "b2_reporting_verbs",
      reportingProofs,
      reportingHint,
    ),
    ...proofs(
      "b2_nominal",
      "b2_nominalisation_formal",
      nominalProofs,
      nominalHint,
    ),
  ];
