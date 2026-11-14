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
  en: "Complete the sentence with the precise target structure.",
  uk: "Доповніть речення точною цільовою конструкцією.",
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

const discourseHint: LocalizedText = {
  en: "Choose a formal linker whose meaning and grammar fit the relationship between the two ideas.",
  uk: "Оберіть формальний сполучник, значення й граматика якого відповідають зв’язку між двома думками.",
};
const focusHint: LocalizedText = {
  en: "Use a cleft or fronted structure to focus attention on one part of the message without changing its meaning.",
  uk: "Використайте cleft або fronting-конструкцію, щоб акцентувати одну частину повідомлення без зміни змісту.",
};
const prepositionHint: LocalizedText = {
  en: "Use the complete fixed prepositional phrase; do not translate each word separately.",
  uk: "Використовуйте повну сталу прийменникову конструкцію, а не перекладайте кожне слово окремо.",
};

const discourseGaps: GapSeed[] = [
  [
    "The proposal is viable only",
    "the supplier can meet the stated recovery target.",
    ["insofar as", "to the extent that"],
  ],
  [
    "The new routing rule",
    "requests are directed to the nearest healthy region, reduced latency.",
    ["whereby"],
  ],
  [
    "The team reduced the retry interval,",
    "limiting the number of duplicate requests.",
    ["thereby"],
  ],
  [
    "",
    "the initial evidence, we should postpone a final conclusion.",
    ["Notwithstanding"],
  ],
  [
    "The rollout may proceed,",
    "the audit trail is retained for the required period.",
    ["provided that", "on condition that"],
  ],
  [
    "The estimate is conservative",
    "it excludes potential recovery costs.",
    ["in that"],
  ],
  [
    "The migration is low risk",
    "the rollback has been rehearsed successfully.",
    ["inasmuch as"],
  ],
  [
    "The incident was contained quickly;",
    ", the customer impact was material.",
    ["nonetheless", "nevertheless"],
  ],
  [
    "The approach is preferable",
    "it preserves the existing access boundaries.",
    ["because", "since"],
  ],
  [
    "The dashboard aggregates the raw events,",
    "making the trend visible to non-technical stakeholders.",
    ["thus"],
  ],
];

const focusGaps: GapSeed[] = [
  [
    "What the review",
    "was a gap in ownership, not a gap in tooling.",
    ["identified"],
  ],
  ["It was the missing timeout", "caused the retry storm.", ["that"]],
  [
    "The point I want to",
    "is that the current metric excludes abandoned sessions.",
    ["stress", "emphasise", "emphasize"],
  ],
  [
    "What matters most",
    "whether the rollback can be completed safely.",
    ["is"],
  ],
  [
    "It is the release manager",
    "should approve an exception to the freeze.",
    ["who"],
  ],
  [
    "I",
    "recommend documenting the operational assumption before sign-off.",
    ["do"],
  ],
  [
    "What the candidate demonstrated",
    "the ability to distinguish correlation from causation.",
    ["was"],
  ],
  ["The behaviour we need to", "is predictable failure under load.", ["avoid"]],
  [
    "It was after comparing both traces",
    "the team found the divergent request header.",
    ["that"],
  ],
  [
    "We",
    "need a rollback plan that can be executed without database access.",
    ["do"],
  ],
];

const prepositionGaps: GapSeed[] = [
  [
    "",
    "the retention policy, the backup must remain encrypted for seven years.",
    ["In accordance with"],
  ],
  [
    "",
    "the latest incident review, we recommend a staged rollout.",
    ["In light of"],
  ],
  [
    "The architecture group responded",
    "the platform team during the investigation.",
    ["on behalf of"],
  ],
  [
    "The customer record was recovered",
    "a verified offline backup.",
    ["by means of"],
  ],
  [
    "",
    "a regional outage, traffic will be shifted to the secondary provider.",
    ["In the event of"],
  ],
  [
    "",
    "access control, the proposed design creates no additional privileged path.",
    ["In terms of"],
  ],
  [
    "The optimisation improved latency",
    "increased operational complexity.",
    ["at the expense of"],
  ],
  [
    "",
    "the audit finding, the team supplied the requested evidence.",
    ["In response to"],
  ],
  [
    "",
    "the production deployment, all owners must confirm readiness.",
    ["With regard to", "Regarding"],
  ],
  [
    "The responsibilities are documented",
    "the service-level agreement.",
    ["in relation to"],
  ],
];

