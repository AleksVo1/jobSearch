import type {
  GrammarGapFillExercise,
  GrammarProofreaderExercise,
  GrammarSentenceCombiningExercise,
  GrammarTopic,
  LocalizedText,
} from "../grammar";

type GapSeed = readonly [string, string, string[]];
type CombiningSeed = readonly [string[], string[]];
type ProofSeed = readonly [string, string, string, string[]];

const genericPrompt: LocalizedText = {
  en: "Complete the sentence with the correct target structure.",
  uk: "Доповніть речення правильною цільовою конструкцією.",
};

function gapExercises(
  prefix: string,
  rows: GapSeed[],
  hint: LocalizedText,
  explanation: LocalizedText,
): GrammarGapFillExercise[] {
  return rows.map(([sentenceBefore, sentenceAfter, answers], index) => ({
    id: `${prefix}_gap_${String(index + 1).padStart(2, "0")}`,
    type: "gap_fill",
    prompt: genericPrompt,
    sentenceBefore,
    sentenceAfter,
    answers,
    hint,
    explanation,
  }));
}

function combiningExercises(
  prefix: string,
  topicId: string,
  rows: CombiningSeed[],
  hint: LocalizedText,
  explanation: LocalizedText,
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
    explanation,
  }));
}

function proofreaderExercises(
  prefix: string,
  topicId: string,
  rows: ProofSeed[],
  hint: LocalizedText,
  explanation: LocalizedText,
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
    explanation,
  }));
}

const mixedHint: LocalizedText = {
  en: "Match the time of the condition with the time of its result.",
  uk: "Узгодьте час умови з часом її наслідку.",
};
const mixedExplanation: LocalizedText = {
  en: "A mixed conditional connects an unreal past cause with a present result, or a present state with a past result.",
  uk: "Змішаний умовний поєднує нереальну минулу причину з теперішнім наслідком або теперішній стан із минулим наслідком.",
};
const wishHint: LocalizedText = {
  en: "Use a past form for a present wish and Past Perfect for a past regret.",
  uk: "Використовуйте минулу форму для теперішнього бажання та Past Perfect для жалю про минуле.",
};
const wishExplanation: LocalizedText = {
  en: "Wish and if only express an unreal situation; the tense shows whether it concerns now or an earlier time.",
  uk: "Wish та if only виражають нереальну ситуацію; час показує, чи вона стосується теперішнього або минулого.",
};
const deductionHint: LocalizedText = {
  en: "Choose the modal that matches how certain the evidence makes you.",
  uk: "Оберіть модальне дієслово відповідно до впевненості, яку дають докази.",
};
const deductionExplanation: LocalizedText = {
  en: "Must shows a strong logical conclusion, might or could a possibility, and cannot a conclusion that conflicts with the evidence.",
  uk: "Must виражає сильний логічний висновок, might або could — можливість, а cannot — висновок, що суперечить доказам.",
};
const causativeHint: LocalizedText = {
  en: "Use the passive when the action matters; use have or get something done when another person provides the service.",
  uk: "Використовуйте пасив, коли важлива дія; have або get something done — коли послугу виконує інша людина.",
};
const causativeExplanation: LocalizedText = {
  en: "The passive focuses on what happened, while the causative says that someone arranged for another person to do it.",
  uk: "Пасив фокусується на тому, що сталося, а каузатив показує, що хтось організував виконання дії іншою людиною.",
};

