import type {
  GrammarGapFillExercise,
  GrammarProofreaderExercise,
  GrammarSentenceCombiningExercise,
  GrammarTopic,
} from "../grammar";

type GapSeed = [string, string, string, string[], string, string];
type CombineSeed = [string, string, string[], string[], string, string];
type ProofSeed = [string, string, string[], number, string[], string, string];

const gap = ([id, before, after, answers, en, uk]: GapSeed): GrammarGapFillExercise => ({
  id,
  type: "gap_fill",
  prompt: { en: "Complete the sentence with the correct form.", uk: "Доповніть речення правильною формою." },
  sentenceBefore: before,
  sentenceAfter: after,
  answers,
  hint: { en, uk },
  explanation: { en, uk },
});

const combine = ([id, topicId, sourceSentences, answers, en, uk]: CombineSeed): GrammarSentenceCombiningExercise => ({
  id,
  topicId,
  type: "sentence_combining",
  prompt: { en: "Combine the ideas into one clear professional sentence.", uk: "Об’єднайте думки в одне чітке професійне речення." },
  sourceSentences,
  answers,
  hint: { en, uk },
  explanation: { en, uk },
});

const proof = ([id, topicId, segments, errorSegmentIndex, answers, en, uk]: ProofSeed): GrammarProofreaderExercise => ({
  id,
  topicId,
  type: "proofreader",
  prompt: { en: "Select the incorrect fragment, then rewrite only that fragment.", uk: "Виберіть помилковий фрагмент і перепишіть лише його." },
  segments,
  errorSegmentIndex,
  answers,
  hint: { en, uk },
  explanation: { en, uk },
});

const questionGaps: GapSeed[] = [
  ["a2_questions_gap_01", "", "you test mobile applications?", ["Do"], "Use do with the subject you.", "З підметом you використовуйте do."],
  ["a2_questions_gap_02", "Where", "the staging logs stored?", ["are"], "Use are before the plural subject logs.", "Перед підметом logs у множині використовуйте are."],
  ["a2_questions_gap_03", "What time", "the daily stand-up start?", ["does"], "Use does with the singular subject stand-up.", "З підметом stand-up в однині використовуйте does."],
  ["a2_questions_gap_04", "", "the deployment fail last night?", ["Did"], "Past Simple questions begin with did.", "Питання Past Simple починаються з did."],
  ["a2_questions_gap_05", "Which browser", "the customer use?", ["does"], "Use does; the main verb remains use.", "Використайте does; основне дієслово залишається use."],
  ["a2_questions_gap_06", "Who", "the release checklist?", ["approved"], "Who is the subject, so do not add did.", "Who є підметом, тому did не потрібне."],
  ["a2_questions_gap_07", "How often", "you run the regression suite?", ["do"], "Place do before you.", "Поставте do перед you."],
  ["a2_questions_gap_08", "Why", "the API returning a 500 error?", ["is"], "Present Continuous questions use is before a singular subject.", "У Present Continuous is ставиться перед підметом в однині."],
  ["a2_questions_gap_09", "How many defects", "the team find?", ["did"], "Use did for a completed past test cycle.", "Для завершеного минулого циклу використайте did."],
  ["a2_questions_gap_10", "", "there a rollback plan for this release?", ["Is"], "The question form of there is begins with Is.", "Питальна форма there is починається з Is."],
];