const discourseCombines: CombineSeed[] = [
  [
    [
      "The supplier meets the recovery target.",
      "The proposal is viable only in that case.",
    ],
    [
      "The proposal is viable only insofar as the supplier can meet the recovery target.",
    ],
  ],
  [
    ["The rule directs requests to healthy regions.", "It reduces latency."],
    [
      "The routing rule directs requests to healthy regions, thereby reducing latency.",
    ],
  ],
  [
    ["The evidence is incomplete.", "We should not make a final conclusion."],
    [
      "Notwithstanding the incomplete evidence, we should postpone a final conclusion.",
    ],
  ],
  [
    ["The audit trail is retained.", "Then the rollout may proceed."],
    ["The rollout may proceed provided that the audit trail is retained."],
  ],
  [
    [
      "The estimate excludes recovery costs.",
      "It is conservative for that reason.",
    ],
    [
      "The estimate is conservative in that it excludes potential recovery costs.",
    ],
  ],
  [
    ["The rollback was rehearsed.", "This makes the migration lower risk."],
    [
      "The migration is lower risk inasmuch as the rollback has been rehearsed.",
    ],
  ],
  [
    [
      "The incident was contained quickly.",
      "Customer impact was still material.",
    ],
    [
      "The incident was contained quickly; nonetheless, the customer impact was material.",
    ],
  ],
  [
    [
      "The approach preserves access boundaries.",
      "For that reason, it is preferable.",
    ],
    [
      "The approach is preferable because it preserves the existing access boundaries.",
    ],
  ],
  [
    [
      "The dashboard aggregates raw events.",
      "The trend becomes visible to stakeholders.",
    ],
    [
      "The dashboard aggregates raw events, thus making the trend visible to stakeholders.",
    ],
  ],
  [
    [
      "The contract is clear.",
      "The team can proceed only if the supplier confirms capacity.",
    ],
    [
      "Notwithstanding the clear contract, the team can proceed only insofar as the supplier confirms capacity.",
    ],
  ],
];

const focusCombines: CombineSeed[] = [
  [
    [
      "The review identified a gap in ownership.",
      "It did not identify a gap in tooling.",
    ],
    [
      "What the review identified was a gap in ownership, not a gap in tooling.",
    ],
  ],
  [
    [
      "A missing timeout caused the retry storm.",
      "Not another configuration did.",
    ],
    ["It was the missing timeout that caused the retry storm."],
  ],
  [
    [
      "The metric excludes abandoned sessions.",
      "This is the point I want to stress.",
    ],
    [
      "The point I want to stress is that the current metric excludes abandoned sessions.",
    ],
  ],
  [
    ["The rollback can be completed safely.", "This matters most."],
    ["What matters most is whether the rollback can be completed safely."],
  ],
  [
    [
      "The release manager should approve the exception.",
      "That person, not the developer, has the authority.",
    ],
    ["It is the release manager who should approve the exception."],
  ],
  [
    [
      "I recommend documenting the assumption.",
      "I want to make the recommendation emphatic.",
    ],
    ["I do recommend documenting the operational assumption before sign-off."],
  ],
  [
    [
      "The candidate distinguished correlation from causation.",
      "This was the key demonstration.",
    ],
    [
      "What the candidate demonstrated was the ability to distinguish correlation from causation.",
    ],
  ],
  [
    ["We need a rollback plan.", "It must not require database access."],
    [
      "We do need a rollback plan that can be executed without database access.",
    ],
  ],
  [
    [
      "The team compared both traces.",
      "After that, it found the divergent header.",
    ],
    [
      "It was after comparing both traces that the team found the divergent request header.",
    ],
  ],
  [
    [
      "Predictable failure under load is the behaviour to avoid.",
      "We need to focus on that behaviour.",
    ],
    ["The behaviour we need to avoid is predictable failure under load."],
  ],
];

const prepositionCombines: CombineSeed[] = [
  [
    [
      "The retention policy requires seven years.",
      "The backup must remain encrypted for that period.",
    ],
    [
      "In accordance with the retention policy, the backup must remain encrypted for seven years.",
    ],
  ],
  [
    [
      "The latest review revealed an incident pattern.",
      "We recommend a staged rollout because of it.",
    ],
    ["In light of the latest incident review, we recommend a staged rollout."],
  ],
  [
    [
      "The platform team was represented by the architecture group.",
      "This happened during the investigation.",
    ],
    [
      "The architecture group responded on behalf of the platform team during the investigation.",
    ],
  ],
  [
    [
      "A verified offline backup was used.",
      "The record was recovered with it.",
    ],
    [
      "The customer record was recovered by means of a verified offline backup.",
    ],
  ],
  [
    [
      "A regional outage occurs.",
      "Traffic will shift to the secondary provider.",
    ],
    [
      "In the event of a regional outage, traffic will shift to the secondary provider.",
    ],
  ],
  [
    [
      "The design has no extra privileged path.",
      "This is true in terms of access control.",
    ],
    [
      "In terms of access control, the proposed design creates no additional privileged path.",
    ],
  ],
  [
    ["Latency improved.", "Operational complexity increased as a cost."],
    [
      "The optimisation improved latency at the expense of increased operational complexity.",
    ],
  ],
  [
    ["The audit requested evidence.", "The team supplied it in response."],
    [
      "In response to the audit finding, the team supplied the requested evidence.",
    ],
  ],
  [
    [
      "The deployment is approaching.",
      "Owners must confirm readiness with regard to it.",
    ],
    [
      "With regard to the production deployment, all owners must confirm readiness.",
    ],
  ],
  [
    [
      "The agreement defines responsibilities.",
      "They are documented in relation to it.",
    ],
    [
      "The responsibilities are documented in relation to the service-level agreement.",
    ],
  ],
];

