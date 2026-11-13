import type { AppLanguage } from "@/components/providers/language-provider";

import {
  a2ExtraProofreaderExercises,
  a2ExtraSentenceCombiningExercises,
  a2ExtraTopics,
} from "@/features/english-learning/topics/a2-extra";
import {
  advancedProofreaderExercises,
  advancedSentenceCombiningExercises,
  advancedTopics,
} from "@/features/english-learning/topics/advanced";
import {
  b1ExtraProofreaderExercises,
  b1ExtraSentenceCombiningExercises,
  b1ExtraTopics,
} from "@/features/english-learning/topics/b1-extra";

export type LocalizedText = Record<AppLanguage, string>;

export type GrammarLevel = "A2" | "B1" | "B1+" | "B2" | "C1";

export type GrammarCatalogTopic = {
  id: string;
  level: GrammarLevel;
  title: LocalizedText;
  summary: LocalizedText;
  careerFocused: boolean;
  contexts: Array<"interview" | "it" | "general">;
  status: "available" | "upcoming";
};

export type GrammarGapFillExercise = {
  id: string;
  type: "gap_fill";
  prompt: LocalizedText;
  sentenceBefore: string;
  sentenceAfter: string;
  answers: string[];
  hint: LocalizedText;
  explanation: LocalizedText;
};

export type GrammarSentenceCombiningExercise = {
  id: string;
  topicId: string;
  type: "sentence_combining";
  prompt: LocalizedText;
  sourceSentences: string[];
  answers: string[];
  hint: LocalizedText;
  explanation: LocalizedText;
};

export type GrammarProofreaderExercise = {
  id: string;
  topicId: string;
  type: "proofreader";
  prompt: LocalizedText;
  segments: string[];
  errorSegmentIndex: number;
  answers: string[];
  hint: LocalizedText;
  explanation: LocalizedText;
};

export type GrammarExercise =
  | GrammarGapFillExercise
  | GrammarSentenceCombiningExercise
  | GrammarProofreaderExercise;

export type GrammarTopic = {
  id: string;
  level: GrammarLevel;
  title: LocalizedText;
  summary: LocalizedText;
  formula: string;
  markers: string[];
  examples: Array<{ correct: string; translation: string }>;
  commonMistake: { incorrect: string; correct: string };
  exercises: GrammarGapFillExercise[];
};

