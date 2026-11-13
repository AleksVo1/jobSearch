import type {
  GrammarProofreaderExercise,
  GrammarSentenceCombiningExercise,
  GrammarTopic,
} from "../grammar";

export const a2ExtraTopics: GrammarTopic[] = [
  {
    id: "a2_past_simple_projects",
    level: "A2",
    title: {
      en: "Past Simple for completed projects",
      uk: "Past Simple для завершених проєктів",
    },
    summary: {
      en: "Explain completed tasks, decisions, and results in a clear timeline.",
      uk: "Пояснюйте завершені задачі, рішення та результати у чіткій часовій послідовності.",
    },
    formula: "subject + V2 / did not + V1",
    markers: ["yesterday", "last week", "in 2025", "ago", "then", "after that"],
    examples: [
      {
        correct: "I automated the checkout regression suite last month.",
        translation: "Минулого місяця я автоматизував regression suite для checkout.",
      },
      {
        correct: "We did not release the build because the smoke tests failed.",
        translation: "Ми не випустили збірку, оскільки smoke-тести не пройшли.",
      },
    ],
    commonMistake: {
      incorrect: "I did not tested the fix.",
      correct: "I did not test the fix.",
    },
    exercises: [
      {
        id: "a2_past_projects_gap_01",
        type: "gap_fill",
        prompt: {
          en: "Complete the sentence with the Past Simple form of “find”.",
          uk: "Доповніть речення формою Past Simple дієслова “find”.",
        },
        sentenceBefore: "I",
        sentenceAfter: "a critical payment defect during regression testing.",
        answers: ["found"],
        hint: {
          en: "Find is irregular. Use its second form.",
          uk: "Find — неправильне дієслово. Використайте його другу форму.",
        },
        explanation: {
          en: "Found describes one completed discovery in a finished testing session.",
          uk: "Found описує одне завершене виявлення помилки під час минулої тестової сесії.",
        },
      },
      {
        id: "a2_past_projects_gap_02",
        type: "gap_fill",
        prompt: {
          en: "Complete the sentence with the negative Past Simple form of “deploy”.",
          uk: "Доповніть речення заперечною формою Past Simple дієслова “deploy”.",
        },
        sentenceBefore: "We",
        sentenceAfter: "the build last Friday because two tests failed.",
        answers: ["did not deploy", "didn't deploy"],
        hint: {
          en: "Use did not followed by the base form of the verb.",
          uk: "Використайте did not, після якого стоїть базова форма дієслова.",
        },
        explanation: {
          en: "After did not, deploy stays in the base form even though the event is in the past.",
          uk: "Після did not дієслово deploy залишається в базовій формі, хоча подія відбулася в минулому.",
        },
      },
      {
        id: "a2_past_projects_gap_03",
        type: "gap_fill",
        prompt: {
          en: "Complete the sentence with the Past Simple form of “write”.",
          uk: "Доповніть речення формою Past Simple дієслова “write”.",
        },
        sentenceBefore: "After the incident, our team",
        sentenceAfter: "a detailed root-cause report.",
        answers: ["wrote"],
        hint: {
          en: "Write is irregular. Its Past Simple form is not writed.",
          uk: "Write — неправильне дієслово. Його форма Past Simple — не writed.",
        },
        explanation: {
          en: "Wrote is the Past Simple form used for the completed reporting task.",
          uk: "Wrote — форма Past Simple для завершеної задачі зі створення звіту.",
        },
      },
    ],
  },
  {
    id: "a2_everyday_prepositions",
    level: "A2",
    title: {
      en: "Everyday time and place prepositions",
      uk: "Прийменники часу й місця на щодень",
    },
    summary: {
      en: "Use in, on, and at for meetings, deadlines, locations, and schedules.",
      uk: "Використовуйте in, on та at для зустрічей, дедлайнів, місць і розкладів.",
    },
    formula: "at + precise point · on + day/date · in + period/area",
    markers: ["at 10:00", "on Monday", "in November", "at work", "in the office", "on the call"],
    examples: [
      {
        correct: "The sprint review starts at 3 p.m. on Thursday.",
        translation: "Огляд спринту починається о 15:00 у четвер.",
      },
      {
        correct: "Our team works in the Kyiv office twice a week.",
        translation: "Наша команда працює в київському офісі двічі на тиждень.",
      },
    ],
    commonMistake: {
      incorrect: "The interview is in Monday at the morning.",
      correct: "The interview is on Monday in the morning.",
    },
    exercises: [
      {
        id: "a2_prepositions_gap_01",
        type: "gap_fill",
        prompt: {
          en: "Complete the sentence with the correct time preposition.",
          uk: "Доповніть речення правильним прийменником часу.",
        },
        sentenceBefore: "The technical interview is",
        sentenceAfter: "Tuesday morning.",
        answers: ["on"],
        hint: {
          en: "Use the preposition for a specific day.",
          uk: "Використайте прийменник для конкретного дня.",
        },
        explanation: {
          en: "Use on with days and dates: on Tuesday morning.",
          uk: "З днями та датами використовуйте on: on Tuesday morning.",
        },
      },
      {
        id: "a2_prepositions_gap_02",
        type: "gap_fill",
        prompt: {
          en: "Complete the sentence with the correct time preposition.",
          uk: "Доповніть речення правильним прийменником часу.",
        },
        sentenceBefore: "Our daily stand-up starts",
        sentenceAfter: "9:30.",
        answers: ["at"],
        hint: {
          en: "Use the preposition for an exact clock time.",
          uk: "Використайте прийменник для точного часу на годиннику.",
        },
        explanation: {
          en: "Use at for precise times: at 9:30.",
          uk: "Для точного часу використовуйте at: at 9:30.",
        },
      },
      {
        id: "a2_prepositions_gap_03",
        type: "gap_fill",
        prompt: {
          en: "Complete the sentence with the correct place preposition.",
          uk: "Доповніть речення правильним прийменником місця.",
        },
        sentenceBefore: "The test devices are",
        sentenceAfter: "the QA lab.",
        answers: ["in"],
        hint: {
          en: "The devices are inside an enclosed work area.",
          uk: "Пристрої знаходяться всередині обмеженої робочої зони.",
        },
        explanation: {
          en: "Use in when something is inside a room or area.",
          uk: "Використовуйте in, коли щось розташоване всередині кімнати або зони.",
        },
      },
    ],
  },
];