const discourseProofs: ProofSeed[] = [
  [
    "The proposal is viable ",
    "insofar the supplier",
    " can meet the recovery target.",
    ["insofar as the supplier"],
  ],
  [
    "The routing rule reduced latency, ",
    "whereas directing",
    " requests to healthy regions.",
    ["thereby directing"],
  ],
  [
    "",
    "Despite the evidence is incomplete",
    ", we should postpone a conclusion.",
    [
      "Notwithstanding the incomplete evidence",
      "Despite the incomplete evidence",
    ],
  ],
  [
    "The rollout may proceed ",
    "provided the audit trail is",
    " retained.",
    ["provided that the audit trail is"],
  ],
  [
    "The estimate is conservative ",
    "in that it excludes",
    " recovery costs.",
    ["because it excludes"],
  ],
  [
    "The migration is low risk ",
    "inasmuch the rollback",
    " was rehearsed.",
    ["inasmuch as the rollback"],
  ],
  [
    "The incident was contained quickly; ",
    "although",
    ", customer impact was material.",
    ["nonetheless", "nevertheless"],
  ],
  [
    "The dashboard aggregates events, ",
    "thereby the trend",
    " visible.",
    ["thus making the trend", "thereby making the trend"],
  ],
  [
    "",
    "Notwithstanding of",
    " the contract, capacity remains uncertain.",
    ["Notwithstanding"],
  ],
  [
    "The design is robust ",
    "insofar it",
    " preserves access boundaries.",
    ["insofar as it"],
  ],
];

const focusProofs: ProofSeed[] = [
  [
    "What the review ",
    "did identify",
    " was a gap in ownership.",
    ["identified"],
  ],
  [
    "It was the missing timeout ",
    "who caused",
    " the retry storm.",
    ["that caused"],
  ],
  [
    "The point I want to stress ",
    "are that",
    " the metric excludes sessions.",
    ["is that"],
  ],
  [
    "What matters most ",
    "are whether",
    " the rollback is safe.",
    ["is whether"],
  ],
  [
    "It is the release manager ",
    "that should approves",
    " the exception.",
    ["who should approve", "that should approve"],
  ],
  ["I ", "do recommends", " documenting the assumption.", ["do recommend"]],
  [
    "What the candidate demonstrated ",
    "were",
    " the ability to analyse evidence.",
    ["was"],
  ],
  [
    "The behaviour we need ",
    "avoid",
    " is unpredictable failure.",
    ["to avoid"],
  ],
  [
    "It was after comparing traces ",
    "when the team found",
    " the header.",
    ["that the team found"],
  ],
  ["We ", "do needs", " a rollback plan.", ["do need"]],
];

const prepositionProofs: ProofSeed[] = [
  [
    "",
    "According with",
    " the retention policy, the backup remains encrypted.",
    ["In accordance with"],
  ],
  [
    "",
    "In light the",
    " incident review, we recommend a staged rollout.",
    ["In light of the"],
  ],
  [
    "The group responded ",
    "in behalf of",
    " the platform team.",
    ["on behalf of"],
  ],
  [
    "The record was recovered ",
    "by mean of",
    " an offline backup.",
    ["by means of"],
  ],
  [
    "",
    "In event of",
    " an outage, traffic shifts to the secondary provider.",
    ["In the event of"],
  ],
  [
    "",
    "In terms access control",
    ", the design adds no privileged path.",
    ["In terms of access control"],
  ],
  [
    "Latency improved ",
    "at expense of",
    " operational complexity.",
    ["at the expense of"],
  ],
  [
    "",
    "In response the",
    " audit finding, the team supplied evidence.",
    ["In response to the"],
  ],
  [
    "",
    "With regard the",
    " deployment, owners must confirm readiness.",
    ["With regard to the"],
  ],
  [
    "Responsibilities are documented ",
    "in relation with",
    " the agreement.",
    ["in relation to"],
  ],
];

