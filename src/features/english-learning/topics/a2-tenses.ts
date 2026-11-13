import type {
  GrammarGapFillExercise,
  GrammarProofreaderExercise,
  GrammarSentenceCombiningExercise,
  GrammarTopic,
  LocalizedText,
} from "../grammar";

function gap(id: string, before: string, after: string, answers: string[], hint: LocalizedText): GrammarGapFillExercise {
  return { id, type: "gap_fill", prompt: { en: "Complete the workplace sentence with the correct verb form.", uk: "Доповніть робоче речення правильною формою дієслова." }, sentenceBefore: before, sentenceAfter: after, answers, hint, explanation: hint };
}

function combine(id: string, topicId: string, sourceSentences: string[], answers: string[], hint: LocalizedText): GrammarSentenceCombiningExercise {
  return { id, topicId, type: "sentence_combining", prompt: { en: "Combine the ideas into one clear sentence.", uk: "Об’єднайте думки в одне чітке речення." }, sourceSentences, answers, hint, explanation: hint };
}

function proof(id: string, topicId: string, segments: string[], answers: string[], hint: LocalizedText): GrammarProofreaderExercise {
  return { id, topicId, type: "proofreader", prompt: { en: "Select the incorrect fragment, then rewrite only that fragment.", uk: "Виберіть помилковий фрагмент і перепишіть лише його." }, segments, errorSegmentIndex: 1, answers, hint, explanation: hint };
}

const presentGap = [
  gap("a2_psc_gap_01", "I usually", "test results before stand-up.", ["review"], { en: "Use Present Simple for a routine.", uk: "Для регулярної дії використовуйте Present Simple." }),
  gap("a2_psc_gap_02", "I", "a failed test right now.", ["am investigating", "'m investigating"], { en: "Right now requires Present Continuous.", uk: "Right now вимагає Present Continuous." }),
  gap("a2_psc_gap_03", "The pipeline", "after every commit.", ["runs"], { en: "Use Present Simple for an automated routine.", uk: "Для автоматизованої регулярної дії використовуйте Present Simple." }),
  gap("a2_psc_gap_04", "The pipeline", "more slowly today.", ["is running", "'s running"], { en: "Today describes a temporary current situation.", uk: "Today описує тимчасову поточну ситуацію." }),
  gap("a2_psc_gap_05", "We", "a new payment flow this week.", ["are testing", "'re testing"], { en: "This week is a temporary project period.", uk: "This week позначає тимчасовий період роботи." }),
  gap("a2_psc_gap_06", "Our team", "regression tests every Friday.", ["runs"], { en: "Every Friday signals a routine.", uk: "Every Friday вказує на регулярну дію." }),
  gap("a2_psc_gap_07", "Why", "you checking the production logs now?", ["are"], { en: "Build the current-action question with are.", uk: "Питання про поточну дію будується з are." }),
  gap("a2_psc_gap_08", "The QA lead normally", "release quality.", ["monitors"], { en: "Normally takes Present Simple.", uk: "Normally вимагає Present Simple." }),
  gap("a2_psc_gap_09", "She", "from home today.", ["is working", "'s working"], { en: "Today makes the arrangement temporary.", uk: "Today робить ситуацію тимчасовою." }),
  gap("a2_psc_gap_10", "We", "customer passwords in test data.", ["do not use", "don't use"], { en: "State a permanent rule in Present Simple.", uk: "Постійне правило передавайте в Present Simple." }),
];

