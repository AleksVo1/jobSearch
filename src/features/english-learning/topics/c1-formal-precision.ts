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
      "Combine the points into one precise professional sentence.",
      "Об’єднайте думки в одне точне професійне речення.",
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

const subjunctiveHint = text(
  "After formal recommendation, necessity, and demand expressions, use the base verb in the that-clause.",
  "Після формального висловлення рекомендації, необхідності чи вимоги використовуйте базову форму дієслова в that-частині.",
);
const reportingHint = text(
  "Choose a reporting verb and complement pattern that preserves both the evidence and the speaker’s stance.",
  "Оберіть дієслово звітування та конструкцію, що передають і доказ, і позицію мовця.",
);
const ellipsisHint = text(
  "Use substitution or auxiliary ellipsis to avoid repetition while keeping the reference unambiguous.",
  "Використовуйте заміну або еліпсис допоміжного дієслова, щоб уникнути повтору й зберегти однозначне посилання.",
);

const subjunctiveGaps: GapSeed[] = [
  [
    "It is essential that the access logs",
    "retained for the full audit period.",
    ["be"],
  ],
  [
    "The board requested that the vendor",
    "a revised remediation plan.",
    ["submit"],
  ],
  [
    "We recommend that every service owner",
    "the exception before release.",
    ["review"],
  ],
  [
    "The incident lead insisted that the timeline",
    "independently verified.",
    ["be"],
  ],
  [
    "It is vital that no customer data",
    "outside the approved region.",
    ["be processed"],
  ],
  [
    "Legal advised that the statement",
    "until the evidence is complete.",
    ["not be issued"],
  ],
  ["The committee proposed that the launch", "by one week.", ["be delayed"]],
  [
    "Should the dependency",
    "unavailable, the fallback procedure will apply.",
    ["become"],
  ],
  [
    "Were the risk level",
    "further, we would pause the rollout.",
    ["to increase"],
  ],
  [
    "The policy requires that privileged access",
    "after every role change.",
    ["be revoked"],
  ],
];

const reportingGaps: GapSeed[] = [
  [
    "The supplier",
    "that the reported latency was caused by an upstream network issue.",
    ["maintained"],
  ],
  [
    "The review panel",
    "that the existing evidence was insufficient for approval.",
    ["concluded"],
  ],
  [
    "The engineering lead",
    "having bypassed the documented change process.",
    ["acknowledged"],
  ],
  [
    "The audit",
    "the team to preserve all relevant deployment records.",
    ["required"],
  ],
  [
    "The vendor",
    "that it had altered the retention setting without notice.",
    ["denied"],
  ],
  [
    "The postmortem",
    "the incident primarily to incomplete monitoring coverage.",
    ["attributed"],
  ],
  ["The manager", "that the timeline might need to be revised.", ["conceded"]],
  [
    "The investigator",
    "the claim that the rollback had been tested.",
    ["challenged"],
  ],
  [
    "The architect",
    "the team against introducing an unbounded retry loop.",
    ["cautioned"],
  ],
  [
    "The client",
    "the provider to explain the control failure in writing.",
    ["urged"],
  ],
];

const ellipsisGaps: GapSeed[] = [
  [
    "The platform team has completed its review, and security",
    "as well.",
    ["has"],
  ],
  [
    "If the primary region cannot recover, the secondary one",
    "take over.",
    ["will"],
  ],
  [
    "The team agreed to document the workaround and subsequently",
    ".",
    ["did so"],
  ],
  ["We need a resilient deployment plan, not merely a faster", ".", ["one"]],
  ["The new dashboard is clearer than the previous", ".", ["one"]],
  [
    "The release notes did not mention the limitation, nor",
    "the operational guide.",
    ["did"],
  ],
  [
    "The reviewers questioned the initial estimate, as",
    "the finance team.",
    ["did"],
  ],
  [
    "Some services were patched immediately; the remaining",
    "were scheduled for the next window.",
    ["ones"],
  ],
  [
    "The team may defer the migration, but it",
    "not ignore the data-retention issue.",
    ["may"],
  ],
  [
    "The provider said it would resolve the defect, but it has not yet",
    ".",
    ["done so"],
  ],
];