const articleGaps: GapSeed[] = [
  ["a2_articles_gap_01", "We found", "critical defect in checkout.", ["a"], "Use a when mentioning one non-specific defect for the first time.", "Використайте a для першої згадки про один неконкретний дефект."],
  ["a2_articles_gap_02", "", "defect blocked the release.", ["The"], "Use the for the defect already identified.", "Для вже визначеного дефекту використайте the."],
  ["a2_articles_gap_03", "We need", "information about the failed request.", ["some"], "Information is uncountable; use some.", "Information — незлічуване; використайте some."],
  ["a2_articles_gap_04", "There aren't", "screenshots in the ticket.", ["any"], "Use any in a negative sentence.", "У заперечному реченні використайте any."],
  ["a2_articles_gap_05", "How", "test cases failed?", ["many"], "Use many with countable plural nouns.", "Зі злічуваними іменниками у множині використовуйте many."],
  ["a2_articles_gap_06", "How", "time do we have before release?", ["much"], "Use much with the uncountable noun time.", "З незлічуваним time використовуйте much."],
  ["a2_articles_gap_07", "Only", "users reported the issue.", ["a few"], "A few means a small but positive number.", "A few означає невелику, але наявну кількість."],
  ["a2_articles_gap_08", "We have very", "memory available on the runner.", ["little"], "Use little with uncountable memory.", "З незлічуваним memory використовуйте little."],
  ["a2_articles_gap_09", "She is", "automation engineer on our team.", ["an"], "Automation begins with a vowel sound, so use an.", "Automation починається з голосного звука, тому використайте an."],
  ["a2_articles_gap_10", "", "production environment requires approval.", ["The"], "Use the for the specific shared environment.", "Для конкретного спільного середовища використайте the."],
];

const comparisonGaps: GapSeed[] = [
  ["a2_compare_gap_01", "The new test suite is", "than the old one.", ["faster"], "Use the comparative form faster.", "Використайте порівняльну форму faster."],
  ["a2_compare_gap_02", "This is the", "release this month.", ["most stable"], "Use the superlative after the.", "Після the використайте найвищий ступінь."],
  ["a2_compare_gap_03", "The mobile build is not as", "as the web build.", ["reliable"], "Use the base adjective between as ... as.", "Між as ... as використовуйте базову форму прикметника."],
  ["a2_compare_gap_04", "The log file is too", "to upload by email.", ["large", "big"], "Too + adjective describes an excessive size.", "Too + прикметник описує надмірний розмір."],
  ["a2_compare_gap_05", "The report is clear", "for the client to understand.", ["enough"], "Place enough after an adjective.", "Enough ставиться після прикметника."],
  ["a2_compare_gap_06", "We do not have", "time to rerun every test.", ["enough"], "Place enough before the noun time.", "Перед іменником time поставте enough."],
  ["a2_compare_gap_07", "API tests are usually", "than end-to-end tests.", ["quicker", "faster"], "Use a comparative to contrast two test types.", "Для порівняння двох типів тестів використайте вищий ступінь."],
  ["a2_compare_gap_08", "This scenario is", "difficult than the previous one.", ["more"], "Long adjectives form the comparative with more.", "Довгі прикметники утворюють вищий ступінь із more."],
  ["a2_compare_gap_09", "The staging server is the", "environment today.", ["slowest"], "Use the superlative slowest.", "Використайте найвищий ступінь slowest."],
  ["a2_compare_gap_10", "The explanation was not detailed", ".", ["enough"], "Enough follows the adjective detailed.", "Enough ставиться після прикметника detailed."],
];