const pastGap = [
  gap("a2_pcs_gap_01", "I", "the logs when the alert appeared.", ["was checking"], { en: "Use Past Continuous for the action in progress.", uk: "Для дії в процесі використовуйте Past Continuous." }),
  gap("a2_pcs_gap_02", "The alert", "while we were deploying.", ["appeared"], { en: "Use Past Simple for the shorter completed event.", uk: "Для короткої завершеної події використовуйте Past Simple." }),
  gap("a2_pcs_gap_03", "We", "the demo when the connection failed.", ["were recording"], { en: "The longer background action uses were + -ing.", uk: "Тривала фонова дія потребує were + -ing." }),
  gap("a2_pcs_gap_04", "The client", "a question during the presentation.", ["asked"], { en: "Use Past Simple for the completed interruption.", uk: "Для завершеного втручання використовуйте Past Simple." }),
  gap("a2_pcs_gap_05", "What", "you doing when the build stopped?", ["were"], { en: "Use were in a Past Continuous question with you.", uk: "У питанні Past Continuous з you використовуйте were." }),
  gap("a2_pcs_gap_06", "The developers", "the service while QA was retesting.", ["were fixing"], { en: "Two simultaneous background actions use Past Continuous.", uk: "Дві одночасні фонові дії вживаються в Past Continuous." }),
  gap("a2_pcs_gap_07", "I", "the defect yesterday afternoon.", ["reported"], { en: "A finished time marker takes Past Simple.", uk: "Завершений маркер часу потребує Past Simple." }),
  gap("a2_pcs_gap_08", "While the suite was running, one test", ".", ["failed"], { en: "The single result is a completed Past Simple event.", uk: "Окремий результат — завершена подія Past Simple." }),
  gap("a2_pcs_gap_09", "She", "notes when the meeting ended.", ["was taking"], { en: "The note-taking was in progress.", uk: "Запис нотаток був у процесі." }),
  gap("a2_pcs_gap_10", "We", "the incident because the monitoring tool was offline.", ["missed"], { en: "Use Past Simple for the completed outcome.", uk: "Для завершеного результату використовуйте Past Simple." }),
];

const futureGap = [
  gap("a2_future_gap_01", "I think the hotfix", "the issue.", ["will solve", "'ll solve"], { en: "Use will for a prediction based on opinion.", uk: "Для прогнозу на основі думки використовуйте will." }),
  gap("a2_future_gap_02", "We", "the API tomorrow at 10:00.", ["are testing", "'re testing"], { en: "Use Present Continuous for a fixed arrangement.", uk: "Для узгодженої домовленості використовуйте Present Continuous." }),
  gap("a2_future_gap_03", "The team is going to", "the framework next quarter.", ["upgrade"], { en: "A planned intention uses be going to + base verb.", uk: "Запланований намір передається через be going to + базова форма." }),
  gap("a2_future_gap_04", "I", "you the report after the meeting.", ["will send", "'ll send"], { en: "Use will for a decision or promise made now.", uk: "Для рішення або обіцянки зараз використовуйте will." }),
  gap("a2_future_gap_05", "They", "a release review on Friday.", ["are having", "'re having"], { en: "A scheduled arrangement takes Present Continuous.", uk: "Запланована домовленість потребує Present Continuous." }),
  gap("a2_future_gap_06", "Look at those errors. The build is going to", ".", ["fail"], { en: "Visible evidence supports be going to.", uk: "Видимі ознаки вимагають be going to." }),
  gap("a2_future_gap_07", "Maybe we", "more test data later.", ["will need", "'ll need"], { en: "Use will with an uncertain prediction.", uk: "Для невпевненого прогнозу використовуйте will." }),
  gap("a2_future_gap_08", "What time", "you meeting the recruiter tomorrow?", ["are"], { en: "Ask about an arrangement with Present Continuous.", uk: "Про домовленість запитуйте через Present Continuous." }),
  gap("a2_future_gap_09", "We are going to", "contract tests this sprint.", ["add"], { en: "Use the base verb after going to.", uk: "Після going to використовуйте базову форму." }),
  gap("a2_future_gap_10", "Don't worry; I", "the rollback checklist.", ["will update", "'ll update"], { en: "Use will for an immediate offer.", uk: "Для негайної пропозиції використовуйте will." }),
];