export const grammarTopics: GrammarTopic[] = [
  {
    id: "a2_present_simple_roles",
    level: "A2",
    title: {
      en: "Present Simple for roles and routines",
      uk: "Present Simple для ролей і робочих рутин",
    },
    summary: {
      en: "Describe responsibilities, tools, and recurring tasks in a clear professional way.",
      uk: "Чітко описуйте обов’язки, інструменти та регулярні робочі задачі.",
    },
    formula: "I / we / you / they + V1 · he / she / it + V-s",
    markers: ["usually", "often", "every day", "always", "sometimes", "never"],
    examples: [
      {
        correct: "I review test results every morning.",
        translation: "Я переглядаю результати тестів щоранку.",
      },
      {
        correct: "Our QA engineer checks production logs.",
        translation: "Наш QA-інженер перевіряє production-логи.",
      },
    ],
    commonMistake: {
      incorrect: "She check the acceptance criteria.",
      correct: "She checks the acceptance criteria.",
    },
    exercises: [
      {
        id: "a2_ps_01",
        type: "gap_fill",
        prompt: {
          en: "Complete the sentence with the correct form of “review”.",
          uk: "Доповніть речення правильною формою дієслова “review”.",
        },
        sentenceBefore: "I",
        sentenceAfter: "test results every morning.",
        answers: ["review"],
        hint: {
          en: "With I in the Present Simple, use the base form of the verb.",
          uk: "З I у Present Simple використовуйте базову форму дієслова.",
        },
        explanation: {
          en: "Review describes a recurring work routine, so use the Present Simple base form.",
          uk: "Review описує регулярну робочу дію, тому потрібна базова форма Present Simple.",
        },
      },
      {
        id: "a2_ps_02",
        type: "gap_fill",
        prompt: {
          en: "Complete the sentence with the correct form of “check”.",
          uk: "Доповніть речення правильною формою дієслова “check”.",
        },
        sentenceBefore: "Our QA engineer",
        sentenceAfter: "production logs after every deployment.",
        answers: ["checks"],
        hint: {
          en: "The subject is one person. Add -s to the verb.",
          uk: "Підмет означає одну людину. Додайте до дієслова -s.",
        },
        explanation: {
          en: "Use checks with the third-person singular subject our QA engineer.",
          uk: "З підметом у третій особі однини our QA engineer використовуйте checks.",
        },
      },
      {
        id: "a2_ps_03",
        type: "gap_fill",
        prompt: {
          en: "Complete the sentence with the negative form of “deploy”.",
          uk: "Доповніть речення заперечною формою дієслова “deploy”.",
        },
        sentenceBefore: "We",
        sentenceAfter: "untested changes on Friday.",
        answers: ["do not deploy", "don't deploy"],
        hint: {
          en: "Build the negative with do not + base verb.",
          uk: "Побудуйте заперечення через do not + базова форма дієслова.",
        },
        explanation: {
          en: "With we, the Present Simple negative is do not deploy.",
          uk: "З we заперечення в Present Simple має форму do not deploy.",
        },
      },
    ],
  },
  {
    id: "b1_present_perfect_experience",
    level: "B1",
    title: {
      en: "Present Perfect for professional experience",
      uk: "Present Perfect для професійного досвіду",
    },
    summary: {
      en: "Describe experience or results that remain relevant now without naming a finished time.",
      uk: "Описуйте досвід або результати, які актуальні зараз, не називаючи завершений час у минулому.",
    },
    formula: "have / has + past participle (V3)",
    markers: ["already", "yet", "ever", "never", "since", "for", "recently"],
    examples: [
      {
        correct: "I have tested three payment integrations.",
        translation: "Я протестував три платіжні інтеграції.",
      },
      {
        correct: "Our team has already fixed the release blocker.",
        translation: "Наша команда вже виправила блокер релізу.",
      },
    ],
    commonMistake: {
      incorrect: "I have tested it yesterday.",
      correct: "I tested it yesterday.",
    },
    exercises: [
      {
        id: "b1_pp_01",
        type: "gap_fill",
        prompt: {
          en: "Complete the sentence with the correct form of the verb “automate”.",
          uk: "Доповніть речення правильною формою дієслова “automate”.",
        },
        sentenceBefore: "I",
        sentenceAfter: "more than 120 regression test cases.",
        answers: ["have automated", "I've automated"],
        hint: {
          en: "The result is relevant now and no finished time is mentioned. Use have + V3.",
          uk: "Результат актуальний зараз, а завершений час не вказано. Використайте have + V3.",
        },
        explanation: {
          en: "Use Present Perfect for accumulated professional experience when the exact finished time is not important.",
          uk: "Present Perfect описує накопичений професійний досвід, коли точний завершений час неважливий.",
        },
      },
      {
        id: "b1_pp_02",
        type: "gap_fill",
        prompt: {
          en: "Complete the sentence with the correct form of the verb “find”.",
          uk: "Доповніть речення правильною формою дієслова “find”.",
        },
        sentenceBefore: "Our QA team has already",
        sentenceAfter: "the root cause of the issue.",
        answers: ["found"],
        hint: {
          en: "Has is already present. Add only the irregular past participle (V3) of find.",
          uk: "Has уже є в реченні. Додайте лише неправильну третю форму (V3) дієслова find.",
        },
        explanation: {
          en: "The past participle of find is found. Already commonly appears between has and V3.",
          uk: "Третя форма дієслова find — found. Маркер already зазвичай стоїть між has і V3.",
        },
      },
      {
        id: "b1_pp_03",
        type: "gap_fill",
        prompt: {
          en: "Complete the sentence with the negative Present Perfect form of “receive”.",
          uk: "Доповніть речення заперечною формою Present Perfect дієслова “receive”.",
        },
        sentenceBefore: "We",
        sentenceAfter: "the production logs yet.",
        answers: ["have not received", "haven't received"],
        hint: {
          en: "Yet signals an unfinished situation. Build the negative as have not + V3.",
          uk: "Yet вказує на незавершену ситуацію. Побудуйте заперечення: have not + V3.",
        },
        explanation: {
          en: "Use have not received because the logs are still expected now.",
          uk: "Використовуйте have not received, бо логи все ще очікуються зараз.",
        },
      },
    ],
  },
  ...a2ExtraTopics,
  ...b1ExtraTopics,
  ...advancedTopics,
];

