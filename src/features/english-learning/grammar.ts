import type { AppLanguage } from "@/components/providers/language-provider";

import {
  a2ExtraProofreaderExercises,
  a2ExtraSentenceCombiningExercises,
  a2ExtraTopics,
} from "@/features/english-learning/topics/a2-extra";
import {
  a2ApplicationCombiningExercises,
  a2ApplicationProofreaderExercises,
  a2ApplicationTopics,
} from "@/features/english-learning/topics/a2-application";
import {
  a2FormCombiningExercises,
  a2FormProofreaderExercises,
  a2FormTopics,
} from "@/features/english-learning/topics/a2-forms";
import {
  a2TenseCombiningExercises,
  a2TenseProofreaderExercises,
  a2TenseTopics,
} from "@/features/english-learning/topics/a2-tenses";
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
import {
  b1TensesNarrativeProofreaderExercises,
  b1TensesNarrativeSentenceCombiningExercises,
  b1TensesNarrativeTopics,
} from "@/features/english-learning/topics/b1-tenses-narrative";
import {
  b1StructureProofreaderExercises,
  b1StructureSentenceCombiningExercises,
  b1StructureTopics,
} from "@/features/english-learning/topics/b1-structure";
import {
  b1PlusStructureProofreaderExercises,
  b1PlusStructureSentenceCombiningExercises,
  b1PlusStructureTopics,
} from "@/features/english-learning/topics/b1plus-structure";
import {
  b1PlusConditionalsModalsProofreaderExercises,
  b1PlusConditionalsModalsSentenceCombiningExercises,
  b1PlusConditionalsModalsTopics,
} from "@/features/english-learning/topics/b1plus-conditionals-modals";
import {
  b2FormalReportingProofreaderExercises,
  b2FormalReportingSentenceCombiningExercises,
  b2FormalReportingTopics,
} from "@/features/english-learning/topics/b2-formal-reporting";
import {
  b2ArgumentationProofreaderExercises,
  b2ArgumentationSentenceCombiningExercises,
  b2ArgumentationTopics,
} from "@/features/english-learning/topics/b2-argumentation";
import {
  c1FormalPrecisionProofreaderExercises,
  c1FormalPrecisionSentenceCombiningExercises,
  c1FormalPrecisionTopics,
} from "@/features/english-learning/topics/c1-formal-precision";
import {
  c1DiscourseProofreaderExercises,
  c1DiscourseSentenceCombiningExercises,
  c1DiscourseTopics,
} from "@/features/english-learning/topics/c1-discourse";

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

function gapFill(
  id: string,
  verb: string,
  sentenceBefore: string,
  sentenceAfter: string,
  answers: string[],
  hint: LocalizedText,
  explanation: LocalizedText
): GrammarGapFillExercise {
  return {
    id,
    type: "gap_fill",
    prompt: {
      en: `Complete the sentence with the correct form of “${verb}”.`,
      uk: `Доповніть речення правильною формою дієслова “${verb}”.`,
    },
    sentenceBefore,
    sentenceAfter,
    answers,
    hint,
    explanation,
  };
}

function combining(
  id: string,
  topicId: string,
  sourceSentences: string[],
  answers: string[],
  hint: LocalizedText,
  explanation: LocalizedText
): GrammarSentenceCombiningExercise {
  return {
    id,
    topicId,
    type: "sentence_combining",
    prompt: {
      en: "Combine the ideas into one clear professional sentence.",
      uk: "Об’єднайте думки в одне чітке професійне речення.",
    },
    sourceSentences,
    answers,
    hint,
    explanation,
  };
}