const mixedGaps = gapExercises(
  "b1pmix",
  [
    [
      "If I",
      "the migration notes, I would understand this rollback now.",
      ["had saved"],
    ],
    [
      "If the team",
      "better monitoring, it would have noticed the outage earlier.",
      ["had"],
    ],
    [
      "If she",
      "the security training last year, she would be eligible for this project now.",
      ["had completed"],
    ],
    [
      "If our deployment process",
      "more reliable, we would not have delayed the release yesterday.",
      ["were"],
    ],
    [
      "If I",
      "the client requirements more carefully, I would not be rewriting the feature now.",
      ["had read"],
    ],
    [
      "If the database",
      "more capacity, it would have handled last night's traffic spike.",
      ["had"],
    ],
    [
      "If he",
      "the incident channel, he would know about the fix now.",
      ["had joined"],
    ],
    [
      "If we",
      "a clearer escalation policy, the on-call engineer would have acted sooner.",
      ["had"],
    ],
    [
      "If the API",
      "less fragile, we would not have needed a hotfix last Friday.",
      ["were"],
    ],
    [
      "If I",
      "the bug before the demo, I would feel more confident about the release now.",
      ["had fixed"],
    ],
  ],
  mixedHint,
  mixedExplanation,
);

const mixedCombining = combiningExercises(
  "b1pmix",
  "b1_plus_mixed_conditionals",
  [
    [
      [
        "I did not document the workaround.",
        "I cannot reproduce the issue now.",
      ],
      ["If I had documented the workaround, I could reproduce the issue now."],
    ],
    [
      [
        "The team does not have a staging environment.",
        "It missed the integration problem last week.",
      ],
      [
        "If the team had a staging environment, it would not have missed the integration problem last week.",
      ],
    ],
    [
      [
        "She did not accept the mentoring offer.",
        "She is not leading the new project now.",
      ],
      [
        "If she had accepted the mentoring offer, she would be leading the new project now.",
      ],
    ],
    [
      [
        "The release process is too manual.",
        "We postponed the patch yesterday.",
      ],
      [
        "If the release process were less manual, we would not have postponed the patch yesterday.",
      ],
    ],
    [
      ["We did not retain the logs.", "We cannot identify the root cause now."],
      ["If we had retained the logs, we could identify the root cause now."],
    ],
    [
      [
        "The service has weak rate limiting.",
        "It crashed during the campaign last month.",
      ],
      [
        "If the service had stronger rate limiting, it would not have crashed during the campaign last month.",
      ],
    ],
    [
      [
        "I did not practise the presentation.",
        "I am nervous before the interview now.",
      ],
      [
        "If I had practised the presentation, I would not be nervous before the interview now.",
      ],
    ],
    [
      [
        "The team is not more diverse.",
        "It did not spot the accessibility issue earlier.",
      ],
      [
        "If the team were more diverse, it might have spotted the accessibility issue earlier.",
      ],
    ],
    [
      [
        "He did not create a backup.",
        "He cannot restore the configuration now.",
      ],
      ["If he had created a backup, he could restore the configuration now."],
    ],
    [
      [
        "The codebase is difficult to test.",
        "We spent all weekend on regression testing.",
      ],
      [
        "If the codebase were easier to test, we would not have spent all weekend on regression testing.",
      ],
    ],
  ],
  mixedHint,
  mixedExplanation,
);

const mixedProofs = proofreaderExercises(
  "b1pmix",
  "b1_plus_mixed_conditionals",
  [
    [
      "If I ",
      "saved",
      " the logs, I would understand the failure now.",
      ["had saved"],
    ],
    [
      "If the team ",
      "would have better",
      " monitoring, it would have alerted us earlier.",
      ["had better"],
    ],
    [
      "If she had joined the project, she ",
      "will be",
      " the technical lead now.",
      ["would be"],
    ],
    [
      "If the service ",
      "had",
      " more capacity now, it would have survived the traffic spike.",
      ["had"],
    ],
    [
      "If we had tested the rollback, we ",
      "can deploy",
      " it safely now.",
      ["could deploy"],
    ],
    [
      "If I ",
      "would read",
      " the brief more carefully, I would have asked better questions yesterday.",
      ["had read"],
    ],
    [
      "If the process were clearer, we ",
      "will not have missed",
      " the approval deadline.",
      ["would not have missed"],
    ],
    [
      "If he had taken notes, he ",
      "knows",
      " the decision now.",
      ["would know"],
    ],
    [
      "If the API were stable, we ",
      "would not need",
      " a hotfix last night.",
      ["would not have needed"],
    ],
    [
      "If I had accepted the feedback, I ",
      "am",
      " more prepared now.",
      ["would be"],
    ],
  ],
  mixedHint,
  mixedExplanation,
);