export const grammarCatalogTopics: GrammarCatalogTopic[] = [
  {
    id: "a2_present_simple_roles",
    level: "A2",
    title: { en: "Present Simple for roles and routines", uk: "Present Simple для ролей і робочих рутин" },
    summary: { en: "Describe responsibilities, tools, and recurring tasks.", uk: "Описуйте обов’язки, інструменти та регулярні задачі." },
    careerFocused: true,
    contexts: ["interview", "it"],
    status: "available",
  },
  {
    id: "a2_past_simple_projects",
    level: "A2",
    title: { en: "Past Simple for completed projects", uk: "Past Simple для завершених проєктів" },
    summary: { en: "Explain what you did and what happened next.", uk: "Пояснюйте, що ви зробили та що відбулося далі." },
    careerFocused: true,
    contexts: ["interview"],
    status: "available",
  },
  {
    id: "a2_everyday_prepositions",
    level: "A2",
    title: { en: "Everyday time and place prepositions", uk: "Прийменники часу й місця на щодень" },
    summary: { en: "Choose in, on, and at in common situations.", uk: "Правильно обирайте in, on та at у типових ситуаціях." },
    careerFocused: false,
    contexts: ["general"],
    status: "available",
  },
  {
    id: "b1_present_perfect_experience",
    level: "B1",
    title: { en: "Present Perfect for professional experience", uk: "Present Perfect для професійного досвіду" },
    summary: { en: "Connect completed achievements with your current experience.", uk: "Пов’язуйте завершені досягнення з актуальним професійним досвідом." },
    careerFocused: true,
    contexts: ["interview", "it"],
    status: "available",
  },
  {
    id: "b1_modal_requirements",
    level: "B1",
    title: { en: "Modal verbs for requirements", uk: "Модальні дієслова для вимог" },
    summary: { en: "Express obligations, recommendations, and permissions clearly.", uk: "Чітко передавайте обов’язки, рекомендації та дозволи." },
    careerFocused: true,
    contexts: ["it"],
    status: "available",
  },
  {
    id: "b1_plus_conditionals_risks",
    level: "B1+",
    title: { en: "Conditionals for risks and decisions", uk: "Умовні речення для ризиків і рішень" },
    summary: { en: "Discuss likely outcomes and alternative actions.", uk: "Обговорюйте ймовірні наслідки й альтернативні дії." },
    careerFocused: true,
    contexts: ["interview", "it"],
    status: "available",
  },
  {
    id: "b2_passive_reporting",
    level: "B2",
    title: { en: "Passive voice for reports and incidents", uk: "Пасивний стан для звітів та інцидентів" },
    summary: { en: "Keep reports objective and focus on actions and results.", uk: "Пишіть об’єктивні звіти з фокусом на діях і результатах." },
    careerFocused: true,
    contexts: ["it"],
    status: "available",
  },
  {
    id: "b2_complex_ideas",
    level: "B2",
    title: { en: "Linking complex ideas", uk: "Поєднання складних думок" },
    summary: { en: "Build clear arguments with contrast, cause, and concession.", uk: "Будуйте чіткі аргументи через контраст, причину та поступку." },
    careerFocused: false,
    contexts: ["general"],
    status: "available",
  },
  {
    id: "c1_hedging_diplomacy",
    level: "C1",
    title: { en: "Hedging and diplomatic disagreement", uk: "Пом’якшення та дипломатична незгода" },
    summary: { en: "Challenge ideas precisely without sounding confrontational.", uk: "Точно заперечуйте ідеї без конфронтаційного тону." },
    careerFocused: true,
    contexts: ["interview", "it"],
    status: "available",
  },
  {
    id: "c1_inversion_emphasis",
    level: "C1",
    title: { en: "Inversion for emphasis", uk: "Інверсія для підсилення" },
    summary: { en: "Use advanced emphasis in formal speech and writing.", uk: "Використовуйте просунуте підсилення у формальному мовленні й письмі." },
    careerFocused: false,
    contexts: ["general"],
    status: "available",
  },
];