function proofreader(
  id: string,
  topicId: string,
  segments: string[],
  errorSegmentIndex: number,
  answers: string[],
  hint: LocalizedText,
  explanation: LocalizedText
): GrammarProofreaderExercise {
  return {
    id,
    topicId,
    type: "proofreader",
    prompt: {
      en: "Select the incorrect fragment, then rewrite only that fragment.",
      uk: "Виберіть помилковий фрагмент, а потім перепишіть лише його.",
    },
    segments,
    errorSegmentIndex,
    answers,
    hint,
    explanation,
  };
}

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
      gapFill("a2_ps_04", "write", "She", "clear bug reports after each test run.", ["writes"], { en: "She needs the third-person singular ending -s.", uk: "Після she потрібне закінчення третьої особи -s." }, { en: "A regular responsibility takes the Present Simple form writes.", uk: "Регулярний обов’язок передається формою Present Simple writes." }),
      gapFill("a2_ps_05", "use", "Our automation engineers", "Playwright for end-to-end checks.", ["use"], { en: "The plural subject takes the base verb.", uk: "З підметом у множині потрібна базова форма дієслова." }, { en: "Engineers is plural, so use has no -s ending.", uk: "Engineers — множина, тому use вживається без -s." }),
      gapFill("a2_ps_06", "monitor", "The support team", "the error dashboard around the clock.", ["monitors"], { en: "Treat team as a singular unit in this sentence.", uk: "У цьому реченні team позначає одну команду." }, { en: "The singular collective noun team takes monitors.", uk: "Зі збірним іменником team в однині використовуйте monitors." }),
      gapFill("a2_ps_07", "attend", "I often", "the daily stand-up remotely.", ["attend"], { en: "The frequency adverb does not change the base form after I.", uk: "Прислівник частоти не змінює базову форму після I." }, { en: "Often marks a routine, so Present Simple attend is correct.", uk: "Often позначає регулярність, тому правильно attend у Present Simple." }),
      gapFill("a2_ps_08", "need", "This regression suite", "about twenty minutes to finish.", ["needs"], { en: "Suite is a singular subject.", uk: "Suite — підмет в однині." }, { en: "A singular thing takes needs in the Present Simple.", uk: "З підметом в однині у Present Simple використовуйте needs." }),
      gapFill("a2_ps_09", "not run", "The smoke tests", "on local environments.", ["do not run", "don't run"], { en: "Use do not with the plural subject tests.", uk: "З підметом tests у множині використовуйте do not." }, { en: "The negative for a plural subject is do not + base verb.", uk: "Заперечення для множини: do not + базова форма." }),
      gapFill("a2_ps_10", "verify", "Does the QA lead", "every release candidate?", ["verify"], { en: "After does, keep the main verb in the base form.", uk: "Після does основне дієслово залишається в базовій формі." }, { en: "The auxiliary does already carries the third-person ending.", uk: "Допоміжне does уже містить показник третьої особи." }),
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
      gapFill("b1_pp_04", "work", "I", "with distributed teams for four years.", ["have worked", "I've worked"], { en: "For four years describes experience continuing to the present.", uk: "For four years описує досвід, актуальний до теперішнього часу." }, { en: "Use have worked for accumulated experience over an unfinished period.", uk: "Для накопиченого досвіду в незавершеному періоді використовуйте have worked." }),
      gapFill("b1_pp_05", "complete", "She has just", "the accessibility audit.", ["completed"], { en: "Has and just are already present; add V3.", uk: "Has і just уже є; додайте третю форму дієслова." }, { en: "Completed is the past participle used after has just.", uk: "Completed — третя форма після has just." }),
      gapFill("b1_pp_06", "not reproduce", "The developers", "the intermittent failure yet.", ["have not reproduced", "haven't reproduced"], { en: "Yet points to an expected result that is still missing.", uk: "Yet вказує на очікуваний результат, якого досі немає." }, { en: "Use have not reproduced for an unresolved present situation.", uk: "Для невирішеної актуальної ситуації використовуйте have not reproduced." }),
      gapFill("b1_pp_07", "improve", "Our release process", "significantly since January.", ["has improved"], { en: "Since introduces the starting point of a change relevant now.", uk: "Since вводить початок зміни, актуальної зараз." }, { en: "Process is singular, so use has improved.", uk: "Process — однина, тому використовуйте has improved." }),
      gapFill("b1_pp_08", "ever lead", "Have you", "an incident response meeting?", ["ever led"], { en: "After have you, use ever + the past participle of lead.", uk: "Після have you використовуйте ever + третю форму lead." }, { en: "Led is the irregular past participle of lead.", uk: "Led — неправильна третя форма дієслова lead." }),
      gapFill("b1_pp_09", "deploy", "We", "three hotfixes this week.", ["have deployed", "we've deployed"], { en: "This week is still in progress.", uk: "Цей тиждень ще триває." }, { en: "Present Perfect counts results within an unfinished time period.", uk: "Present Perfect рахує результати в незавершеному періоді." }),
      gapFill("b1_pp_10", "be", "The API", "stable since the rollback.", ["has been"], { en: "Use has + the past participle of be.", uk: "Використайте has + третю форму дієслова be." }, { en: "Has been connects the earlier rollback with the current stable state.", uk: "Has been пов’язує попередній rollback із поточним стабільним станом." }),
    ],
  },
  ...a2ExtraTopics,
  ...a2TenseTopics,
  ...a2FormTopics,
  ...a2ApplicationTopics,
  ...b1ExtraTopics,
  ...b1TensesNarrativeTopics,
  ...b1StructureTopics,
  ...b1PlusStructureTopics,
  ...b1PlusConditionalsModalsTopics,
  ...b2FormalReportingTopics,
  ...b2ArgumentationTopics,
  ...c1FormalPrecisionTopics,
  ...c1DiscourseTopics,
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
    id: "a2_present_simple_vs_continuous",
    level: "A2",
    title: { en: "Present Simple vs Present Continuous", uk: "Present Simple чи Present Continuous" },
    summary: { en: "Separate regular responsibilities from actions happening now.", uk: "Відрізняйте регулярні обов’язки від дій, що відбуваються зараз." },
    careerFocused: true,
    contexts: ["interview", "it"],
    status: "available",
  },
  {
    id: "a2_past_continuous_vs_simple",
    level: "A2",
    title: { en: "Past Continuous vs Past Simple", uk: "Past Continuous чи Past Simple" },
    summary: { en: "Describe an ongoing action interrupted by a completed event.", uk: "Описуйте тривалу дію, перервану завершеною подією." },
    careerFocused: true,
    contexts: ["interview", "it"],
    status: "available",
  },
  {
    id: "a2_future_forms",
    level: "A2",
    title: { en: "Future plans and predictions", uk: "Майбутні плани та прогнози" },
    summary: { en: "Choose will, going to, or Present Continuous for future meaning.", uk: "Обирайте will, going to або Present Continuous для майбутнього." },
    careerFocused: true,
    contexts: ["interview", "it"],
    status: "available",
  },
  {
    id: "a2_question_forms",
    level: "A2",
    title: { en: "Question forms and word order", uk: "Питальні форми та порядок слів" },
    summary: { en: "Ask clear questions in interviews, meetings, and debugging.", uk: "Ставте чіткі запитання на співбесідах, зустрічах і під час debugging." },
    careerFocused: true,
    contexts: ["interview", "it"],
    status: "available",
  },
  {
    id: "a2_articles_quantifiers",
    level: "A2",
    title: { en: "Articles and quantifiers", uk: "Артиклі та кількісні слова" },
    summary: { en: "Use a, an, the, some, any, much, and many accurately.", uk: "Точно використовуйте a, an, the, some, any, much і many." },
    careerFocused: false,
    contexts: ["general", "it"],
    status: "available",
  },
  {
    id: "a2_comparatives_enough",
    level: "A2",
    title: { en: "Comparatives, superlatives, and enough", uk: "Порівняння, найвищий ступінь та enough" },
    summary: { en: "Compare tools, results, priorities, and capacity.", uk: "Порівнюйте інструменти, результати, пріоритети та ресурси." },
    careerFocused: true,
    contexts: ["interview", "it"],
    status: "available",
  },
  {
    id: "a2_basic_modals",
    level: "A2",
    title: { en: "Basic modal verbs at work", uk: "Базові модальні дієслова на роботі" },
    summary: { en: "Express ability, obligation, advice, and possibility.", uk: "Передавайте можливість, обов’язок, пораду та ймовірність." },
    careerFocused: true,
    contexts: ["interview", "it"],
    status: "available",
  },
  {
    id: "a2_first_conditional_purpose",
    level: "A2",
    title: { en: "First conditional and purpose", uk: "Перший умовний та вираження мети" },
    summary: { en: "Connect achievable conditions, results, and reasons for actions.", uk: "Поєднуйте реальні умови, наслідки та мету дій." },
    careerFocused: true,
    contexts: ["interview", "it"],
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
    id: "b1_present_perfect_continuous",
    level: "B1",
    title: { en: "Present Perfect Continuous", uk: "Present Perfect Continuous для процесів і досвіду" },
    summary: { en: "Describe ongoing work and its visible current result.", uk: "Описуйте тривалу роботу та її видимий поточний результат." },
    careerFocused: true,
    contexts: ["interview", "it"],
    status: "available",
  },
  {
    id: "b1_past_habits",
    level: "B1",
    title: { en: "Past habits and changed routines", uk: "Минулі звички та змінені рутини" },
    summary: { en: "Compare earlier routines and states with the present.", uk: "Порівнюйте попередні рутини й стани з теперішнім." },
    careerFocused: true,
    contexts: ["interview", "it"],
    status: "available",
  },
  {
    id: "b1_narrative_tenses",
    level: "B1",
    title: { en: "Narrative tenses for incidents", uk: "Часи розповіді для інцидентів" },
    summary: { en: "Sequence events, background actions, and earlier causes precisely.", uk: "Точно передавайте послідовність подій, фонових дій і попередніх причин." },
    careerFocused: true,
    contexts: ["interview", "it"],
    status: "available",
  },
  {
    id: "b1_reported_speech",
    level: "B1",
    title: { en: "Reported speech in updates", uk: "Непряма мова в оновленнях" },
    summary: { en: "Report decisions, requests, and status updates accurately.", uk: "Точно передавайте рішення, прохання та статусні оновлення." },
    careerFocused: true,
    contexts: ["interview", "it"],
    status: "available",
  },
  {
    id: "b1_gerunds_infinitives",
    level: "B1",
    title: { en: "Gerunds and infinitives", uk: "Герундій та інфінітив" },
    summary: { en: "Choose correct verb patterns after common professional verbs and adjectives.", uk: "Обирайте правильні дієслівні конструкції після поширених професійних дієслів і прикметників." },
    careerFocused: true,
    contexts: ["interview", "it"],
    status: "available",
  },
  {
    id: "b1_relative_clauses",
    level: "B1",
    title: { en: "Defining relative clauses", uk: "Означальні підрядні речення" },
    summary: { en: "Add precise information about people, tools, and work items.", uk: "Додавайте точну інформацію про людей, інструменти та робочі об’єкти." },
    careerFocused: true,
    contexts: ["interview", "it"],
    status: "available",
  },
  {
    id: "b1_future_continuous_perfect",
    level: "B1",
    title: { en: "Future Continuous and Future Perfect", uk: "Future Continuous та Future Perfect" },
    summary: { en: "Describe work in progress at a future time and results finished before a deadline.", uk: "Описуйте процес у майбутньому та результати, завершені до дедлайну." },
    careerFocused: true,
    contexts: ["interview", "it"],
    status: "available",
  },
  {
    id: "b1_linking_reason_result",
    level: "B1",
    title: { en: "Linking reason, result, and contrast", uk: "Зв’язок причини, наслідку та контрасту" },
    summary: { en: "Build clear professional explanations with accurate connectors.", uk: "Будуйте чіткі професійні пояснення з точними сполучниками." },
    careerFocused: true,
    contexts: ["interview", "it", "general"],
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
    id: "b1_plus_mixed_conditionals",
    level: "B1+",
    title: { en: "Mixed conditionals", uk: "Змішані умовні речення" },
    summary: { en: "Connect past causes with present results in professional reflection.", uk: "Поєднуйте минулі причини з теперішніми наслідками в професійній рефлексії." },
    careerFocused: true,
    contexts: ["interview", "it"],
    status: "available",
  },
  {
    id: "b1_plus_wishes_regrets",
    level: "B1+",
    title: { en: "Wishes, regrets, and preferences", uk: "Побажання, жаль і переваги" },
    summary: { en: "Express unreal situations, past regrets, and preferences tactfully.", uk: "Тактовно висловлюйте нереальні ситуації, жаль про минуле та переваги." },
    careerFocused: true,
    contexts: ["interview", "it"],
    status: "available",
  },
  {
    id: "b1_plus_modal_deduction",
    level: "B1+",
    title: { en: "Modal deduction and certainty", uk: "Модальні дієслова для висновків і впевненості" },
    summary: { en: "Make careful conclusions about present and past technical situations.", uk: "Робіть обережні висновки про теперішні та минулі технічні ситуації." },
    careerFocused: true,
    contexts: ["interview", "it"],
    status: "available",
  },
  {
    id: "b1_plus_passive_causative",
    level: "B1+",
    title: { en: "Passive and causative structures", uk: "Пасивні та каузативні конструкції" },
    summary: { en: "Describe work arranged through other people or systems.", uk: "Описуйте роботу, організовану через інших людей або системи." },
    careerFocused: true,
    contexts: ["interview", "it"],
    status: "available",
  },
  {
    id: "b1_plus_participle_clauses",
    level: "B1+",
    title: { en: "Participle clauses", uk: "Дієприкметникові звороти" },
    summary: { en: "Make reports and explanations more concise while keeping the meaning clear.", uk: "Робіть звіти й пояснення лаконічнішими без втрати змісту." },
    careerFocused: true,
    contexts: ["interview", "it"],
    status: "available",
  },
  {
    id: "b1_plus_nondefining_relatives",
    level: "B1+",
    title: { en: "Non-defining relative clauses", uk: "Необмежувальні підрядні означальні" },
    summary: { en: "Add extra, non-essential detail precisely in professional communication.", uk: "Точно додавайте додаткові, необов’язкові деталі в професійному спілкуванні." },
    careerFocused: true,
    contexts: ["interview", "it"],
    status: "available",
  },
  {
    id: "b1_plus_emphasis_clefts",
    level: "B1+",
    title: { en: "Emphasis with cleft sentences", uk: "Підсилення через cleft-речення" },
    summary: { en: "Focus attention on the key person, action, or reason in an explanation.", uk: "Акцентуйте людину, дію або причину в поясненні." },
    careerFocused: true,
    contexts: ["interview", "it", "general"],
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
    id: "b2_modal_perfects",
    level: "B2",
    title: { en: "Modal perfects for analysis", uk: "Модальні перфектні форми для аналізу" },
    summary: { en: "Evaluate past actions, missed obligations, and plausible causes precisely.", uk: "Точно оцінюйте минулі дії, невиконані обов’язки та ймовірні причини." },
    careerFocused: true,
    contexts: ["interview", "it"],
    status: "available",
  },
  {
    id: "b2_reporting_verbs",
    level: "B2",
    title: { en: "Reporting verbs and evidence", uk: "Дієслова звітування та докази" },
    summary: { en: "Report findings, recommendations, and commitments with appropriate verb patterns.", uk: "Передавайте висновки, рекомендації та зобов’язання через доречні дієслівні конструкції." },
    careerFocused: true,
    contexts: ["interview", "it"],
    status: "available",
  },
  {
    id: "b2_nominalisation_formal",
    level: "B2",
    title: { en: "Nominalisation in formal writing", uk: "Номіналізація у формальному письмі" },
    summary: { en: "Write concise, objective formal statements without losing clarity.", uk: "Пишіть лаконічні й об’єктивні формальні твердження без втрати ясності." },
    careerFocused: true,
    contexts: ["interview", "it"],
    status: "available",
  },
  {
    id: "b2_conditionals_hypotheses",
    level: "B2",
    title: { en: "Conditionals for hypotheses", uk: "Умовні речення для гіпотез" },
    summary: { en: "Evaluate scenarios, assumptions, and alternative technical outcomes.", uk: "Оцінюйте сценарії, припущення та альтернативні технічні наслідки." },
    careerFocused: true,
    contexts: ["interview", "it"],
    status: "available",
  },
  {
    id: "b2_concession_adverbials",
    level: "B2",
    title: { en: "Concession and adverbial clauses", uk: "Поступка та обставинні підрядні" },
    summary: { en: "Express contrast, limitation, and unexpected results in a nuanced argument.", uk: "Передавайте контраст, обмеження та неочікувані наслідки в аргументі з нюансами." },
    careerFocused: true,
    contexts: ["interview", "it", "general"],
    status: "available",
  },
  {
    id: "b2_reduced_relative_clauses",
    level: "B2",
    title: { en: "Reduced relative clauses", uk: "Скорочені означальні підрядні" },
    summary: { en: "Write concise descriptions of systems, evidence, and responsibilities.", uk: "Лаконічно описуйте системи, докази та обов’язки." },
    careerFocused: true,
    contexts: ["interview", "it"],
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
    id: "c1_formal_subjunctive",
    level: "C1",
    title: { en: "Formal subjunctive and recommendations", uk: "Формальний суб’юнктив і рекомендації" },
    summary: { en: "Make formal requirements and recommendations precise without sounding abrupt.", uk: "Точно формулюйте формальні вимоги й рекомендації без різкості." },
    careerFocused: true,
    contexts: ["interview", "it"],
    status: "available",
  },
  {
    id: "c1_advanced_reporting",
    level: "C1",
    title: { en: "Advanced reporting structures", uk: "Просунуті конструкції для звітування" },
    summary: { en: "Report beliefs, findings, and decisions with precise distance and certainty.", uk: "Передавайте погляди, висновки та рішення з точним ступенем дистанційованості й упевненості." },
    careerFocused: true,
    contexts: ["interview", "it"],
    status: "available",
  },
  {
    id: "c1_ellipsis_substitution",
    level: "C1",
    title: { en: "Ellipsis and substitution", uk: "Еліпсис і слова-замінники" },
    summary: { en: "Avoid repetition while keeping dense professional communication unambiguous.", uk: "Уникайте повторів, зберігаючи насичене професійне повідомлення однозначним." },
    careerFocused: true,
    contexts: ["interview", "it"],
    status: "available",
  },
  {
    id: "c1_discourse_precision",
    level: "C1",
    title: { en: "Discourse precision and stance", uk: "Точність дискурсу та позиція автора" },
    summary: { en: "Qualify claims, frame evidence, and guide a high-stakes argument carefully.", uk: "Обережно уточнюйте твердження, подавайте докази та ведіть аргументацію з високими ставками." },
    careerFocused: true,
    contexts: ["interview", "it", "general"],
    status: "available",
  },
  {
    id: "c1_fronting_focus",
    level: "C1",
    title: { en: "Fronting and focus", uk: "Винесення вперед і фокус" },
    summary: { en: "Bring the key action, contrast, or reason to the foreground.", uk: "Виносьте ключову дію, контраст або причину на перший план." },
    careerFocused: true,
    contexts: ["interview", "it"],
    status: "available",
  },
  {
    id: "c1_complex_prepositions",
    level: "C1",
    title: { en: "Complex prepositions and fixed patterns", uk: "Складні прийменники та сталі конструкції" },
    summary: { en: "Use precise formal relationships of cause, exception, reference, and condition.", uk: "Точно передавайте формальні зв’язки причини, винятку, посилання й умови." },
    careerFocused: true,
    contexts: ["interview", "it", "general"],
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
  combining("a2_ps_combine_04", "a2_present_simple_roles", ["I open the test dashboard.", "I check failed scenarios first."], ["I open the test dashboard and check failed scenarios first."], { en: "Keep one I and join the two routine actions with and.", uk: "Залиште один підмет I і поєднайте регулярні дії через and." }, { en: "The shared subject lets the second verb remain in the base form.", uk: "Спільний підмет дозволяє залишити друге дієслово в базовій формі." }),
  combining("a2_ps_combine_05", "a2_present_simple_roles", ["The build finishes.", "The notification appears in Slack."], ["When the build finishes, the notification appears in Slack."], { en: "Use when to show the regular sequence.", uk: "Використайте when, щоб показати регулярну послідовність." }, { en: "Both repeated events use Present Simple after when.", uk: "Обидві повторювані події вживаються в Present Simple після when." }),
  combining("a2_ps_combine_06", "a2_present_simple_roles", ["The QA lead assigns priorities.", "The developers fix critical defects first."], ["The QA lead assigns priorities, so the developers fix critical defects first.", "The QA lead assigns priorities so the developers fix critical defects first."], { en: "Use so to connect the routine decision and its result.", uk: "Використайте so для зв’язку регулярного рішення з його результатом." }, { en: "So clearly expresses the cause-and-result workflow.", uk: "So чітко передає робочий зв’язок причини та результату." }),
  combining("a2_ps_combine_07", "a2_present_simple_roles", ["She does not approve the release.", "The critical tests fail."], ["She does not approve the release when the critical tests fail."], { en: "Use when to state the condition in this regular rule.", uk: "Використайте when для умови в регулярному правилі." }, { en: "Does not approve and fail describe a standard release rule.", uk: "Does not approve і fail описують стандартне правило релізу." }),
  combining("a2_ps_combine_08", "a2_present_simple_roles", ["We discuss blockers.", "We update the sprint board."], ["We discuss blockers before we update the sprint board."], { en: "Use before to show which routine happens first.", uk: "Використайте before, щоб показати, яка дія відбувається першою." }, { en: "Present Simple describes both steps of the repeated process.", uk: "Present Simple описує обидва кроки повторюваного процесу." }),
  combining("a2_ps_combine_09", "a2_present_simple_roles", ["The analyst writes acceptance criteria.", "The analyst answers the team's questions."], ["The analyst writes acceptance criteria and answers the team's questions."], { en: "Remove the repeated subject; both verbs need -s.", uk: "Приберіть повторний підмет; обидва дієслова потребують -s." }, { en: "Writes and answers agree with the singular subject analyst.", uk: "Writes і answers узгоджуються з підметом analyst в однині." }),
  combining("a2_ps_combine_10", "a2_present_simple_roles", ["The tests do not pass.", "The pipeline blocks the deployment."], ["If the tests do not pass, the pipeline blocks the deployment."], { en: "Use if to express the standard automated rule.", uk: "Використайте if для стандартного автоматизованого правила." }, { en: "Present Simple works in both parts of a regular system rule.", uk: "Present Simple вживається в обох частинах регулярного системного правила." }),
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
  combining("b1_pp_combine_04", "b1_present_perfect_experience", ["I worked with REST APIs on several projects.", "That experience is relevant now."], ["I have worked with REST APIs on several projects."], { en: "Use have worked to present accumulated relevant experience.", uk: "Використайте have worked для накопиченого актуального досвіду." }, { en: "Present Perfect connects past project work to current competence.", uk: "Present Perfect пов’язує минулу роботу з поточною компетенцією." }),
  combining("b1_pp_combine_05", "b1_present_perfect_experience", ["The team completed the security checks.", "The release is ready now."], ["The team has completed the security checks, so the release is ready now.", "The team has completed the security checks so the release is ready now."], { en: "Use has completed and connect the current result with so.", uk: "Використайте has completed і приєднайте актуальний результат через so." }, { en: "The completed checks have a visible present result.", uk: "Завершені перевірки мають видимий результат зараз." }),
  combining("b1_pp_combine_06", "b1_present_perfect_experience", ["We started using contract tests in March.", "We still use them."], ["We have used contract tests since March."], { en: "Replace the two statements with have used + since.", uk: "Замініть два твердження конструкцією have used + since." }, { en: "Since marks the starting point of continuing experience.", uk: "Since позначає початок досвіду, який триває." }),
  combining("b1_pp_combine_07", "b1_present_perfect_experience", ["She never led a retrospective before.", "This is her first one."], ["She has never led a retrospective before."], { en: "Use has never + V3 to describe experience up to now.", uk: "Використайте has never + V3 для досвіду до теперішнього моменту." }, { en: "Has never led describes the absence of prior experience.", uk: "Has never led описує відсутність попереднього досвіду." }),
  combining("b1_pp_combine_08", "b1_present_perfect_experience", ["The monitoring service stopped sending alerts.", "We still have not fixed it."], ["The monitoring service has stopped sending alerts, and we have not fixed it yet."], { en: "Use Present Perfect for both current results and add yet to the negative.", uk: "Використайте Present Perfect для обох актуальних результатів і yet у запереченні." }, { en: "Both changes remain relevant to the incident now.", uk: "Обидві зміни залишаються актуальними для інциденту зараз." }),
  combining("b1_pp_combine_09", "b1_present_perfect_experience", ["I automated mobile tests.", "I automated API tests.", "I automated web tests."], ["I have automated mobile, API, and web tests."], { en: "Summarise the accumulated experience with have automated.", uk: "Узагальніть накопичений досвід через have automated." }, { en: "Present Perfect groups several achievements without finished dates.", uk: "Present Perfect об’єднує кілька досягнень без завершених дат." }),
  combining("b1_pp_combine_10", "b1_present_perfect_experience", ["Have you used Cypress?", "Have you used Playwright?"], ["Have you used Cypress or Playwright?"], { en: "Keep one Present Perfect question and join the tools with or.", uk: "Залиште одне питання в Present Perfect і поєднайте інструменти через or." }, { en: "One auxiliary have can introduce both alternatives.", uk: "Одне допоміжне have може вводити обидві альтернативи." }),
  ...a2ExtraSentenceCombiningExercises,
  ...a2TenseCombiningExercises,
  ...a2FormCombiningExercises,
  ...a2ApplicationCombiningExercises,
  ...b1ExtraSentenceCombiningExercises,
  ...b1TensesNarrativeSentenceCombiningExercises,
  ...b1StructureSentenceCombiningExercises,
  ...b1PlusStructureSentenceCombiningExercises,
  ...b1PlusConditionalsModalsSentenceCombiningExercises,
  ...b2FormalReportingSentenceCombiningExercises,
  ...b2ArgumentationSentenceCombiningExercises,
  ...c1FormalPrecisionSentenceCombiningExercises,
  ...c1DiscourseSentenceCombiningExercises,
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
  proofreader("a2_ps_proof_04", "a2_present_simple_roles", ["The QA lead ", "review", " every critical defect before release."], 1, ["reviews"], { en: "The singular subject needs a verb ending in -s.", uk: "Підмет в однині потребує закінчення -s." }, { en: "Use reviews with the singular subject the QA lead.", uk: "З підметом the QA lead використовуйте reviews." }),
  proofreader("a2_ps_proof_05", "a2_present_simple_roles", ["Our engineers ", "uses", " the same staging environment."], 1, ["use"], { en: "A plural subject takes the base verb.", uk: "Підмет у множині вимагає базової форми." }, { en: "Engineers is plural, so use use without -s.", uk: "Engineers — множина, тому потрібне use без -s." }),
  proofreader("a2_ps_proof_06", "a2_present_simple_roles", ["The pipeline ", "don't start", " when a required check fails."], 1, ["doesn't start", "does not start"], { en: "Pipeline is singular; use does not.", uk: "Pipeline — однина; використайте does not." }, { en: "The correct negative is does not start.", uk: "Правильне заперечення — does not start." }),
  proofreader("a2_ps_proof_07", "a2_present_simple_roles", ["Does the tester ", "checks", " the mobile build every morning?"], 1, ["check"], { en: "After does, keep the base verb.", uk: "Після does залишайте базову форму." }, { en: "Does already marks third person, so use check.", uk: "Does уже позначає третю особу, тому потрібне check." }),
  proofreader("a2_ps_proof_08", "a2_present_simple_roles", ["I usually ", "am update", " the test report after stand-up."], 1, ["update"], { en: "A routine uses Present Simple, not am + verb.", uk: "Для рутини потрібен Present Simple, а не am + дієслово." }, { en: "Use the base form update after I.", uk: "Після I використовуйте базову форму update." }),
  proofreader("a2_ps_proof_09", "a2_present_simple_roles", ["The product owner ", "answer", " clarification questions in refinement."], 1, ["answers"], { en: "Add -s for a singular role.", uk: "Додайте -s для ролі в однині." }, { en: "Product owner is singular, so answers is correct.", uk: "Product owner — однина, тому правильно answers." }),
  proofreader("a2_ps_proof_10", "a2_present_simple_roles", ["We ", "doesn't deploy", " directly from a developer branch."], 1, ["don't deploy", "do not deploy"], { en: "Use do not with we.", uk: "З we використовуйте do not." }, { en: "The plural negative is do not deploy.", uk: "Заперечення з множиною — do not deploy." }),
  proofreader("b1_pp_proof_04", "b1_present_perfect_experience", ["I ", "have wrote", " automation tests for three products."], 1, ["have written"], { en: "Use the past participle written.", uk: "Використайте третю форму written." }, { en: "Write has the irregular participle written.", uk: "Write має неправильну третю форму written." }),
  proofreader("b1_pp_proof_05", "b1_present_perfect_experience", ["The team ", "have completed", " the security review."], 1, ["has completed"], { en: "Treat team as singular here.", uk: "Тут team вживається в однині." }, { en: "Use has completed with the singular collective noun.", uk: "Із team в однині використовуйте has completed." }),
  proofreader("b1_pp_proof_06", "b1_present_perfect_experience", ["We ", "have deployed", " the hotfix last night."], 1, ["deployed"], { en: "Last night is a finished past time.", uk: "Last night — завершений час у минулому." }, { en: "Use Past Simple with a finished time marker.", uk: "Із завершеним часом використовуйте Past Simple." }),
  proofreader("b1_pp_proof_07", "b1_present_perfect_experience", ["She ", "has never lead", " an incident review before."], 1, ["has never led"], { en: "The past participle of lead is led.", uk: "Третя форма lead — led." }, { en: "Use has never led for experience up to now.", uk: "Для досвіду до тепер використовуйте has never led." }),
  proofreader("b1_pp_proof_08", "b1_present_perfect_experience", ["The API ", "has been stable since", " three weeks."], 1, ["has been stable for"], { en: "Use for with a duration.", uk: "З тривалістю використовуйте for." }, { en: "For three weeks states a duration; since needs a starting point.", uk: "For three weeks позначає тривалість; since потребує початкової точки." }),
  proofreader("b1_pp_proof_09", "b1_present_perfect_experience", ["Did you ", "ever used", " contract testing?"], 1, ["ever use", "use"], { en: "After did, use the base verb; alternatively ask Have you ever used.", uk: "Після did використовуйте базову форму; альтернативно: Have you ever used." }, { en: "The correct Past Simple question uses did + use.", uk: "Правильне питання Past Simple: did + use." }),
  proofreader("b1_pp_proof_10", "b1_present_perfect_experience", ["We haven't finished the regression run ", "already", "."], 1, ["yet"], { en: "Negative Present Perfect normally uses yet at the end.", uk: "У заперечному Present Perfect наприкінці зазвичай вживається yet." }, { en: "Use haven't finished ... yet for an unfinished expected action.", uk: "Для незавершеної очікуваної дії використовуйте haven't finished ... yet." }),
  ...a2ExtraProofreaderExercises,
  ...a2TenseProofreaderExercises,
  ...a2FormProofreaderExercises,
  ...a2ApplicationProofreaderExercises,
  ...b1ExtraProofreaderExercises,
  ...b1TensesNarrativeProofreaderExercises,
  ...b1StructureProofreaderExercises,
  ...b1PlusStructureProofreaderExercises,
  ...b1PlusConditionalsModalsProofreaderExercises,
  ...b2FormalReportingProofreaderExercises,
  ...b2ArgumentationProofreaderExercises,
  ...c1FormalPrecisionProofreaderExercises,
  ...c1DiscourseProofreaderExercises,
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

export { evaluateGrammarAnswer, normalizeGrammarAnswer } from "./grammar-evaluation";

// Keep the full exercise bank on the server. The dashboard and catalogue need
// only the bilingual index, and a lesson needs just its own three sets.
export function getGrammarCatalog() {
  return grammarCatalogTopics.filter((item) => item.status === "available")
    .map(({ id, level, title, careerFocused }) => ({
      id, level, title, careerFocused,
      total: getGrammarExercisesForTopic(id).length,
    }));
}

export function getGrammarLesson(topicId: string) {
  if (!grammarCatalogTopics.some((item) => item.id === topicId && item.status === "available")) return null;
  const topic = grammarTopics.find((item) => item.id === topicId);
  if (!topic) return null;
  return {
    topic,
    combining: sentenceCombiningExercises.filter((item) => item.topicId === topicId),
    proofreader: proofreaderExercises.filter((item) => item.topicId === topicId),
  };
}

export type GrammarCatalog = ReturnType<typeof getGrammarCatalog>;
export type GrammarLesson = NonNullable<ReturnType<typeof getGrammarLesson>>;