export const c1FormalPrecisionTopics: GrammarTopic[] = [
  {
    id: "c1_formal_subjunctive",
    level: "C1",
    title: text(
      "Formal subjunctive and contingency",
      "Формальний суб’юнктив і непередбачені ситуації",
    ),
    summary: text(
      "Frame formal requirements, recommendations, and contingent scenarios with precision.",
      "Точно формулюйте формальні вимоги, рекомендації та сценарії за певних умов.",
    ),
    formula: "It is essential that + subject + V1 · should / were + subject …",
    markers: [
      "essential that",
      "recommend that",
      "insist that",
      "should",
      "were to",
    ],
    examples: [
      {
        correct: "It is essential that the evidence be preserved.",
        translation: "Важливо, щоб докази було збережено.",
      },
      {
        correct: "Were the risk to increase, we would pause the rollout.",
        translation: "Якби ризик зріс, ми б призупинили розгортання.",
      },
    ],
    commonMistake: {
      incorrect: "It is essential that the evidence is preserved.",
      correct: "It is essential that the evidence be preserved.",
    },
    exercises: gaps("c1_subj", subjunctiveGaps, subjunctiveHint),
  },
  {
    id: "c1_advanced_reporting",
    level: "C1",
    title: text(
      "Advanced reporting and attribution",
      "Просунуте звітування та атрибуція",
    ),
    summary: text(
      "Attribute claims, evidence, and responsibility with appropriate professional distance.",
      "Передавайте твердження, докази й відповідальність із доречною професійною дистанцією.",
    ),
    formula:
      "maintain / concede / deny + that-clause · attribute + noun + to + noun",
    markers: [
      "maintained that",
      "acknowledged",
      "attributed",
      "conceded",
      "challenged",
    ],
    examples: [
      {
        correct:
          "The audit attributed the failure to incomplete monitoring coverage.",
        translation: "Аудит пов’язав збій із неповним покриттям моніторингом.",
      },
      {
        correct:
          "The supplier maintained that the control was operating correctly.",
        translation: "Постачальник наполягав, що контроль працював коректно.",
      },
    ],
    commonMistake: {
      incorrect: "The audit attributed the failure by incomplete monitoring.",
      correct: "The audit attributed the failure to incomplete monitoring.",
    },
    exercises: gaps("c1_report", reportingGaps, reportingHint),
  },
  {
    id: "c1_ellipsis_substitution",
    level: "C1",
    title: text("Ellipsis and substitution", "Еліпсис і заміна"),
    summary: text(
      "Avoid repetition elegantly while keeping formal technical communication unambiguous.",
      "Елегантно уникайте повторів, зберігаючи формальну технічну комунікацію однозначною.",
    ),
    formula: "auxiliary + so / neither + auxiliary · one / ones · do / did so",
    markers: ["so do I", "neither did", "one", "ones", "did so"],
    examples: [
      {
        correct: "Security has completed its review, and legal has as well.",
        translation: "Безпека завершила перевірку, і юридична команда також.",
      },
      {
        correct:
          "The team agreed to publish the timeline and did so the same day.",
        translation:
          "Команда погодилася опублікувати графік і зробила це того ж дня.",
      },
    ],
    commonMistake: {
      incorrect: "The team agreed to publish the timeline and did it so.",
      correct: "The team agreed to publish the timeline and did so.",
    },
    exercises: gaps("c1_ellipsis", ellipsisGaps, ellipsisHint),
  },
];

const subjunctiveCombines: CombineSeed[] = [
  [
    ["The audit trail must be preserved.", "This is essential."],
    ["It is essential that the audit trail be preserved."],
  ],
  [
    ["The vendor must submit a revised plan.", "The board requested this."],
    ["The board requested that the vendor submit a revised plan."],
  ],
  [
    ["Every owner should review the exception.", "We recommend this."],
    ["We recommend that every owner review the exception."],
  ],
  [
    [
      "The timeline must be verified independently.",
      "The incident lead insisted on this.",
    ],
    ["The incident lead insisted that the timeline be verified independently."],
  ],
  [
    ["No customer data should leave the region.", "This is vital."],
    [
      "It is vital that no customer data be processed outside the approved region.",
    ],
  ],
  [
    ["The statement should not be issued yet.", "Legal advised this."],
    [
      "Legal advised that the statement not be issued until the evidence is complete.",
    ],
  ],
  [
    ["The launch should be delayed.", "The committee proposed this."],
    ["The committee proposed that the launch be delayed."],
  ],
  [
    [
      "The dependency may become unavailable.",
      "Then the fallback procedure will apply.",
    ],
    [
      "Should the dependency become unavailable, the fallback procedure will apply.",
    ],
  ],
  [
    ["The risk may increase.", "Then we would pause the rollout."],
    ["Were the risk to increase, we would pause the rollout."],
  ],
  [
    [
      "Privileged access must be revoked after a role change.",
      "The policy requires this.",
    ],
    [
      "The policy requires that privileged access be revoked after every role change.",
    ],
  ],
];