export const a2FormTopics: GrammarTopic[] = [
  {
    id: "a2_question_forms",
    level: "A2",
    title: { en: "Question forms for clarification", uk: "Питальні форми для уточнення" },
    summary: { en: "Ask clear questions about requirements, defects, and work processes.", uk: "Ставте чіткі питання про вимоги, дефекти та робочі процеси." },
    formula: "question word + auxiliary + subject + base verb",
    markers: ["what", "where", "when", "why", "how", "do", "does", "did"],
    examples: [
      { correct: "Why does the checkout fail?", translation: "Чому checkout не працює?" },
      { correct: "Who approved the release?", translation: "Хто погодив реліз?" },
    ],
    commonMistake: { incorrect: "Why the test fails?", correct: "Why does the test fail?" },
    exercises: questionGaps.map(gap),
  },
  {
    id: "a2_articles_quantifiers",
    level: "A2",
    title: { en: "Articles and quantifiers at work", uk: "Артиклі та кількісні слова в роботі" },
    summary: { en: "Refer to specific items and describe amounts accurately.", uk: "Точно називайте конкретні об’єкти та кількість." },
    formula: "a/an + singular · the + specific · some/any/much/many",
    markers: ["a", "an", "the", "some", "any", "much", "many", "few", "little"],
    examples: [
      { correct: "We found a defect. The defect blocks payment.", translation: "Ми знайшли дефект. Цей дефект блокує оплату." },
      { correct: "There isn't much time before release.", translation: "До релізу залишилося небагато часу." },
    ],
    commonMistake: { incorrect: "We need an information.", correct: "We need some information." },
    exercises: articleGaps.map(gap),
  },
  {
    id: "a2_comparatives_enough",
    level: "A2",
    title: { en: "Comparisons, too, and enough", uk: "Порівняння, too та enough" },
    summary: { en: "Compare tools, builds, and results and explain practical limits.", uk: "Порівнюйте інструменти, збірки та результати й пояснюйте обмеження." },
    formula: "-er / more · the -est / most · too + adjective · adjective + enough",
    markers: ["than", "as ... as", "the most", "too", "enough"],
    examples: [
      { correct: "The API suite is faster than the UI suite.", translation: "Набір API-тестів швидший за UI-тести." },
      { correct: "The report is detailed enough.", translation: "Звіт достатньо детальний." },
    ],
    commonMistake: { incorrect: "This run is more faster.", correct: "This run is faster." },
    exercises: comparisonGaps.map(gap),
  },
];

const questionCombines: CombineSeed[] = [
  ["a2_questions_combine_01", "a2_question_forms", ["The build failed.", "You want the reason."], ["Why did the build fail?"], "Use why + did + subject + base verb.", "Використайте why + did + підмет + базова форма."],
  ["a2_questions_combine_02", "a2_question_forms", ["The logs are stored somewhere.", "Ask for the location."], ["Where are the logs stored?"], "Move are before the subject.", "Поставте are перед підметом."],
  ["a2_questions_combine_03", "a2_question_forms", ["The tester runs regression tests.", "Ask how often."], ["How often does the tester run regression tests?"], "Use does with a singular subject.", "З підметом в однині використайте does."],
  ["a2_questions_combine_04", "a2_question_forms", ["Someone approved the hotfix.", "Ask about the person."], ["Who approved the hotfix?"], "Who is the subject; no auxiliary is needed.", "Who є підметом; допоміжне дієслово не потрібне."],
  ["a2_questions_combine_05", "a2_question_forms", ["The demo starts at a time.", "Ask for the time."], ["What time does the demo start?"], "Use does before the subject.", "Поставте does перед підметом."],
  ["a2_questions_combine_06", "a2_question_forms", ["The API is responding slowly.", "Ask for the reason."], ["Why is the API responding slowly?"], "Invert is and the subject.", "Поміняйте місцями is і підмет."],
  ["a2_questions_combine_07", "a2_question_forms", ["The team found several defects.", "Ask about the number."], ["How many defects did the team find?"], "Use did + base verb for the past question.", "Для питання в минулому використайте did + базова форма."],
  ["a2_questions_combine_08", "a2_question_forms", ["There is a backup.", "Confirm whether it exists."], ["Is there a backup?"], "Begin the question with Is there.", "Почніть питання з Is there."],
  ["a2_questions_combine_09", "a2_question_forms", ["The customer uses a browser.", "Ask which browser."], ["Which browser does the customer use?"], "Use does and the base verb use.", "Використайте does і базову форму use."],
  ["a2_questions_combine_10", "a2_question_forms", ["The outage started at some point.", "Ask when."], ["When did the outage start?"], "Use did for the completed past event.", "Для завершеної минулої події використайте did."],
];