export const sentenceCombiningExercises: GrammarSentenceCombiningExercise[] = [
  {
    id: "a2_ps_combine_01",
    topicId: "a2_present_simple_roles",
    type: "sentence_combining",
    prompt: {
      en: "Combine the ideas using “and”.",
      uk: "Об’єднайте думки за допомогою “and”.",
    },
    sourceSentences: ["I review requirements.", "I prepare test cases."],
    answers: ["I review requirements and prepare test cases."],
    hint: {
      en: "Keep one subject and join the two base verbs with and.",
      uk: "Залиште один підмет і поєднайте два дієслова через and.",
    },
    explanation: {
      en: "One subject can perform two recurring actions joined by and.",
      uk: "Один підмет може виконувати дві регулярні дії, поєднані через and.",
    },
  },
  {
    id: "a2_ps_combine_02",
    topicId: "a2_present_simple_roles",
    type: "sentence_combining",
    prompt: {
      en: "Combine the ideas using “before”.",
      uk: "Об’єднайте думки за допомогою “before”.",
    },
    sourceSentences: ["Our team reviews requirements.", "We estimate the tasks."],
    answers: ["Our team reviews requirements before we estimate the tasks."],
    hint: {
      en: "Place the first routine before the second one.",
      uk: "Поставте першу регулярну дію перед другою.",
    },
    explanation: {
      en: "Present Simple describes both repeated steps in the team workflow.",
      uk: "Present Simple описує обидва повторювані кроки командного процесу.",
    },
  },
  {
    id: "a2_ps_combine_03",
    topicId: "a2_present_simple_roles",
    type: "sentence_combining",
    prompt: {
      en: "Combine the ideas and keep the correct third-person verb forms.",
      uk: "Об’єднайте думки, зберігаючи правильні форми третьої особи.",
    },
    sourceSentences: ["She checks the logs.", "She reports anomalies."],
    answers: ["She checks the logs and reports anomalies."],
    hint: {
      en: "Use one subject; both verbs still need -s.",
      uk: "Використайте один підмет; обидва дієслова зберігають закінчення -s.",
    },
    explanation: {
      en: "Both checks and reports agree with the third-person singular subject she.",
      uk: "І checks, і reports узгоджуються з підметом she у третій особі однини.",
    },
  },
  {
    id: "b1_pp_combine_01",
    topicId: "b1_present_perfect_experience",
    type: "sentence_combining",
    prompt: {
      en: "Combine the ideas into one sentence using Present Perfect.",
      uk: "Об’єднайте думки в одне речення, використовуючи Present Perfect.",
    },
    sourceSentences: [
      "I tested three payment integrations.",
      "This experience is relevant to my work now.",
    ],
    answers: ["I have tested three payment integrations."],
    hint: {
      en: "Remove the explanation about relevance and express the accumulated experience with I have + V3.",
      uk: "Приберіть пояснення про актуальність і передайте накопичений досвід через I have + V3.",
    },
    explanation: {
      en: "Present Perfect connects completed testing experience with the present professional context.",
      uk: "Present Perfect пов’язує завершений досвід тестування з актуальним професійним контекстом.",
    },
  },
  {
    id: "b1_pp_combine_02",
    topicId: "b1_present_perfect_experience",
    type: "sentence_combining",
    prompt: {
      en: "Combine the ideas using “so” and Present Perfect.",
      uk: "Об’єднайте думки за допомогою “so” та Present Perfect.",
    },
    sourceSentences: [
      "Our team fixed the release blocker.",
      "The release can proceed now.",
    ],
    answers: [
      "Our team has fixed the release blocker, so the release can proceed now.",
      "Our team has fixed the release blocker so the release can proceed now.",
    ],
    hint: {
      en: "Start with Our team has fixed, then connect the current result with so.",
      uk: "Почніть з Our team has fixed, а потім приєднайте актуальний результат через so.",
    },
    explanation: {
      en: "Has fixed presents the completed action through its current result: the release can proceed.",
      uk: "Has fixed показує завершену дію через її актуальний результат: реліз може продовжуватися.",
    },
  },
  {
    id: "b1_pp_combine_03",
    topicId: "b1_present_perfect_experience",
    type: "sentence_combining",
    prompt: {
      en: "Combine the ideas using “yet”, “so”, and the negative Present Perfect.",
      uk: "Об’єднайте думки, використовуючи “yet”, “so” та заперечний Present Perfect.",
    },
    sourceSentences: [
      "We did not receive the production logs.",
      "We are still waiting.",
    ],
    answers: [
      "We have not received the production logs yet, so we are still waiting.",
      "We haven't received the production logs yet, so we are still waiting.",
      "We have not received the production logs yet so we are still waiting.",
      "We haven't received the production logs yet so we are still waiting.",
    ],
    hint: {
      en: "Use We have not received ... yet, then add the current consequence with so.",
      uk: "Використайте We have not received ... yet, а потім додайте актуальний наслідок через so.",
    },
    explanation: {
      en: "Have not received ... yet describes an expected action that remains unfinished now.",
      uk: "Have not received ... yet описує очікувану дію, яка досі не завершена.",
    },
  },
  ...a2ExtraSentenceCombiningExercises,
  ...b1ExtraSentenceCombiningExercises,
  ...advancedSentenceCombiningExercises,
];

