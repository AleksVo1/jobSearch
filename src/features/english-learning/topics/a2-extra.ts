import type {
  GrammarGapFillExercise,
  GrammarProofreaderExercise,
  GrammarSentenceCombiningExercise,
  GrammarTopic,
} from "../grammar";

function gap(
  id: string,
  before: string,
  after: string,
  answers: string[],
  prompt: [string, string],
  feedback: [string, string]
): GrammarGapFillExercise {
  return { id, type: "gap_fill", prompt: { en: prompt[0], uk: prompt[1] }, sentenceBefore: before, sentenceAfter: after, answers, hint: { en: feedback[0], uk: feedback[1] }, explanation: { en: feedback[0], uk: feedback[1] } };
}

function combine(
  id: string,
  topicId: string,
  sources: string[],
  answers: string[],
  connector: string
): GrammarSentenceCombiningExercise {
  return {
    id, topicId, type: "sentence_combining",
    prompt: { en: `Combine the ideas using ${connector}.`, uk: `Об’єднайте думки, використовуючи ${connector}.` },
    sourceSentences: sources, answers,
    hint: { en: `Keep the timeline clear and use ${connector} to show the relationship.`, uk: `Збережіть чітку послідовність і використайте ${connector}, щоб показати зв’язок.` },
    explanation: { en: `The combined sentence uses ${connector} to connect the ideas accurately.`, uk: `Об’єднане речення точно пов’язує думки через ${connector}.` },
  };
}

function proof(
  id: string,
  topicId: string,
  segments: string[],
  errorSegmentIndex: number,
  answers: string[],
  feedback: [string, string]
): GrammarProofreaderExercise {
  return {
    id, topicId, type: "proofreader",
    prompt: { en: "Select the incorrect fragment, then rewrite only that fragment.", uk: "Виберіть помилковий фрагмент, а потім перепишіть лише його." },
    segments, errorSegmentIndex, answers,
    hint: { en: feedback[0], uk: feedback[1] },
    explanation: { en: feedback[0], uk: feedback[1] },
  };
}

const a2PastGapExtra = [
  gap("a2_past_projects_gap_04", "The developer", "the API timeout yesterday.", ["fixed"], ["Use the Past Simple form of “fix”.", "Використайте Past Simple дієслова “fix”."], ["Fixed describes a completed action yesterday.", "Fixed описує завершену дію вчора."]),
  gap("a2_past_projects_gap_05", "Did you", "the failed request in Charles?", ["inspect"], ["Complete the Past Simple question with “inspect”.", "Доповніть питання в Past Simple дієсловом “inspect”."], ["After did, use the base form inspect.", "Після did використовуйте базову форму inspect."]),
  gap("a2_past_projects_gap_06", "The smoke tests", "in twelve minutes.", ["finished"], ["Use the Past Simple form of “finish”.", "Використайте Past Simple дієслова “finish”."], ["Finished is the regular past form for a completed run.", "Finished — правильна форма для завершеного запуску."]),
  gap("a2_past_projects_gap_07", "We", "the release notes before the demo.", ["prepared"], ["Use the Past Simple form of “prepare”.", "Використайте Past Simple дієслова “prepare”."], ["Prepared describes a finished task.", "Prepared описує завершену задачу."]),
  gap("a2_past_projects_gap_08", "The client", "the updated acceptance criteria.", ["sent"], ["Use the Past Simple form of “send”.", "Використайте Past Simple дієслова “send”."], ["Send is irregular; its past form is sent.", "Send — неправильне дієслово; форма Past Simple — sent."]),
  gap("a2_past_projects_gap_09", "I", "the issue on the first attempt.", ["did not reproduce", "didn't reproduce"], ["Use the negative Past Simple of “reproduce”.", "Використайте заперечний Past Simple дієслова “reproduce”."], ["Use did not plus the base form reproduce.", "Використайте did not і базову форму reproduce."]),
  gap("a2_past_projects_gap_10", "When did the outage", "?", ["start"], ["Complete the Past Simple question with “start”.", "Доповніть питання в Past Simple дієсловом “start”."], ["After did, start remains in the base form.", "Після did start залишається в базовій формі."]),
];