const reportingCombines: CombineSeed[] = [
  [
    [
      "The supplier said the network issue caused latency.",
      "It continued to defend this view.",
    ],
    [
      "The supplier maintained that an upstream network issue had caused the latency.",
    ],
  ],
  [
    [
      "The evidence was insufficient.",
      "The review panel reached this conclusion.",
    ],
    [
      "The review panel concluded that the evidence was insufficient for approval.",
    ],
  ],
  [
    ["The team bypassed the process.", "The engineering lead admitted this."],
    [
      "The engineering lead acknowledged having bypassed the documented change process.",
    ],
  ],
  [
    ["All records must be preserved.", "The audit required this."],
    [
      "The audit required the team to preserve all relevant deployment records.",
    ],
  ],
  [
    ["The vendor altered the setting.", "The vendor said this was untrue."],
    [
      "The vendor denied that it had altered the retention setting without notice.",
    ],
  ],
  [
    [
      "Monitoring coverage was incomplete.",
      "The postmortem named it as the primary cause.",
    ],
    [
      "The postmortem attributed the incident primarily to incomplete monitoring coverage.",
    ],
  ],
  [
    [
      "The timeline may need revision.",
      "The manager reluctantly accepted this.",
    ],
    ["The manager conceded that the timeline might need to be revised."],
  ],
  [
    ["The rollback was tested.", "The investigator disputed this claim."],
    [
      "The investigator challenged the claim that the rollback had been tested.",
    ],
  ],
  [
    [
      "Do not introduce an unbounded retry loop.",
      "The architect warned the team.",
    ],
    [
      "The architect cautioned the team against introducing an unbounded retry loop.",
    ],
  ],
  [
    [
      "Explain the failure in writing.",
      "The client strongly encouraged the provider to do this.",
    ],
    [
      "The client urged the provider to explain the control failure in writing.",
    ],
  ],
];

const ellipsisCombines: CombineSeed[] = [
  [
    [
      "The platform team completed its review.",
      "Security completed its review too.",
    ],
    ["The platform team has completed its review, and security has as well."],
  ],
  [
    [
      "The primary region cannot recover.",
      "The secondary region will take over.",
    ],
    ["If the primary region cannot recover, the secondary one will take over."],
  ],
  [
    [
      "The team agreed to document the workaround.",
      "It documented it afterwards.",
    ],
    ["The team agreed to document the workaround and subsequently did so."],
  ],
  [
    [
      "We need a resilient deployment plan.",
      "We do not merely need a faster plan.",
    ],
    ["We need a resilient deployment plan, not merely a faster one."],
  ],
  [
    ["The new dashboard is clear.", "The previous dashboard was less clear."],
    ["The new dashboard is clearer than the previous one."],
  ],
  [
    [
      "The release notes did not mention the limitation.",
      "The operational guide did not mention it either.",
    ],
    [
      "The release notes did not mention the limitation, nor did the operational guide.",
    ],
  ],
  [
    [
      "The reviewers questioned the estimate.",
      "The finance team questioned it too.",
    ],
    ["The reviewers questioned the initial estimate, as did the finance team."],
  ],
  [
    [
      "Some services were patched immediately.",
      "The remaining services were scheduled later.",
    ],
    [
      "Some services were patched immediately; the remaining ones were scheduled for the next window.",
    ],
  ],
  [
    ["The team may defer the migration.", "The team may not ignore retention."],
    [
      "The team may defer the migration, but it may not ignore the data-retention issue.",
    ],
  ],
  [
    [
      "The provider said it would resolve the defect.",
      "It has not resolved it yet.",
    ],
    [
      "The provider said it would resolve the defect, but it has not yet done so.",
    ],
  ],
];