const articleCombines: CombineSeed[] = [
  ["a2_articles_combine_01", "a2_articles_quantifiers", ["We found one defect.", "It was not known before."], ["We found a defect."], "Introduce one non-specific item with a.", "Введіть один неконкретний об’єкт через a."],
  ["a2_articles_combine_02", "a2_articles_quantifiers", ["We found a defect.", "That defect blocks login."], ["We found a defect, and the defect blocks login."], "Use the for the second reference.", "Для повторної згадки використайте the."],
  ["a2_articles_combine_03", "a2_articles_quantifiers", ["The ticket has no screenshots.", "State this with any."], ["There aren't any screenshots in the ticket."], "Use any in a negative sentence.", "У заперечному реченні використайте any."],
  ["a2_articles_combine_04", "a2_articles_quantifiers", ["Five tests failed.", "Ask about the number."], ["How many tests failed?"], "Use many with a countable plural noun.", "Зі злічуваним іменником у множині використайте many."],
  ["a2_articles_combine_05", "a2_articles_quantifiers", ["Time is limited.", "Ask about its amount."], ["How much time do we have?"], "Use much with uncountable time.", "З незлічуваним time використайте much."],
  ["a2_articles_combine_06", "a2_articles_quantifiers", ["The runner has a small amount of memory.", "It is still usable."], ["The runner has a little memory."], "A little means some usable amount.", "A little означає невелику, але наявну кількість."],
  ["a2_articles_combine_07", "a2_articles_quantifiers", ["Only three users reported it.", "Use a few."], ["A few users reported the issue."], "Use a few with countable users.", "Зі злічуваним users використайте a few."],
  ["a2_articles_combine_08", "a2_articles_quantifiers", ["She works in automation.", "She is an engineer."], ["She is an automation engineer."], "Use an before a vowel sound.", "Перед голосним звуком використайте an."],
  ["a2_articles_combine_09", "a2_articles_quantifiers", ["Production is a specific shared environment.", "It needs approval."], ["The production environment needs approval."], "Use the for the specific environment.", "Для конкретного середовища використайте the."],
  ["a2_articles_combine_10", "a2_articles_quantifiers", ["We received information.", "The amount is not specified."], ["We received some information."], "Use some with uncountable information.", "З незлічуваним information використайте some."],
];

const comparisonCombines: CombineSeed[] = [
  ["a2_compare_combine_01", "a2_comparatives_enough", ["The new suite takes 10 minutes.", "The old suite takes 20 minutes."], ["The new suite is faster than the old suite.", "The new suite is faster than the old one."], "Use faster than to compare duration.", "Для порівняння тривалості використайте faster than."],
  ["a2_compare_combine_02", "a2_comparatives_enough", ["No other build is as stable.", "This build is number one."], ["This is the most stable build."], "Use the superlative most stable.", "Використайте найвищий ступінь most stable."],
  ["a2_compare_combine_03", "a2_comparatives_enough", ["The two reports have equal clarity."], ["This report is as clear as the other one."], "Use as + adjective + as.", "Використайте as + прикметник + as."],
  ["a2_compare_combine_04", "a2_comparatives_enough", ["The file is 40 MB.", "Email accepts 20 MB."], ["The file is too large to send by email."], "Use too large to explain the limit.", "Для пояснення обмеження використайте too large."],
  ["a2_compare_combine_05", "a2_comparatives_enough", ["The report is clear.", "The client can understand it."], ["The report is clear enough for the client to understand."], "Place enough after clear.", "Поставте enough після clear."],
  ["a2_compare_combine_06", "a2_comparatives_enough", ["We have little time.", "We cannot rerun all tests."], ["We do not have enough time to rerun all tests."], "Use enough before the noun time.", "Поставте enough перед іменником time."],
  ["a2_compare_combine_07", "a2_comparatives_enough", ["API tests are quick.", "UI tests are slower."], ["API tests are quicker than UI tests.", "API tests are faster than UI tests."], "Use a comparative with than.", "Використайте вищий ступінь із than."],
  ["a2_compare_combine_08", "a2_comparatives_enough", ["This scenario is difficult.", "The previous scenario was easier."], ["This scenario is more difficult than the previous one."], "Use more with the long adjective difficult.", "З довгим прикметником difficult використайте more."],
  ["a2_compare_combine_09", "a2_comparatives_enough", ["Every environment is slow today.", "Staging is number one for slowness."], ["Staging is the slowest environment today."], "Use the superlative slowest.", "Використайте найвищий ступінь slowest."],
  ["a2_compare_combine_10", "a2_comparatives_enough", ["The explanation lacks detail.", "The developer cannot act on it."], ["The explanation is not detailed enough for the developer to act on."], "Place enough after detailed.", "Поставте enough після detailed."],
];