const wishGaps = gapExercises(
  "b1pwish",
  [
    ["I wish the test environment", "available this morning.", ["were", "was"]],
    ["She wishes she", "more time to review the pull request.", ["had"]],
    ["If only we", "a backup before the migration.", ["had created"]],
    ["I wish I", "the stakeholder about the risk yesterday.", ["had told"]],
    ["They wish the release", "less urgent right now.", ["were", "was"]],
    [
      "He wishes he",
      "the production credentials last week.",
      ["had not shared", "hadn't shared"],
    ],
    ["If only the logs", "more detailed.", ["were", "were more detailed"]],
    ["I wish our vendor", "to support tickets faster.", ["would respond"]],
    [
      "She wishes the team",
      "the scope before they started development.",
      ["had clarified"],
    ],
    ["If only I", "how long the migration would take.", ["knew"]],
  ],
  wishHint,
  wishExplanation,
);

const wishCombining = combiningExercises(
  "b1pwish",
  "b1_plus_wishes_regrets",
  [
    [
      ["The staging server is offline.", "I want it to be online."],
      ["I wish the staging server were online."],
    ],
    [
      ["We did not save the configuration.", "We regret this."],
      ["We wish we had saved the configuration."],
    ],
    [
      [
        "The vendor does not answer quickly.",
        "I want the vendor to change this behaviour.",
      ],
      ["I wish the vendor would answer more quickly."],
    ],
    [
      ["I do not know the root cause.", "I want to know it."],
      ["I wish I knew the root cause."],
    ],
    [
      ["She accepted the deadline without checking it.", "She regrets it."],
      ["She wishes she had not accepted the deadline without checking it."],
    ],
    [
      ["The dashboard is not clearer.", "We want it to be clearer."],
      ["If only the dashboard were clearer."],
    ],
    [
      ["They did not invite security to the review.", "They regret this."],
      ["They wish they had invited security to the review."],
    ],
    [
      ["The team keeps changing priorities.", "I want that to stop."],
      ["I wish the team would stop changing priorities."],
    ],
    [
      ["I cannot attend the interview tomorrow.", "I want to attend it."],
      ["I wish I could attend the interview tomorrow."],
    ],
    [
      ["We released without a rollback plan.", "We regret it."],
      ["If only we had prepared a rollback plan before the release."],
    ],
  ],
  wishHint,
  wishExplanation,
);

const wishProofs = proofreaderExercises(
  "b1pwish",
  "b1_plus_wishes_regrets",
  [
    [
      "I wish the test environment ",
      "is",
      " available today.",
      ["were", "was"],
    ],
    ["She wishes she ", "has", " more time for the code review.", ["had"]],
    ["If only we ", "saved", " the backup before the outage.", ["had saved"]],
    ["I wish the vendor ", "will reply", " sooner.", ["would reply"]],
    [
      "He wishes he ",
      "doesn't approve",
      " that rushed deployment yesterday.",
      ["hadn't approved", "had not approved"],
    ],
    ["If only the documentation ", "was", " clearer now.", ["were", "was"]],
    ["We wish we ", "know", " the customer impact now.", ["knew"]],
    [
      "She wishes the team ",
      "would have tested",
      " the feature before launch.",
      ["had tested"],
    ],
    ["I wish I ", "can join", " the incident call tomorrow.", ["could join"]],
    [
      "If only they ",
      "hadn't ignore",
      " the warning.",
      ["hadn't ignored", "had not ignored"],
    ],
  ],
  wishHint,
  wishExplanation,
);