export const a2TenseTopics: GrammarTopic[] = [
  { id: "a2_present_simple_vs_continuous", level: "A2", title: { en: "Present Simple vs Present Continuous", uk: "Present Simple і Present Continuous" }, summary: { en: "Separate regular responsibilities from temporary actions happening now.", uk: "Розрізняйте регулярні обов’язки та тимчасові дії зараз." }, formula: "routine: V1 / V-s · now: am / is / are + V-ing", markers: ["usually", "every day", "now", "today", "this week"], examples: [{ correct: "I review reports every day.", translation: "Я переглядаю звіти щодня." }, { correct: "I am reviewing a failed test now.", translation: "Зараз я перевіряю невдалий тест." }], commonMistake: { incorrect: "I am usually checking logs.", correct: "I usually check logs." }, exercises: presentGap },
  { id: "a2_past_continuous_vs_simple", level: "A2", title: { en: "Past Continuous vs Past Simple", uk: "Past Continuous і Past Simple" }, summary: { en: "Describe background work and the event that interrupted it.", uk: "Описуйте фонову роботу та подію, що її перервала." }, formula: "was / were + V-ing · interrupted by V2", markers: ["while", "when", "at that moment", "yesterday"], examples: [{ correct: "I was checking logs when the alert appeared.", translation: "Я перевіряв логи, коли з’явився алерт." }, { correct: "We were deploying while QA was monitoring errors.", translation: "Ми виконували деплой, поки QA стежив за помилками." }], commonMistake: { incorrect: "I checked logs when the alert was appearing.", correct: "I was checking logs when the alert appeared." }, exercises: pastGap },
  { id: "a2_future_forms", level: "A2", title: { en: "Future forms for plans and predictions", uk: "Майбутні форми для планів і прогнозів" }, summary: { en: "Choose will, be going to, or Present Continuous for workplace plans.", uk: "Обирайте will, be going to або Present Continuous для робочих планів." }, formula: "will + V1 · be going to + V1 · be + V-ing", markers: ["tomorrow", "next week", "I think", "planned", "arranged"], examples: [{ correct: "I think the fix will work.", translation: "Думаю, виправлення спрацює." }, { correct: "We are testing the release tomorrow.", translation: "Ми тестуємо реліз завтра." }], commonMistake: { incorrect: "We will testing tomorrow.", correct: "We will test tomorrow." }, exercises: futureGap },
];