export const a2FormCombiningExercises: GrammarSentenceCombiningExercise[] = [
  ...questionCombines.map(combine),
  ...articleCombines.map(combine),
  ...comparisonCombines.map(combine),
];

const questionProofs: ProofSeed[] = [
  ["a2_questions_proof_01", "a2_question_forms", ["Why ", "the build failed", " last night?"], 1, ["did the build fail"], "Use did + subject + base verb.", "Використайте did + підмет + базова форма."],
  ["a2_questions_proof_02", "a2_question_forms", ["Where ", "the logs are stored", "?"], 1, ["are the logs stored"], "Invert are and the subject.", "Поміняйте місцями are і підмет."],
  ["a2_questions_proof_03", "a2_question_forms", ["How often ", "does she runs", " regression tests?"], 1, ["does she run"], "Use the base verb after does.", "Після does використовуйте базову форму."],
  ["a2_questions_proof_04", "a2_question_forms", ["Who ", "did approve", " the hotfix?"], 1, ["approved"], "Who is the subject; remove did.", "Who є підметом; приберіть did."],
  ["a2_questions_proof_05", "a2_question_forms", ["What time ", "do the demo start", "?"], 1, ["does the demo start"], "Demo is singular, so use does.", "Demo — однина, тому використайте does."],
  ["a2_questions_proof_06", "a2_question_forms", ["Why ", "the API is returning", " a 500 error?"], 1, ["is the API returning"], "Move is before the subject.", "Поставте is перед підметом."],
  ["a2_questions_proof_07", "a2_question_forms", ["How many defects ", "the team found", "?"], 1, ["did the team find"], "Use did + base verb for a past question.", "Для минулого питання використайте did + базова форма."],
  ["a2_questions_proof_08", "a2_question_forms", ["", "There is", " a rollback plan?"], 1, ["Is there"], "Invert is and there.", "Поміняйте місцями is і there."],
  ["a2_questions_proof_09", "a2_question_forms", ["Which browser ", "does the customer uses", "?"], 1, ["does the customer use"], "Keep use in the base form after does.", "Після does залиште use у базовій формі."],
  ["a2_questions_proof_10", "a2_question_forms", ["When ", "the outage did start", "?"], 1, ["did the outage start"], "Place did before the subject.", "Поставте did перед підметом."],
];