export const proofreaderExercises: GrammarProofreaderExercise[] = [
  {
    id: "a2_ps_proof_01",
    topicId: "a2_present_simple_roles",
    type: "proofreader",
    prompt: {
      en: "Select the incorrect fragment, then rewrite only that fragment.",
      uk: "Виберіть помилковий фрагмент, а потім перепишіть лише його.",
    },
    segments: ["Every morning, ", "I reviews", " the overnight test results before stand-up."],
    errorSegmentIndex: 1,
    answers: ["I review", "review"],
    hint: {
      en: "Do not add -s after I.",
      uk: "Після I не додавайте до дієслова -s.",
    },
    explanation: {
      en: "Use the base form review with I.",
      uk: "З I використовуйте базову форму review.",
    },
  },
  {
    id: "a2_ps_proof_02",
    topicId: "a2_present_simple_roles",
    type: "proofreader",
    prompt: {
      en: "Select the incorrect fragment, then rewrite only that fragment.",
      uk: "Виберіть помилковий фрагмент, а потім перепишіть лише його.",
    },
    segments: ["Our team ", "don't deploy", " untested changes to production."],
    errorSegmentIndex: 1,
    answers: ["doesn't deploy", "does not deploy"],
    hint: {
      en: "Team is singular here, so use does not.",
      uk: "Team тут в однині, тому використовуйте does not.",
    },
    explanation: {
      en: "A singular team takes does not; the main verb stays in the base form.",
      uk: "Підмет team в однині вимагає does not, а основне дієслово лишається в базовій формі.",
    },
  },
  {
    id: "a2_ps_proof_03",
    topicId: "a2_present_simple_roles",
    type: "proofreader",
    prompt: {
      en: "Select the incorrect fragment, then rewrite only that fragment.",
      uk: "Виберіть помилковий фрагмент, а потім перепишіть лише його.",
    },
    segments: ["The developer ", "review", " my bug reports before fixing the issue."],
    errorSegmentIndex: 1,
    answers: ["reviews"],
    hint: {
      en: "The developer is third-person singular. Add -s.",
      uk: "The developer — третя особа однини. Додайте -s.",
    },
    explanation: {
      en: "Use reviews with the singular subject the developer.",
      uk: "З підметом the developer в однині використовуйте reviews.",
    },
  },
  {
    id: "b1_pp_proof_01",
    topicId: "b1_present_perfect_experience",
    type: "proofreader",
    prompt: {
      en: "Select the incorrect fragment, then rewrite only that fragment.",
      uk: "Виберіть помилковий фрагмент, а потім перепишіть лише його.",
    },
    segments: [
      "During the last sprint, ",
      "I have found",
      " a critical regression yesterday. I documented the steps and notified the developer.",
    ],
    errorSegmentIndex: 1,
    answers: ["I found", "found"],
    hint: {
      en: "Yesterday is a finished past time, so Present Perfect is not possible here.",
      uk: "Yesterday — завершений час у минулому, тому Present Perfect тут не підходить.",
    },
    explanation: {
      en: "Use Past Simple with a finished time marker: I found a critical regression yesterday.",
      uk: "Із маркером завершеного часу використовуйте Past Simple: I found a critical regression yesterday.",
    },
  },
  {
    id: "b1_pp_proof_02",
    topicId: "b1_present_perfect_experience",
    type: "proofreader",
    prompt: {
      en: "Select the incorrect fragment, then rewrite only that fragment.",
      uk: "Виберіть помилковий фрагмент, а потім перепишіть лише його.",
    },
    segments: [
      "Our QA team ",
      "have already automated",
      " the checkout smoke tests. The new suite now runs before every deployment.",
    ],
    errorSegmentIndex: 1,
    answers: ["has already automated"],
    hint: {
      en: "Team is singular in this sentence. Choose the matching auxiliary verb.",
      uk: "Team у цьому реченні має однину. Виберіть відповідне допоміжне дієслово.",
    },
    explanation: {
      en: "Use has with the singular subject team: Our QA team has already automated.",
      uk: "З підметом team в однині використовуйте has: Our QA team has already automated.",
    },
  },
  {
    id: "b1_pp_proof_03",
    topicId: "b1_present_perfect_experience",
    type: "proofreader",
    prompt: {
      en: "Select the incorrect fragment, then rewrite only that fragment.",
      uk: "Виберіть помилковий фрагмент, а потім перепишіть лише його.",
    },
    segments: [
      "We ",
      "did not receive",
      " the production logs yet, so the incident investigation is still blocked.",
    ],
    errorSegmentIndex: 1,
    answers: ["have not received", "haven't received"],
    hint: {
      en: "Yet and still show that the situation remains unfinished now.",
      uk: "Yet і still показують, що ситуація досі не завершена.",
    },
    explanation: {
      en: "Use the negative Present Perfect for an expected action that has not happened yet.",
      uk: "Для очікуваної дії, яка досі не відбулася, використовуйте заперечний Present Perfect.",
    },
  },
  ...a2ExtraProofreaderExercises,
  ...b1ExtraProofreaderExercises,
  ...advancedProofreaderExercises,
];