export const a2TenseCombiningExercises: GrammarSentenceCombiningExercise[] = [
  combine("a2_psc_combine_01", "a2_present_simple_vs_continuous", ["I normally test the web app.", "Today I test the mobile app."], ["I normally test the web app, but today I am testing the mobile app."], { en: "Contrast a routine with today's temporary action.", uk: "Протиставте регулярну дію тимчасовій дії сьогодні." }),
  combine("a2_psc_combine_02", "a2_present_simple_vs_continuous", ["The pipeline runs after each commit.", "It is running now."], ["The pipeline runs after each commit, and it is running now."], { en: "Use Present Simple for the rule and Continuous for now.", uk: "Для правила використайте Present Simple, а для зараз — Continuous." }),
  combine("a2_psc_combine_03", "a2_present_simple_vs_continuous", ["She usually works remotely.", "This week she works from the office."], ["She usually works remotely, but this week she is working from the office."], { en: "This week is temporary.", uk: "This week позначає тимчасову ситуацію." }),
  combine("a2_psc_combine_04", "a2_present_simple_vs_continuous", ["We check alerts every morning.", "We investigate one alert now."], ["We check alerts every morning, and we are investigating one alert now."], { en: "Keep the routine and current action in different tenses.", uk: "Передайте рутину й поточну дію різними часами." }),
  combine("a2_psc_combine_05", "a2_present_simple_vs_continuous", ["The service normally responds quickly.", "Today it responds slowly."], ["The service normally responds quickly, but today it is responding slowly."], { en: "Use is responding for today's temporary behaviour.", uk: "Для тимчасової поведінки сьогодні використайте is responding." }),
  combine("a2_psc_combine_06", "a2_present_simple_vs_continuous", ["I write test cases every sprint.", "At the moment I write a release report."], ["I write test cases every sprint, but at the moment I am writing a release report."], { en: "At the moment requires Present Continuous.", uk: "At the moment вимагає Present Continuous." }),
  combine("a2_psc_combine_07", "a2_present_simple_vs_continuous", ["The team has stand-up at nine.", "The team talks to a client now."], ["The team has stand-up at nine, but it is talking to a client now."], { en: "Separate the schedule from the action happening now.", uk: "Розділіть розклад і дію, що відбувається зараз." }),
  combine("a2_psc_combine_08", "a2_present_simple_vs_continuous", ["He does not use the old dashboard normally.", "He uses it today."], ["He does not usually use the old dashboard, but he is using it today."], { en: "Use Continuous for the exceptional action today.", uk: "Для виняткової дії сьогодні використайте Continuous." }),
  combine("a2_psc_combine_09", "a2_present_simple_vs_continuous", ["Tests run automatically.", "A developer runs one test manually now."], ["Tests run automatically, but a developer is running one test manually now."], { en: "Contrast a system rule with a current action.", uk: "Протиставте системне правило поточній дії." }),
  combine("a2_psc_combine_10", "a2_present_simple_vs_continuous", ["I usually attend refinement.", "I skip it today because of an interview."], ["I usually attend refinement, but I am skipping it today because of an interview."], { en: "Use am skipping for today's exception.", uk: "Для сьогоднішнього винятку використайте am skipping." }),
  combine("a2_pcs_combine_01", "a2_past_continuous_vs_simple", ["I checked the logs.", "An alert appeared during the check."], ["I was checking the logs when an alert appeared."], { en: "The check was in progress when the alert appeared.", uk: "Перевірка тривала, коли з’явився алерт." }),
  combine("a2_pcs_combine_02", "a2_past_continuous_vs_simple", ["We deployed the release.", "The monitoring tool stopped working."], ["We were deploying the release when the monitoring tool stopped working."], { en: "Use Continuous for the background deployment.", uk: "Для фонового деплою використайте Continuous." }),
  combine("a2_pcs_combine_03", "a2_past_continuous_vs_simple", ["QA retested the fix.", "Developers watched the logs at the same time."], ["QA was retesting the fix while developers were watching the logs."], { en: "Use while for simultaneous background actions.", uk: "Для одночасних фонових дій використайте while." }),
  combine("a2_pcs_combine_04", "a2_past_continuous_vs_simple", ["She presented the results.", "The call disconnected."], ["She was presenting the results when the call disconnected."], { en: "The presentation was interrupted by the disconnection.", uk: "Презентацію перервало відключення." }),
  combine("a2_pcs_combine_05", "a2_past_continuous_vs_simple", ["I wrote a bug report.", "The developer sent a question."], ["I was writing a bug report when the developer sent a question."], { en: "Use was writing for the longer action.", uk: "Для тривалішої дії використайте was writing." }),
  combine("a2_pcs_combine_06", "a2_past_continuous_vs_simple", ["The suite ran.", "One browser crashed."], ["The suite was running when one browser crashed."], { en: "The crash is the shorter event.", uk: "Збій браузера — коротша подія." }),
  combine("a2_pcs_combine_07", "a2_past_continuous_vs_simple", ["We discussed the incident.", "The service recovered."], ["We were discussing the incident when the service recovered."], { en: "The discussion was in progress.", uk: "Обговорення було в процесі." }),
  combine("a2_pcs_combine_08", "a2_past_continuous_vs_simple", ["The client explained the problem.", "I took notes."], ["While the client was explaining the problem, I was taking notes."], { en: "Both actions happened at the same time.", uk: "Обидві дії відбувалися одночасно." }),
  combine("a2_pcs_combine_09", "a2_past_continuous_vs_simple", ["The team reviewed metrics.", "A new alert arrived."], ["The team was reviewing metrics when a new alert arrived."], { en: "Use arrived for the completed interruption.", uk: "Для завершеної події використайте arrived." }),
  combine("a2_pcs_combine_10", "a2_past_continuous_vs_simple", ["I answered an interview question.", "The microphone stopped."], ["I was answering an interview question when the microphone stopped."], { en: "The answer was in progress when the device stopped.", uk: "Відповідь тривала, коли пристрій зупинився." }),
  combine("a2_future_combine_01", "a2_future_forms", ["I think the fix is good.", "It solves the problem in the future."], ["I think the fix will solve the problem."], { en: "Use will after I think for a prediction.", uk: "Після I think для прогнозу використайте will." }),
  combine("a2_future_combine_02", "a2_future_forms", ["We arranged a test session.", "It is tomorrow."], ["We are having a test session tomorrow."], { en: "Use Present Continuous for a fixed arrangement.", uk: "Для узгодженої домовленості використайте Present Continuous." }),
  combine("a2_future_combine_03", "a2_future_forms", ["The team plans to replace the tool.", "It will happen next quarter."], ["The team is going to replace the tool next quarter."], { en: "Use going to for an existing plan.", uk: "Для наявного плану використайте going to." }),
  combine("a2_future_combine_04", "a2_future_forms", ["You need the report.", "I offer to send it now."], ["I will send you the report now."], { en: "Use will for an immediate offer.", uk: "Для негайної пропозиції використайте will." }),
  combine("a2_future_combine_05", "a2_future_forms", ["We booked the interview.", "It is on Monday."], ["We are having the interview on Monday."], { en: "A booked event is an arrangement.", uk: "Заброньована подія є домовленістю." }),
  combine("a2_future_combine_06", "a2_future_forms", ["The error rate is rising fast.", "A failure is likely."], ["The service is going to fail because the error rate is rising fast."], { en: "Visible evidence supports going to.", uk: "Видимі ознаки вимагають going to." }),
  combine("a2_future_combine_07", "a2_future_forms", ["Maybe the client needs more details.", "We predict this."], ["The client may need more details.", "The client will probably need more details."], { en: "Use a prediction form for uncertainty.", uk: "Для невпевненості використайте форму прогнозу." }),
  combine("a2_future_combine_08", "a2_future_forms", ["I decided to help now.", "I update the checklist."], ["I will update the checklist."], { en: "Use will for a decision made now.", uk: "Для рішення, прийнятого зараз, використайте will." }),
  combine("a2_future_combine_09", "a2_future_forms", ["They planned a migration.", "It is next weekend."], ["They are going to migrate next weekend."], { en: "Use going to for the planned intention.", uk: "Для запланованого наміру використайте going to." }),
  combine("a2_future_combine_10", "a2_future_forms", ["The calendar shows a review.", "It is at three tomorrow."], ["We are reviewing the release at three tomorrow."], { en: "Use Present Continuous for a calendar arrangement.", uk: "Для події в календарі використайте Present Continuous." }),
];