export const a2ExtraSentenceCombiningExercises: GrammarSentenceCombiningExercise[] = [
  {
    id: "a2_past_projects_combine_01",
    topicId: "a2_past_simple_projects",
    type: "sentence_combining",
    prompt: {
      en: "Combine the events using “and then”.",
      uk: "Об’єднайте події за допомогою “and then”.",
    },
    sourceSentences: ["I reproduced the issue.", "I added clear steps to the bug report."],
    answers: ["I reproduced the issue and then added clear steps to the bug report."],
    hint: {
      en: "Keep one subject and use Past Simple for both completed actions.",
      uk: "Залиште один підмет і використайте Past Simple для обох завершених дій.",
    },
    explanation: {
      en: "And then shows the order of two completed actions in the investigation.",
      uk: "And then показує послідовність двох завершених дій під час дослідження.",
    },
  },
  {
    id: "a2_past_projects_combine_02",
    topicId: "a2_past_simple_projects",
    type: "sentence_combining",
    prompt: {
      en: "Combine the events using “because”.",
      uk: "Об’єднайте події за допомогою “because”.",
    },
    sourceSentences: ["We postponed the release.", "The payment tests failed."],
    answers: ["We postponed the release because the payment tests failed."],
    hint: {
      en: "Put the completed decision first and its reason after because.",
      uk: "Спочатку вкажіть завершене рішення, а після because — його причину.",
    },
    explanation: {
      en: "Both postponed and failed describe completed past events.",
      uk: "І postponed, і failed описують завершені події в минулому.",
    },
  },
  {
    id: "a2_past_projects_combine_03",
    topicId: "a2_past_simple_projects",
    type: "sentence_combining",
    prompt: {
      en: "Combine the events using “after”.",
      uk: "Об’єднайте події за допомогою “after”.",
    },
    sourceSentences: ["The developer fixed the defect.", "I retested the checkout flow."],
    answers: [
      "After the developer fixed the defect, I retested the checkout flow.",
      "I retested the checkout flow after the developer fixed the defect.",
    ],
    hint: {
      en: "Use after to show which completed action happened first.",
      uk: "Використайте after, щоб показати, яка завершена дія відбулася першою.",
    },
    explanation: {
      en: "After links two completed actions and makes their sequence explicit.",
      uk: "After поєднує дві завершені дії та чітко показує їхню послідовність.",
    },
  },
  {
    id: "a2_prepositions_combine_01",
    topicId: "a2_everyday_prepositions",
    type: "sentence_combining",
    prompt: {
      en: "Combine the details into one sentence with the correct prepositions.",
      uk: "Об’єднайте деталі в одне речення з правильними прийменниками.",
    },
    sourceSentences: ["The demo is Friday.", "It starts 2 p.m."],
    answers: ["The demo is on Friday at 2 p.m.", "The demo is on Friday at 2 pm."],
    hint: {
      en: "Use on for the day and at for the exact time.",
      uk: "Використайте on для дня та at для точного часу.",
    },
    explanation: {
      en: "On Friday identifies the day; at 2 p.m. identifies the precise time.",
      uk: "On Friday вказує день, а at 2 p.m. — точний час.",
    },
  },
  {
    id: "a2_prepositions_combine_02",
    topicId: "a2_everyday_prepositions",
    type: "sentence_combining",
    prompt: {
      en: "Combine the details into one sentence with “in” and “on”.",
      uk: "Об’єднайте деталі в одне речення з “in” та “on”.",
    },
    sourceSentences: ["We work the main office.", "We meet the second floor."],
    answers: ["We work in the main office and meet on the second floor."],
    hint: {
      en: "Use in for the office and on for a numbered floor.",
      uk: "Використайте in для офісу та on для пронумерованого поверху.",
    },
    explanation: {
      en: "English uses in for an enclosed office and on for a building floor.",
      uk: "В англійській in вживається для приміщення офісу, а on — для поверху будівлі.",
    },
  },
  {
    id: "a2_prepositions_combine_03",
    topicId: "a2_everyday_prepositions",
    type: "sentence_combining",
    prompt: {
      en: "Combine the schedule details into one sentence.",
      uk: "Об’єднайте деталі розкладу в одне речення.",
    },
    sourceSentences: ["The project starts November.", "The kickoff is Monday morning."],
    answers: ["The project starts in November, and the kickoff is on Monday morning."],
    hint: {
      en: "Use in for the month and on for the day.",
      uk: "Використайте in для місяця та on для дня.",
    },
    explanation: {
      en: "Months take in, while named days take on.",
      uk: "З місяцями вживається in, а з назвами днів — on.",
    },
  },
];