const subjunctiveProofs: ProofSeed[] = [
  [
    "It is essential that the audit trail ",
    "is retained",
    " for seven years.",
    ["be retained"],
  ],
  [
    "The board requested that the vendor ",
    "submits",
    " a revised plan.",
    ["submit"],
  ],
  ["We recommend that every owner ", "reviews", " the exception.", ["review"]],
  [
    "The incident lead insisted that the timeline ",
    "was verified",
    " independently.",
    ["be verified"],
  ],
  [
    "It is vital that no customer data ",
    "is processed",
    " outside the region.",
    ["be processed"],
  ],
  [
    "Legal advised that the statement ",
    "is not issued",
    " yet.",
    ["not be issued"],
  ],
  [
    "The committee proposed that the launch ",
    "is delayed",
    " by a week.",
    ["be delayed"],
  ],
  [
    "Should the dependency ",
    "becomes",
    " unavailable, the fallback applies.",
    ["become"],
  ],
  [
    "Were the risk ",
    "increased",
    ", we would pause the rollout.",
    ["to increase"],
  ],
  [
    "The policy requires that access ",
    "is revoked",
    " after a role change.",
    ["be revoked"],
  ],
];

const reportingProofs: ProofSeed[] = [
  [
    "The supplier ",
    "maintained the latency was",
    " caused upstream.",
    ["maintained that the latency was"],
  ],
  [
    "The panel ",
    "concluded the evidence to be",
    " insufficient.",
    ["concluded that the evidence was"],
  ],
  [
    "The lead ",
    "acknowledged to bypass",
    " the process.",
    ["acknowledged having bypassed"],
  ],
  [
    "The audit ",
    "required that the team preserves",
    " all records.",
    ["required the team to preserve"],
  ],
  [
    "The vendor ",
    "denied to alter",
    " the retention setting.",
    ["denied that it had altered"],
  ],
  [
    "The postmortem ",
    "attributed the incident by",
    " incomplete monitoring.",
    ["attributed the incident to"],
  ],
  [
    "The manager ",
    "conceded the timeline might",
    " need revision.",
    ["conceded that the timeline might"],
  ],
  [
    "The investigator ",
    "challenged that the rollback",
    " had been tested.",
    ["challenged the claim that the rollback"],
  ],
  [
    "The architect ",
    "cautioned the team to introducing",
    " an unbounded retry loop.",
    ["cautioned the team against introducing"],
  ],
  [
    "The client ",
    "urged that the provider explains",
    " the failure.",
    ["urged the provider to explain"],
  ],
];

const ellipsisProofs: ProofSeed[] = [
  [
    "The platform team has completed its review, and security ",
    "has completed it too",
    ".",
    ["has as well"],
  ],
  [
    "If the primary region cannot recover, the secondary ",
    "will take over it",
    ".",
    ["one will take over"],
  ],
  [
    "The team agreed to document the workaround and ",
    "did it so",
    ".",
    ["did so"],
  ],
  [
    "We need a resilient deployment plan, not merely a faster ",
    "it",
    ".",
    ["one"],
  ],
  [
    "The new dashboard is clearer than the previous ",
    "dashboard",
    ".",
    ["one"],
  ],
  [
    "The release notes did not mention the limitation, nor ",
    "the guide did",
    ".",
    ["did the guide"],
  ],
  [
    "The reviewers questioned the estimate, as ",
    "the finance team did it",
    ".",
    ["did the finance team"],
  ],
  [
    "Some services were patched; the remaining ",
    "one",
    " were scheduled later.",
    ["ones"],
  ],
  [
    "The team may defer the migration, but it ",
    "may not ignores",
    " retention.",
    ["may not ignore"],
  ],
  [
    "The provider said it would resolve the defect, but has not ",
    "done it so",
    " yet.",
    ["done so"],
  ],
];

export const c1FormalPrecisionSentenceCombiningExercises: GrammarSentenceCombiningExercise[] =
  [
    ...combines(
      "c1_subj",
      "c1_formal_subjunctive",
      subjunctiveCombines,
      subjunctiveHint,
    ),
    ...combines(
      "c1_report",
      "c1_advanced_reporting",
      reportingCombines,
      reportingHint,
    ),
    ...combines(
      "c1_ellipsis",
      "c1_ellipsis_substitution",
      ellipsisCombines,
      ellipsisHint,
    ),
  ];

export const c1FormalPrecisionProofreaderExercises: GrammarProofreaderExercise[] =
  [
    ...proofs(
      "c1_subj",
      "c1_formal_subjunctive",
      subjunctiveProofs,
      subjunctiveHint,
    ),
    ...proofs(
      "c1_report",
      "c1_advanced_reporting",
      reportingProofs,
      reportingHint,
    ),
    ...proofs(
      "c1_ellipsis",
      "c1_ellipsis_substitution",
      ellipsisProofs,
      ellipsisHint,
    ),
  ];