const deductionGaps = gapExercises(
  "b1pmod",
  [
    [
      "The status page is green, so the outage",
      "resolved.",
      ["must have been"],
    ],
    [
      "The error could",
      "by a recent configuration change.",
      ["have been caused"],
    ],
    [
      "She has not replied; she",
      "in another meeting.",
      ["might be", "could be"],
    ],
    [
      "This cannot",
      "the final build because the version number is different.",
      ["be"],
    ],
    [
      "They",
      "the alert: it was sent to the wrong channel.",
      ["cannot have seen", "can't have seen"],
    ],
    ["The service", "slow because CPU usage is at 100%.", ["must be"]],
    [
      "He",
      "the report already; the dashboard shows no activity.",
      ["might not have read", "may not have read"],
    ],
    [
      "That",
      "a production key; production keys have a different prefix.",
      ["cannot be", "can't be"],
    ],
    [
      "The team",
      "the issue overnight, but we need to verify the patch.",
      ["may have fixed", "might have fixed"],
    ],
    [
      "The deployment",
      "successful because the health check is still failing.",
      ["cannot have been", "can't have been"],
    ],
  ],
  deductionHint,
  deductionExplanation,
);

const deductionCombining = combiningExercises(
  "b1pmod",
  "b1_plus_modal_deduction",
  [
    [
      [
        "The audit log shows a successful login.",
        "It is almost certain that she accessed the account.",
      ],
      ["She must have accessed the account."],
    ],
    [
      [
        "The service is unavailable, but there is no evidence of a deployment.",
        "A network problem is possible.",
      ],
      ["There might be a network problem."],
    ],
    [
      [
        "The checksum differs from the release checksum.",
        "This is not the approved package.",
      ],
      ["This cannot be the approved package."],
    ],
    [
      [
        "No one acknowledged the alert.",
        "It is possible that they did not see it.",
      ],
      ["They might not have seen the alert."],
    ],
    [
      [
        "The queue is empty and the consumer is running.",
        "It is almost certain that the jobs were processed.",
      ],
      ["The jobs must have been processed."],
    ],
    [
      [
        "The certificate expired yesterday.",
        "The browser warning is probably connected to it.",
      ],
      ["The browser warning may be caused by the expired certificate."],
    ],
    [
      [
        "The branch has no new commits.",
        "This was not a deployment from that branch.",
      ],
      ["This cannot have been a deployment from that branch."],
    ],
    [
      [
        "The meeting is still on her calendar.",
        "She is possibly in the meeting.",
      ],
      ["She could be in the meeting."],
    ],
    [
      [
        "The bug disappeared after the cache was cleared.",
        "The cache was probably responsible.",
      ],
      ["The cache must have caused the bug."],
    ],
    [
      [
        "The test result has no timestamp.",
        "It is possible that the data is old.",
      ],
      ["The data might be old."],
    ],
  ],
  deductionHint,
  deductionExplanation,
);

const deductionProofs = proofreaderExercises(
  "b1pmod",
  "b1_plus_modal_deduction",
  [
    ["The patch ", "must to be", " ready; all checks passed.", ["must be"]],
    [
      "They ",
      "can't saw",
      " the warning because it went to another channel.",
      ["can't have seen", "cannot have seen"],
    ],
    [
      "This ",
      "mustn't be",
      " the production database; the region is wrong.",
      ["can't be", "cannot be"],
    ],
    [
      "The service ",
      "might has crashed",
      " during the traffic spike.",
      ["might have crashed"],
    ],
    [
      "She ",
      "must be forgot",
      " to attach the report.",
      ["must have forgotten"],
    ],
    [
      "The token ",
      "cannot to work",
      " because it has expired.",
      ["cannot work", "can't work"],
    ],
    ["The team ", "may fixed", " the bug overnight.", ["may have fixed"]],
    [
      "That ",
      "couldn't have been",
      " a valid response; the schema rejects it.",
      ["cannot have been", "can't have been"],
    ],
    ["He ", "might be left", " the office already.", ["might have left"]],
    [
      "The alerts ",
      "must sent",
      " because the incident channel is active.",
      ["must have been sent"],
    ],
  ],
  deductionHint,
  deductionExplanation,
);