export const a2ExtraProofreaderExercises: GrammarProofreaderExercise[] = [
  {
    id: "a2_past_projects_proof_01",
    topicId: "a2_past_simple_projects",
    type: "proofreader",
    prompt: {
      en: "Select the incorrect fragment, then rewrite only that fragment.",
      uk: "Виберіть помилковий фрагмент, а потім перепишіть лише його.",
    },
    segments: ["Last week, I ", "finded", " a race condition in the checkout service."],
    errorSegmentIndex: 1,
    answers: ["found"],
    hint: {
      en: "Find is irregular and does not take -ed.",
      uk: "Find — неправильне дієслово, тому до нього не додається -ed.",
    },
    explanation: {
      en: "The Past Simple form of find is found.",
      uk: "Форма Past Simple дієслова find — found.",
    },
  },
  {
    id: "a2_past_projects_proof_02",
    topicId: "a2_past_simple_projects",
    type: "proofreader",
    prompt: {
      en: "Select the incorrect fragment, then rewrite only that fragment.",
      uk: "Виберіть помилковий фрагмент, а потім перепишіть лише його.",
    },
    segments: ["We ", "didn't released", " the update because the acceptance tests failed."],
    errorSegmentIndex: 1,
    answers: ["didn't release", "did not release"],
    hint: {
      en: "After did not, use the base verb.",
      uk: "Після did not використовуйте базову форму дієслова.",
    },
    explanation: {
      en: "Did already carries the past meaning, so release stays in the base form.",
      uk: "Did уже передає минулий час, тому release залишається в базовій формі.",
    },
  },
  {
    id: "a2_past_projects_proof_03",
    topicId: "a2_past_simple_projects",
    type: "proofreader",
    prompt: {
      en: "Select the incorrect fragment, then rewrite only that fragment.",
      uk: "Виберіть помилковий фрагмент, а потім перепишіть лише його.",
    },
    segments: ["Yesterday, the developer ", "fix", " the defect and updated the ticket."],
    errorSegmentIndex: 1,
    answers: ["fixed"],
    hint: {
      en: "Yesterday requires a completed Past Simple form.",
      uk: "Yesterday вимагає завершеної форми Past Simple.",
    },
    explanation: {
      en: "Fix is regular, so its Past Simple form is fixed.",
      uk: "Fix — правильне дієслово, тому його форма Past Simple — fixed.",
    },
  },
  {
    id: "a2_prepositions_proof_01",
    topicId: "a2_everyday_prepositions",
    type: "proofreader",
    prompt: {
      en: "Select the incorrect fragment, then rewrite only that fragment.",
      uk: "Виберіть помилковий фрагмент, а потім перепишіть лише його.",
    },
    segments: ["The sprint planning meeting is ", "in Monday", " at 10 a.m."],
    errorSegmentIndex: 1,
    answers: ["on Monday"],
    hint: {
      en: "Named days use on.",
      uk: "З назвами днів використовуйте on.",
    },
    explanation: {
      en: "Use on Monday for a specific day of the week.",
      uk: "Для конкретного дня тижня використовуйте on Monday.",
    },
  },
  {
    id: "a2_prepositions_proof_02",
    topicId: "a2_everyday_prepositions",
    type: "proofreader",
    prompt: {
      en: "Select the incorrect fragment, then rewrite only that fragment.",
      uk: "Виберіть помилковий фрагмент, а потім перепишіть лише його.",
    },
    segments: ["Our release window starts ", "on 11 p.m.", " and ends at midnight."],
    errorSegmentIndex: 1,
    answers: ["at 11 p.m.", "at 11 pm"],
    hint: {
      en: "Exact clock times use at.",
      uk: "З точним часом на годиннику використовуйте at.",
    },
    explanation: {
      en: "Use at 11 p.m. because it is a precise time.",
      uk: "Використовуйте at 11 p.m., оскільки це точний час.",
    },
  },
  {
    id: "a2_prepositions_proof_03",
    topicId: "a2_everyday_prepositions",
    type: "proofreader",
    prompt: {
      en: "Select the incorrect fragment, then rewrite only that fragment.",
      uk: "Виберіть помилковий фрагмент, а потім перепишіть лише його.",
    },
    segments: ["The shared test phones are ", "at the QA lab", " next to the device cabinet."],
    errorSegmentIndex: 1,
    answers: ["in the QA lab"],
    hint: {
      en: "The devices are inside an enclosed room.",
      uk: "Пристрої знаходяться всередині закритого приміщення.",
    },
    explanation: {
      en: "Use in for a location inside a room or enclosed area.",
      uk: "Для розташування всередині кімнати або закритої зони використовуйте in.",
    },
  },
];