export const allGrammarExercises: GrammarExercise[] = [
  ...grammarTopics.flatMap((topic) => topic.exercises),
  ...sentenceCombiningExercises,
  ...proofreaderExercises,
];

export function findGrammarExercise(exerciseId: string) {
  return allGrammarExercises.find((exercise) => exercise.id === exerciseId);
}

export function getGrammarExercisesForTopic(topicId: string) {
  const topic = grammarTopics.find((item) => item.id === topicId);
  if (!topic) return [];
  return [
    ...topic.exercises,
    ...sentenceCombiningExercises.filter((exercise) => exercise.topicId === topicId),
    ...proofreaderExercises.filter((exercise) => exercise.topicId === topicId),
  ];
}

export function evaluateGrammarAnswer(
  exercise: GrammarExercise,
  answer: string,
  selectedSegment?: number | null
) {
  const answerMatches = exercise.answers
    .map(normalizeGrammarAnswer)
    .includes(normalizeGrammarAnswer(answer));
  const fragmentMatches =
    exercise.type !== "proofreader" ||
    selectedSegment === exercise.errorSegmentIndex;

  return answerMatches && fragmentMatches;
}

export function normalizeGrammarAnswer(value: string) {
  return value.trim().toLocaleLowerCase("en").replace(/[’]/g, "'").replace(/\s+/g, " ").replace(/[.!?]+$/, "");
}
