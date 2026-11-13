import type { AppLanguage } from "@/components/providers/language-provider";

export type LocalizedText = Record<AppLanguage, string>;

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

export type GrammarTopic = {
  id: string;
  level: "B1";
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
];

export function normalizeGrammarAnswer(value: string) {
  return value.trim().toLocaleLowerCase("en").replace(/[’]/g, "'").replace(/\s+/g, " ").replace(/[.!?]+$/, "");
}