const a2PrepositionsGapExtra = [
  gap("a2_prepositions_gap_04", "The release is scheduled", "15 November.", ["on"], ["Add the correct preposition for a date.", "Додайте правильний прийменник для дати."], ["Use on with a specific date.", "З конкретною датою використовуйте on."]),
  gap("a2_prepositions_gap_05", "We usually deploy", "the evening.", ["in"], ["Add the correct preposition for a part of the day.", "Додайте правильний прийменник для частини дня."], ["Use in with the evening.", "З evening використовуйте in."]),
  gap("a2_prepositions_gap_06", "The status update is", "the project channel.", ["in"], ["Add the correct place preposition.", "Додайте правильний прийменник місця."], ["The message is inside the channel, so use in.", "Повідомлення знаходиться в каналі, тому використайте in."]),
  gap("a2_prepositions_gap_07", "I shared the screen", "the call.", ["on"], ["Add the natural preposition for a call.", "Додайте природний прийменник для дзвінка."], ["Use on in the phrase on the call.", "У фразі on the call використовуйте on."]),
  gap("a2_prepositions_gap_08", "The interviewer joined", "noon.", ["at"], ["Add the correct preposition for an exact time point.", "Додайте правильний прийменник для точного моменту."], ["Use at with noon.", "З noon використовуйте at."]),
  gap("a2_prepositions_gap_09", "Our retrospective is", "the end of the sprint.", ["at"], ["Complete the phrase for a point in a process.", "Доповніть фразу для точки в процесі."], ["Use at the end for a specific endpoint.", "Для конкретної кінцевої точки використовуйте at the end."]),
  gap("a2_prepositions_gap_10", "The new QA joined the team", "October.", ["in"], ["Add the correct preposition for a month.", "Додайте правильний прийменник для місяця."], ["Use in with months.", "З назвами місяців використовуйте in."]),
];

const a2PastCombineExtra = [
  combine("a2_past_projects_combine_04", "a2_past_simple_projects", ["I checked the logs.", "I found the timeout."], ["I checked the logs and found the timeout."], "and"),
  combine("a2_past_projects_combine_05", "a2_past_simple_projects", ["The build failed.", "We cancelled the deployment."], ["We cancelled the deployment because the build failed."], "because"),
  combine("a2_past_projects_combine_06", "a2_past_simple_projects", ["We fixed the blocker.", "We released the build."], ["After we fixed the blocker, we released the build.", "We released the build after we fixed the blocker."], "after"),
  combine("a2_past_projects_combine_07", "a2_past_simple_projects", ["The test passed.", "I closed the ticket."], ["The test passed, so I closed the ticket."], "so"),
  combine("a2_past_projects_combine_08", "a2_past_simple_projects", ["The client reported a defect.", "I reproduced it."], ["When the client reported a defect, I reproduced it.", "I reproduced the defect when the client reported it."], "when"),
  combine("a2_past_projects_combine_09", "a2_past_simple_projects", ["I updated the test data.", "Then I reran the suite."], ["I updated the test data and then reran the suite."], "and then"),
  combine("a2_past_projects_combine_10", "a2_past_simple_projects", ["We did not deploy.", "The approval arrived late."], ["We did not deploy because the approval arrived late."], "because"),
];

const a2PrepositionsCombineExtra = [
  combine("a2_prepositions_combine_04", "a2_everyday_prepositions", ["The demo is on Thursday.", "It starts at 2 p.m."], ["The demo is on Thursday at 2 p.m."], "on + at"),
  combine("a2_prepositions_combine_05", "a2_everyday_prepositions", ["We work in the office.", "We are there on Tuesdays."], ["We work in the office on Tuesdays."], "in + on"),
  combine("a2_prepositions_combine_06", "a2_everyday_prepositions", ["The report is in the folder.", "The folder is on the shared drive."], ["The report is in the folder on the shared drive."], "in + on"),
  combine("a2_prepositions_combine_07", "a2_everyday_prepositions", ["The call is on Monday.", "It is in the morning."], ["The call is on Monday in the morning."], "on + in"),
  combine("a2_prepositions_combine_08", "a2_everyday_prepositions", ["The incident happened at night.", "It happened in production."], ["The incident happened in production at night.", "The incident happened at night in production."], "in + at"),
  combine("a2_prepositions_combine_09", "a2_everyday_prepositions", ["The interview is in December.", "It is on the 12th."], ["The interview is on 12 December.", "The interview is on the 12th of December."], "in + on"),
  combine("a2_prepositions_combine_10", "a2_everyday_prepositions", ["The notes are in Jira.", "They are on the task page."], ["The notes are in Jira on the task page."], "in + on"),
];