export const c1DiscourseTopics: GrammarTopic[] = [
  {
    id: "c1_discourse_precision",
    level: "C1",
    title: {
      en: "Discourse precision in arguments",
      uk: "Точність дискурсу в аргументації",
    },
    summary: {
      en: "Link complex evidence, limitations, and conclusions with precise formal connectors.",
      uk: "Точно поєднуйте складні докази, обмеження та висновки формальними сполучниками.",
    },
    formula: "insofar as · whereby · thereby · notwithstanding · provided that",
    markers: [
      "insofar as",
      "thereby",
      "notwithstanding",
      "provided that",
      "inasmuch as",
    ],
    examples: [
      {
        correct:
          "The proposal is viable only insofar as the supplier can meet the recovery target.",
        translation:
          "Пропозиція життєздатна лише тією мірою, якою постачальник може виконати ціль відновлення.",
      },
      {
        correct:
          "The routing rule directs requests to healthy regions, thereby reducing latency.",
        translation:
          "Правило маршрутизації спрямовує запити в здорові регіони, тим самим зменшуючи затримку.",
      },
    ],
    commonMistake: {
      incorrect: "The plan is viable insofar the supplier confirms capacity.",
      correct: "The plan is viable insofar as the supplier confirms capacity.",
    },
    exercises: gaps("c1_discourse", discourseGaps, discourseHint),
  },
  {
    id: "c1_fronting_focus",
    level: "C1",
    title: {
      en: "Fronting and focus structures",
      uk: "Fronting та фокусні конструкції",
    },
    summary: {
      en: "Direct attention to the decisive person, action, or evidence in a professional explanation.",
      uk: "Спрямовуйте увагу на вирішальну людину, дію або доказ у професійному поясненні.",
    },
    formula:
      "What + clause + be + focus · It is / was + focus + that / who · do + V1",
    markers: [
      "what matters",
      "it was",
      "the point is",
      "do recommend",
      "what we need",
    ],
    examples: [
      {
        correct: "What the review identified was a gap in ownership.",
        translation:
          "Те, що виявив перегляд, — це прогалина у відповідальності.",
      },
      {
        correct: "I do recommend documenting the assumption before sign-off.",
        translation:
          "Я справді рекомендую задокументувати припущення перед погодженням.",
      },
    ],
    commonMistake: {
      incorrect: "What the review did identify was a gap.",
      correct: "What the review identified was a gap.",
    },
    exercises: gaps("c1_focus", focusGaps, focusHint),
  },
  {
    id: "c1_complex_prepositions",
    level: "C1",
    title: {
      en: "Complex prepositional phrases",
      uk: "Складні прийменникові конструкції",
    },
    summary: {
      en: "Use fixed formal phrases accurately in reports, decisions, and stakeholder communication.",
      uk: "Точно використовуйте сталі формальні конструкції у звітах, рішеннях і комунікації зі стейкхолдерами.",
    },
    formula: "in accordance with · in light of · by means of · in the event of",
    markers: [
      "with regard to",
      "in response to",
      "on behalf of",
      "at the expense of",
      "in relation to",
    ],
    examples: [
      {
        correct:
          "In light of the latest review, we recommend a staged rollout.",
        translation:
          "У світлі останнього перегляду ми рекомендуємо поетапний rollout.",
      },
      {
        correct:
          "The record was recovered by means of a verified offline backup.",
        translation:
          "Запис відновили за допомогою перевіреної офлайн-резервної копії.",
      },
    ],
    commonMistake: {
      incorrect: "According with the policy, the backup is encrypted.",
      correct: "In accordance with the policy, the backup is encrypted.",
    },
    exercises: gaps("c1_prep", prepositionGaps, prepositionHint),
  },
];

export const c1DiscourseSentenceCombiningExercises: GrammarSentenceCombiningExercise[] =
  [
    ...combines(
      "c1_discourse",
      "c1_discourse_precision",
      discourseCombines,
      discourseHint,
    ),
    ...combines("c1_focus", "c1_fronting_focus", focusCombines, focusHint),
    ...combines(
      "c1_prep",
      "c1_complex_prepositions",
      prepositionCombines,
      prepositionHint,
    ),
  ];

export const c1DiscourseProofreaderExercises: GrammarProofreaderExercise[] = [
  ...proofs(
    "c1_discourse",
    "c1_discourse_precision",
    discourseProofs,
    discourseHint,
  ),
  ...proofs("c1_focus", "c1_fronting_focus", focusProofs, focusHint),
  ...proofs(
    "c1_prep",
    "c1_complex_prepositions",
    prepositionProofs,
    prepositionHint,
  ),
];