const causativeGaps = gapExercises(
  "b1pcaus",
  [
    [
      "We",
      "the vulnerability scan before the release.",
      ["had completed", "had the vulnerability scan completed"],
    ],
    [
      "The team",
      "the certificates renewed by the provider last week.",
      ["had"],
    ],
    ["She", "her laptop repaired after the hardware failure.", ["got", "had"]],
    [
      "The customer data",
      "before the test environment was shared.",
      ["was anonymised", "was anonymized"],
    ],
    ["We need to", "the access policy reviewed by legal.", ["have", "get"]],
    ["The failed deployment", "back within five minutes.", ["was rolled"]],
    [
      "He",
      "the monitoring dashboard configured by an external consultant.",
      ["had"],
    ],
    ["All affected users", "notified after the incident.", ["were"]],
    ["They", "the production database backed up every night.", ["have", "get"]],
    [
      "The release notes",
      "before the announcement was sent.",
      ["had been approved"],
    ],
  ],
  causativeHint,
  causativeExplanation,
);

const causativeCombining = combiningExercises(
  "b1pcaus",
  "b1_plus_passive_causative",
  [
    [
      ["An external specialist repaired her laptop.", "She arranged this."],
      ["She had her laptop repaired by an external specialist."],
    ],
    [
      ["Legal reviewed the access policy.", "We arranged this."],
      ["We had the access policy reviewed by legal."],
    ],
    [
      [
        "Someone rolled back the deployment.",
        "The report should focus on the deployment.",
      ],
      ["The deployment was rolled back."],
    ],
    [
      ["The provider renewed our certificates.", "The team arranged this."],
      ["The team had its certificates renewed by the provider."],
    ],
    [
      ["A consultant configured the dashboard.", "He arranged this."],
      ["He got the dashboard configured by a consultant."],
    ],
    [
      ["The system anonymised the data.", "Focus on the data."],
      ["The data was anonymised by the system."],
    ],
    [
      ["Security will test the integration.", "We need to arrange it."],
      ["We need to have the integration tested by security."],
    ],
    [
      ["Someone sent the incident notice.", "Focus on the users."],
      ["The users were sent the incident notice."],
    ],
    [
      ["The vendor will replace the server disk.", "They arranged this."],
      ["They will have the server disk replaced by the vendor."],
    ],
    [
      ["The team restored the backup.", "Focus on the backup."],
      ["The backup was restored by the team."],
    ],
  ],
  causativeHint,
  causativeExplanation,
);

const causativeProofs = proofreaderExercises(
  "b1pcaus",
  "b1_plus_passive_causative",
  [
    ["We had the certificates ", "renew", " before the deadline.", ["renewed"]],
    [
      "The deployment ",
      "was rollback",
      " after the health check failed.",
      ["was rolled back"],
    ],
    ["She got her laptop ", "repair", " by the support team.", ["repaired"]],
    [
      "The data ",
      "was anonymise",
      " before testing.",
      ["was anonymised", "was anonymized"],
    ],
    ["They had the audit ", "to complete", " by Friday.", ["completed"]],
    [
      "All users ",
      "was notified",
      " about the maintenance window.",
      ["were notified"],
    ],
    [
      "He had the dashboard ",
      "configuring",
      " by a consultant.",
      ["configured"],
    ],
    ["The backup ", "has restore", " successfully.", ["has been restored"]],
    ["We need to get the policy ", "review", " by legal.", ["reviewed"]],
    [
      "The incident report ",
      "was wrote",
      " after the outage.",
      ["was written"],
    ],
  ],
  causativeHint,
  causativeExplanation,
);