const articleProofs: ProofSeed[] = [
  ["a2_articles_proof_01", "a2_articles_quantifiers", ["We found ", "an critical defect", " in checkout."], 1, ["a critical defect"], "Critical begins with a consonant sound.", "Critical починається з приголосного звука."],
  ["a2_articles_proof_02", "a2_articles_quantifiers", ["We found a defect. ", "A defect", " blocks payment."], 1, ["The defect"], "Use the for the second reference.", "Для повторної згадки використайте the."],
  ["a2_articles_proof_03", "a2_articles_quantifiers", ["We need ", "an information", " about the request."], 1, ["some information", "information"], "Information is uncountable.", "Information — незлічуване."],
  ["a2_articles_proof_04", "a2_articles_quantifiers", ["There aren't ", "some screenshots", " in the ticket."], 1, ["any screenshots"], "Use any in negatives.", "У запереченнях використовуйте any."],
  ["a2_articles_proof_05", "a2_articles_quantifiers", ["How ", "much test cases", " failed?"], 1, ["many test cases"], "Test cases are countable.", "Test cases — злічувані."],
  ["a2_articles_proof_06", "a2_articles_quantifiers", ["How ", "many time", " do we have?"], 1, ["much time"], "Time is uncountable.", "Time — незлічуване."],
  ["a2_articles_proof_07", "a2_articles_quantifiers", ["Only ", "a little users", " reported it."], 1, ["a few users"], "Use a few with countable users.", "Зі злічуваним users використайте a few."],
  ["a2_articles_proof_08", "a2_articles_quantifiers", ["The runner has ", "few memory", " available."], 1, ["little memory"], "Use little with uncountable memory.", "З незлічуваним memory використайте little."],
  ["a2_articles_proof_09", "a2_articles_quantifiers", ["She is ", "a automation engineer", "."], 1, ["an automation engineer"], "Use an before a vowel sound.", "Перед голосним звуком використайте an."],
  ["a2_articles_proof_10", "a2_articles_quantifiers", ["", "Production environment", " requires approval."], 1, ["The production environment"], "Use the for the shared specific environment.", "Для конкретного спільного середовища використайте the."],
];

const comparisonProofs: ProofSeed[] = [
  ["a2_compare_proof_01", "a2_comparatives_enough", ["The new suite is ", "more faster", " than the old one."], 1, ["faster"], "Do not combine more with -er.", "Не поєднуйте more із закінченням -er."],
  ["a2_compare_proof_02", "a2_comparatives_enough", ["This is ", "most stable build", " this month."], 1, ["the most stable build"], "A superlative normally needs the.", "Найвищий ступінь зазвичай потребує the."],
  ["a2_compare_proof_03", "a2_comparatives_enough", ["The mobile build is not ", "as reliable than", " the web build."], 1, ["as reliable as"], "Use as ... as for equality.", "Для рівності використовуйте as ... as."],
  ["a2_compare_proof_04", "a2_comparatives_enough", ["The file is ", "too much large", " to email."], 1, ["too large"], "Use too directly before an adjective.", "Too ставиться безпосередньо перед прикметником."],
  ["a2_compare_proof_05", "a2_comparatives_enough", ["The report is ", "enough clear", " for the client."], 1, ["clear enough"], "Enough follows an adjective.", "Enough ставиться після прикметника."],
  ["a2_compare_proof_06", "a2_comparatives_enough", ["We do not have ", "time enough", " to rerun the suite."], 1, ["enough time"], "Enough comes before a noun.", "Enough ставиться перед іменником."],
  ["a2_compare_proof_07", "a2_comparatives_enough", ["API tests are ", "more quick", " than UI tests."], 1, ["quicker", "faster"], "Use the -er comparative for quick.", "Для quick використайте форму з -er."],
  ["a2_compare_proof_08", "a2_comparatives_enough", ["This scenario is ", "difficulter", " than the previous one."], 1, ["more difficult"], "Use more with a long adjective.", "З довгим прикметником використайте more."],
  ["a2_compare_proof_09", "a2_comparatives_enough", ["Staging is ", "the most slow", " environment today."], 1, ["the slowest"], "The superlative of slow is slowest.", "Найвищий ступінь slow — slowest."],
  ["a2_compare_proof_10", "a2_comparatives_enough", ["The explanation is not ", "enough detailed", "."], 1, ["detailed enough"], "Enough follows the adjective.", "Enough ставиться після прикметника."],
];

export const a2FormProofreaderExercises: GrammarProofreaderExercise[] = [
  ...questionProofs.map(proof),
  ...articleProofs.map(proof),
  ...comparisonProofs.map(proof),
];