export const a2TenseProofreaderExercises: GrammarProofreaderExercise[] = [
  proof("a2_psc_proof_01", "a2_present_simple_vs_continuous", ["I usually ", "am reviewing", " failures before stand-up."], ["review"], { en: "A routine uses Present Simple.", uk: "Регулярна дія потребує Present Simple." }),
  proof("a2_psc_proof_02", "a2_present_simple_vs_continuous", ["We ", "test", " a new checkout flow right now."], ["are testing", "'re testing"], { en: "Right now requires Present Continuous.", uk: "Right now вимагає Present Continuous." }),
  proof("a2_psc_proof_03", "a2_present_simple_vs_continuous", ["The pipeline ", "is running", " after every commit."], ["runs"], { en: "After every commit describes a routine.", uk: "After every commit описує регулярну дію." }),
  proof("a2_psc_proof_04", "a2_present_simple_vs_continuous", ["She ", "works", " from the office this week only."], ["is working", "'s working"], { en: "This week only is temporary.", uk: "This week only позначає тимчасовість." }),
  proof("a2_psc_proof_05", "a2_present_simple_vs_continuous", ["Why ", "do you check", " the logs now?"], ["are you checking"], { en: "Ask about the current action with Present Continuous.", uk: "Про поточну дію запитуйте в Present Continuous." }),
  proof("a2_psc_proof_06", "a2_present_simple_vs_continuous", ["The team normally ", "is meeting", " at nine."], ["meets"], { en: "Normally signals Present Simple.", uk: "Normally вказує на Present Simple." }),
  proof("a2_psc_proof_07", "a2_present_simple_vs_continuous", ["Today the service ", "responds", " more slowly than usual."], ["is responding", "'s responding"], { en: "Today describes temporary behaviour.", uk: "Today описує тимчасову поведінку." }),
  proof("a2_psc_proof_08", "a2_present_simple_vs_continuous", ["I ", "am not use", " real passwords in tests."], ["do not use", "don't use"], { en: "A permanent rule uses Present Simple negative.", uk: "Постійне правило потребує заперечного Present Simple." }),
  proof("a2_psc_proof_09", "a2_present_simple_vs_continuous", ["Look, the test ", "fails", " again now."], ["is failing", "'s failing"], { en: "Look and now point to an action in progress.", uk: "Look і now вказують на дію в процесі." }),
  proof("a2_psc_proof_10", "a2_present_simple_vs_continuous", ["He usually ", "is writing", " release notes on Friday."], ["writes"], { en: "Usually requires Present Simple.", uk: "Usually вимагає Present Simple." }),
  proof("a2_pcs_proof_01", "a2_past_continuous_vs_simple", ["I ", "checked", " logs when the alert appeared."], ["was checking"], { en: "The background action was in progress.", uk: "Фонова дія була в процесі." }),
  proof("a2_pcs_proof_02", "a2_past_continuous_vs_simple", ["While we were deploying, the service ", "was stopping", "."], ["stopped"], { en: "Use Past Simple for the completed interruption.", uk: "Для завершеної події використовуйте Past Simple." }),
  proof("a2_pcs_proof_03", "a2_past_continuous_vs_simple", ["She ", "presented", " when the connection failed."], ["was presenting"], { en: "The presentation was in progress.", uk: "Презентація була в процесі." }),
  proof("a2_pcs_proof_04", "a2_past_continuous_vs_simple", ["What ", "did you doing", " when the build stopped?"], ["were you doing"], { en: "Use were + subject + -ing in the question.", uk: "У питанні використовуйте were + підмет + -ing." }),
  proof("a2_pcs_proof_05", "a2_past_continuous_vs_simple", ["The client asked a question while I ", "took", " notes."], ["was taking"], { en: "The note-taking was the background action.", uk: "Запис нотаток був фоновою дією." }),
  proof("a2_pcs_proof_06", "a2_past_continuous_vs_simple", ["We ", "were missed", " the alert because monitoring was offline."], ["missed"], { en: "Missed is a completed Past Simple outcome.", uk: "Missed — завершений результат у Past Simple." }),
  proof("a2_pcs_proof_07", "a2_past_continuous_vs_simple", ["While QA ", "retested", ", developers were watching logs."], ["was retesting"], { en: "Both actions happened simultaneously.", uk: "Обидві дії відбувалися одночасно." }),
  proof("a2_pcs_proof_08", "a2_past_continuous_vs_simple", ["The suite was running when one test ", "was failing", "."], ["failed"], { en: "The single event uses Past Simple.", uk: "Окрема подія потребує Past Simple." }),
  proof("a2_pcs_proof_09", "a2_past_continuous_vs_simple", ["I ", "was reported", " the bug yesterday."], ["reported"], { en: "Yesterday is a finished Past Simple time.", uk: "Yesterday — завершений час Past Simple." }),
  proof("a2_pcs_proof_10", "a2_past_continuous_vs_simple", ["The microphone stopped while I ", "answered", " the question."], ["was answering"], { en: "The answer was in progress.", uk: "Відповідь була в процесі." }),
  proof("a2_future_proof_01", "a2_future_forms", ["I think the fix ", "is going solve", " the issue."], ["will solve", "is going to solve"], { en: "Use will + base verb or going to + base verb.", uk: "Використайте will + базова форма або going to + базова форма." }),
  proof("a2_future_proof_02", "a2_future_forms", ["We ", "will testing", " the release tomorrow at ten."], ["are testing", "will test"], { en: "Use an arrangement or will + base verb.", uk: "Використайте форму домовленості або will + базова форма." }),
  proof("a2_future_proof_03", "a2_future_forms", ["The team is going to ", "upgrades", " the framework."], ["upgrade"], { en: "Going to is followed by the base verb.", uk: "Після going to використовуйте базову форму." }),
  proof("a2_future_proof_04", "a2_future_forms", ["I promise I ", "am sending", " the report after the meeting."], ["will send", "'ll send"], { en: "A promise normally uses will.", uk: "Для обіцянки зазвичай використовуйте will." }),
  proof("a2_future_proof_05", "a2_future_forms", ["They ", "have", " a scheduled review on Friday."], ["are having", "'re having"], { en: "Use Present Continuous for the arrangement.", uk: "Для домовленості використовуйте Present Continuous." }),
  proof("a2_future_proof_06", "a2_future_forms", ["Look at the error rate; the service ", "will failing", "."], ["is going to fail"], { en: "Visible evidence calls for going to.", uk: "Видимі ознаки вимагають going to." }),
  proof("a2_future_proof_07", "a2_future_forms", ["Maybe we ", "are need", " more capacity later."], ["will need", "may need"], { en: "Use a prediction form with the base verb.", uk: "Використайте форму прогнозу з базовим дієсловом." }),
  proof("a2_future_proof_08", "a2_future_forms", ["What time ", "do you meeting", " the recruiter tomorrow?"], ["are you meeting"], { en: "Ask about the arrangement with Present Continuous.", uk: "Про домовленість запитуйте через Present Continuous." }),
  proof("a2_future_proof_09", "a2_future_forms", ["We are going to ", "added", " contract tests this sprint."], ["add"], { en: "Use the base verb after going to.", uk: "Після going to використовуйте базову форму." }),
  proof("a2_future_proof_10", "a2_future_forms", ["Don't worry, I ", "update", " the checklist now."], ["will update", "'ll update"], { en: "An immediate offer uses will.", uk: "Негайна пропозиція потребує will." }),
];