export const b1PlusConditionalsModalsTopics: GrammarTopic[] = [
  {
    id: "b1_plus_mixed_conditionals",
    level: "B1+",
    title: {
      en: "Mixed conditionals for causes and consequences",
      uk: "Змішані умовні для причин і наслідків",
    },
    summary: {
      en: "Connect an unreal past cause with a present result, and vice versa.",
      uk: "Поєднуйте нереальну минулу причину з теперішнім наслідком і навпаки.",
    },
    formula:
      "If + Past Perfect, would / could + V1 · If + Past, would have + V3",
    markers: ["if", "would", "could", "now", "earlier"],
    examples: [
      {
        correct:
          "If we had retained the logs, we could identify the root cause now.",
        translation:
          "Якби ми зберегли логи, ми могли б визначити першопричину зараз.",
      },
    ],
    commonMistake: {
      incorrect: "If I saved the logs, I would understand it now.",
      correct: "If I had saved the logs, I would understand it now.",
    },
    exercises: mixedGaps,
  },
  {
    id: "b1_plus_wishes_regrets",
    level: "B1+",
    title: {
      en: "Wishes, regrets, and unreal preferences",
      uk: "Бажання, жаль і нереальні переваги",
    },
    summary: {
      en: "Express dissatisfaction with a current situation and regret about an earlier decision.",
      uk: "Висловлюйте невдоволення поточною ситуацією та жаль про попереднє рішення.",
    },
    formula: "wish + Past · wish + Past Perfect · wish + would",
    markers: ["wish", "if only", "would", "had"],
    examples: [
      {
        correct: "I wish we had prepared a rollback plan.",
        translation: "Шкода, що ми не підготували план відкату.",
      },
    ],
    commonMistake: {
      incorrect: "I wish I knew it yesterday.",
      correct: "I wish I had known it yesterday.",
    },
    exercises: wishGaps,
  },
  {
    id: "b1_plus_modal_deduction",
    level: "B1+",
    title: {
      en: "Modal verbs of deduction",
      uk: "Модальні дієслова для висновків",
    },
    summary: {
      en: "State logical conclusions and possibilities from technical evidence.",
      uk: "Формулюйте логічні висновки й можливості на основі технічних доказів.",
    },
    formula: "must / might / could / cannot + V1 · modal + have + V3",
    markers: ["must", "might", "could", "cannot", "evidence"],
    examples: [
      {
        correct:
          "The jobs must have been processed because the queue is empty.",
        translation: "Завдання, мабуть, були оброблені, бо черга порожня.",
      },
    ],
    commonMistake: {
      incorrect: "It must to be a network issue.",
      correct: "It must be a network issue.",
    },
    exercises: deductionGaps,
  },
  {
    id: "b1_plus_passive_causative",
    level: "B1+",
    title: {
      en: "Passive and causative structures",
      uk: "Пасивні та каузативні конструкції",
    },
    summary: {
      en: "Report actions objectively and arrange work performed by another person.",
      uk: "Об’єктивно описуйте дії та організовуйте роботу, яку виконує інша людина.",
    },
    formula: "be + V3 · have / get + object + V3",
    markers: ["was", "were", "had", "got", "by"],
    examples: [
      {
        correct: "We had the access policy reviewed by legal.",
        translation:
          "Ми організували перевірку політики доступу юридичним відділом.",
      },
    ],
    commonMistake: {
      incorrect: "We had the policy to review by legal.",
      correct: "We had the policy reviewed by legal.",
    },
    exercises: causativeGaps,
  },
];

export const b1PlusConditionalsModalsSentenceCombiningExercises = [
  ...mixedCombining,
  ...wishCombining,
  ...deductionCombining,
  ...causativeCombining,
];

export const b1PlusConditionalsModalsProofreaderExercises = [
  ...mixedProofs,
  ...wishProofs,
  ...deductionProofs,
  ...causativeProofs,
];