const a2PastProofExtra = [
  proof("a2_past_projects_proof_04", "a2_past_simple_projects", ["Yesterday I ", "find", " a blocker in checkout."], 1, ["found"], ["Use the irregular Past Simple form found.", "Використайте неправильну форму Past Simple found."]),
  proof("a2_past_projects_proof_05", "a2_past_simple_projects", ["We ", "did not released", " the build last night."], 1, ["did not release", "didn't release"], ["After did not, use the base form release.", "Після did not використовуйте базову форму release."]),
  proof("a2_past_projects_proof_06", "a2_past_simple_projects", ["The team ", "writed", " a post-incident report."], 1, ["wrote"], ["The Past Simple form of write is wrote.", "Форма Past Simple дієслова write — wrote."]),
  proof("a2_past_projects_proof_07", "a2_past_simple_projects", ["Did you ", "checked", " the mobile build?"], 1, ["check"], ["After did, use the base form check.", "Після did використовуйте базову форму check."]),
  proof("a2_past_projects_proof_08", "a2_past_simple_projects", ["Last sprint we ", "automate", " the smoke suite."], 1, ["automated"], ["Use automated for a completed past task.", "Для завершеної минулої задачі використовуйте automated."]),
  proof("a2_past_projects_proof_09", "a2_past_simple_projects", ["The regression run ", "stoped", " after ten minutes."], 1, ["stopped"], ["Double the final consonant: stopped.", "Подвойте кінцеву приголосну: stopped."]),
  proof("a2_past_projects_proof_10", "a2_past_simple_projects", ["I ", "didn't saw", " the warning in the logs."], 1, ["didn't see", "did not see"], ["After did not, use see, not saw.", "Після did not використовуйте see, а не saw."]),
];

const a2PrepositionsProofExtra = [
  proof("a2_prepositions_proof_04", "a2_everyday_prepositions", ["The review starts ", "in 4 p.m.", " on Friday."], 1, ["at 4 p.m."], ["Use at with an exact time.", "З точним часом використовуйте at."]),
  proof("a2_prepositions_proof_05", "a2_everyday_prepositions", ["The deadline is ", "in Monday", "."], 1, ["on Monday"], ["Use on with a day.", "З днем тижня використовуйте on."]),
  proof("a2_prepositions_proof_06", "a2_everyday_prepositions", ["Our devices are ", "at the QA lab", "."], 1, ["in the QA lab"], ["Use in for an enclosed room.", "Для приміщення використовуйте in."]),
  proof("a2_prepositions_proof_07", "a2_everyday_prepositions", ["We discussed it ", "in the call", "."], 1, ["on the call"], ["The natural phrase is on the call.", "Природна фраза — on the call."]),
  proof("a2_prepositions_proof_08", "a2_everyday_prepositions", ["The release happened ", "on night", "."], 1, ["at night"], ["Use at in the fixed phrase at night.", "У сталому виразі at night використовуйте at."]),
  proof("a2_prepositions_proof_09", "a2_everyday_prepositions", ["She joined the project ", "on September", "."], 1, ["in September"], ["Use in with months.", "З місяцями використовуйте in."]),
  proof("a2_prepositions_proof_10", "a2_everyday_prepositions", ["The checklist is ", "at the shared folder", "."], 1, ["in the shared folder"], ["Use in when something is inside a folder.", "Використовуйте in, коли щось знаходиться в папці."]),
];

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
      ...a2PastGapExtra,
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
      ...a2PrepositionsGapExtra,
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
  ...a2PastCombineExtra,
  ...a2PrepositionsCombineExtra,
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
  ...a2PastProofExtra,
  ...a2PrepositionsProofExtra,
];
