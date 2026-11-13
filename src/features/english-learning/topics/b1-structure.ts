import type {
  GrammarGapFillExercise,
  GrammarProofreaderExercise,
  GrammarSentenceCombiningExercise,
  GrammarTopic,
} from "../grammar";

type GapSeed = [string, string, string, string[], string, string];
type CombineSeed = [string, string, string[], string[], string, string];
type ProofSeed = [string, string, string[], string[], string, string];

const gap = ([id, before, after, answers, en, uk]: GapSeed): GrammarGapFillExercise => ({
  id,
  type: "gap_fill",
  prompt: { en: "Complete the sentence with the target structure.", uk: "Доповніть речення цільовою конструкцією." },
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
  prompt: { en: "Combine the ideas into one accurate sentence.", uk: "Об’єднайте думки в одне граматично точне речення." },
  sourceSentences,
  answers,
  hint: { en, uk },
  explanation: { en, uk },
});

const proof = ([id, topicId, segments, answers, en, uk]: ProofSeed): GrammarProofreaderExercise => ({
  id,
  topicId,
  type: "proofreader",
  prompt: { en: "Select the incorrect fragment, then rewrite only that fragment.", uk: "Виберіть помилковий фрагмент і перепишіть лише його." },
  segments,
  errorSegmentIndex: 1,
  answers,
  hint: { en, uk },
  explanation: { en, uk },
});

const gerundGaps: GapSeed[] = [
  ["b1_gerund_gap_01", "The team decided", "the release after the smoke test.", ["to postpone"], "Decide is followed by to + infinitive.", "Після decide використовуйте to + інфінітив."],
  ["b1_gerund_gap_02", "I enjoy", "complex test scenarios.", ["designing"], "Enjoy is followed by an -ing form.", "Після enjoy використовуйте форму на -ing."],
  ["b1_gerund_gap_03", "We need", "the client about the outage.", ["to inform"], "Need is followed by to + infinitive here.", "У цьому значенні після need використовуйте to + інфінітив."],
  ["b1_gerund_gap_04", "She avoided", "an unverified fix.", ["deploying"], "Avoid takes a gerund, not an infinitive.", "Після avoid потрібен герундій, а не інфінітив."],
  ["b1_gerund_gap_05", "The manager asked us", "the risk assessment.", ["to update"], "Ask someone is followed by to + infinitive.", "Після ask + someone використовуйте to + інфінітив."],
  ["b1_gerund_gap_06", "Before", "the ticket, reproduce the defect.", ["closing"], "After before, use an -ing form for an action.", "Після before для дії використовуйте форму на -ing."],
  ["b1_gerund_gap_07", "They agreed", "a rollback plan.", ["to prepare"], "Agree is followed by to + infinitive.", "Після agree використовуйте to + інфінітив."],
  ["b1_gerund_gap_08", "I suggest", "the logs before changing code.", ["checking"], "Suggest is followed by a gerund.", "Після suggest використовуйте герундій."],
  ["b1_gerund_gap_09", "The analyst learned", "SQL queries efficiently.", ["to write"], "Learn can introduce a new skill with to + infinitive.", "Для нової навички після learn можливий to + інфінітив."],
  ["b1_gerund_gap_10", "We finished", "the regression suite at noon.", ["running"], "Finish is followed by an -ing form.", "Після finish використовуйте форму на -ing."],
];

const relativeGaps: GapSeed[] = [
  ["b1_relative_gap_01", "The engineer", "wrote the test is on leave today.", ["who"], "Use who for a person who is the subject.", "Для людини в ролі підмета використовуйте who."],
  ["b1_relative_gap_02", "The defect", "we found blocks payment.", ["that", "which"], "Use that or which for a thing in a defining clause.", "Для предмета у визначальному підрядному використовуйте that або which."],
  ["b1_relative_gap_03", "This is the environment", "the failure occurs.", ["where", "in which"], "Use where for a place or environment.", "Для місця або середовища використовуйте where."],
  ["b1_relative_gap_04", "The release", "was cancelled had a critical blocker.", ["that", "which"], "The clause identifies a release, so use that or which.", "Підрядна частина уточнює реліз, тому використовуйте that або which."],
  ["b1_relative_gap_05", "The colleague", "I interviewed leads the mobile team.", ["who", "whom", "that"], "The person is the object of interviewed.", "Ця людина є додатком після interviewed."],
  ["b1_relative_gap_06", "Friday is the day", "we deploy to production.", ["when", "on which"], "Use when for a time reference.", "Для позначення часу використовуйте when."],
  ["b1_relative_gap_07", "The tool", "generates reports is open source.", ["that", "which"], "Use a relative pronoun for the tool as subject.", "Для інструмента в ролі підмета використовуйте відносний займенник."],
  ["b1_relative_gap_08", "The client", "feedback changed the priority joined the call.", ["whose"], "Use whose to show possession.", "Для належності використовуйте whose."],
  ["b1_relative_gap_09", "The dashboard", "we use for alerts was redesigned.", ["that", "which"], "The dashboard is the object in the relative clause.", "Dashboard є додатком у підрядній частині."],
  ["b1_relative_gap_10", "The reason", "the test failed is now clear.", ["why", "that"], "Use why to introduce a reason.", "Для введення причини використовуйте why."],
];

const futureGaps: GapSeed[] = [
  ["b1_future_gap_01", "This time tomorrow, we", "the final regression suite.", ["will be running"], "Use Future Continuous for an action in progress at a future time.", "Для дії в процесі у певний майбутній момент використовуйте Future Continuous."],
  ["b1_future_gap_02", "By Friday, the team", "the migration.", ["will have completed"], "Use will have + V3 for a result finished before a future deadline.", "Для результату до майбутнього дедлайну використовуйте will have + V3."],
  ["b1_future_gap_03", "At 10 a.m., I", "the client through the findings.", ["will be taking"], "Use will be + -ing for a planned activity in progress.", "Для запланованої дії в процесі використовуйте will be + -ing."],
  ["b1_future_gap_04", "By the end of the sprint, we", "all high-priority defects.", ["will have fixed"], "The sprint end is a future completion point.", "Кінець спринту є точкою завершення в майбутньому."],
  ["b1_future_gap_05", "Please do not call at eight; I", "the incident review.", ["will be leading"], "Future Continuous describes an activity underway at that time.", "Future Continuous описує дію, що триватиме в цей час."],
  ["b1_future_gap_06", "When you arrive, the deployment", ".", ["will have started"], "Use Future Perfect for something already begun before arrival.", "Для дії, що вже почнеться до прибуття, використовуйте Future Perfect."],
  ["b1_future_gap_07", "By next month, she", "the new monitoring tool.", ["will have learned"], "Use will have learned for a completed future achievement.", "Для завершеного майбутнього досягнення використовуйте will have learned."],
  ["b1_future_gap_08", "At this stage next week, they", "performance data.", ["will be analysing", "will be analyzing"], "Use Future Continuous for work happening then.", "Для роботи, яка триватиме тоді, використовуйте Future Continuous."],
  ["b1_future_gap_09", "By the time of the demo, we", "the prototype.", ["will have tested"], "By the time signals completion before a future event.", "By the time вказує на завершення до майбутньої події."],
  ["b1_future_gap_10", "This evening, our on-call engineer", "the alerts.", ["will be monitoring"], "Use Future Continuous for a temporary future duty.", "Для тимчасового майбутнього обов’язку використовуйте Future Continuous."],
];

const linkerGaps: GapSeed[] = [
  ["b1_link_gap_01", "The test failed", "a missing environment variable.", ["because of", "due to"], "Use because of or due to before a noun phrase.", "Перед іменниковою групою використовуйте because of або due to."],
  ["b1_link_gap_02", "We added retries", "reduce intermittent failures.", ["to"], "Use to + infinitive to express purpose.", "Для вираження мети використовуйте to + інфінітив."],
  ["b1_link_gap_03", "The logs were incomplete;", ", we could not confirm the root cause.", ["therefore", "as a result"], "Use a result linker after a semicolon.", "Після крапки з комою використовуйте зв’язку наслідку."],
  ["b1_link_gap_04", "The team delayed the rollout", "the API was stable.", ["until"], "Until introduces the point when the next action can happen.", "Until вводить момент, після якого дія можлива."],
  ["b1_link_gap_05", "We reviewed the change twice", "avoid a regression.", ["in order to", "to"], "Use in order to + infinitive for a deliberate purpose.", "Для усвідомленої мети використовуйте in order to + інфінітив."],
  ["b1_link_gap_06", "The ticket was reopened", "new evidence appeared.", ["because"], "Use because before a full clause.", "Перед повним підрядним реченням використовуйте because."],
  ["b1_link_gap_07", "The service was overloaded,", "the team enabled rate limiting.", ["so"], "Use so to introduce a direct result.", "Для прямого наслідку використовуйте so."],
  ["b1_link_gap_08", "We kept the old endpoint", "existing clients could migrate safely.", ["so that"], "Use so that + clause for purpose.", "Для мети з підрядним реченням використовуйте so that."],
  ["b1_link_gap_09", "The team documented the workaround", "future incidents would be faster to resolve.", ["so that"], "Use so that when the purpose has a subject and modal verb.", "Коли мета має підмет і модальне дієслово, використовуйте so that."],
  ["b1_link_gap_10", "The deployment was paused", "the security scan finished.", ["until"], "Until connects an action with its required endpoint.", "Until поєднує дію з необхідною точкою завершення."],
];

export const b1StructureTopics: GrammarTopic[] = [
  {
    id: "b1_gerunds_infinitives", level: "B1",
    title: { en: "Gerunds and infinitives for decisions", uk: "Герундій та інфінітив для рішень" },
    summary: { en: "Choose accurate verb patterns when describing actions, plans, and recommendations.", uk: "Точно обирайте дієслівні моделі для дій, планів і рекомендацій." },
    formula: "verb + V-ing · verb + to + V1", markers: ["decide to", "avoid -ing", "suggest -ing", "need to"],
    examples: [{ correct: "We decided to postpone the release.", translation: "Ми вирішили відкласти реліз." }, { correct: "She avoids deploying unverified fixes.", translation: "Вона уникає розгортання неперевірених виправлень." }],
    commonMistake: { incorrect: "We decided postponing the release.", correct: "We decided to postpone the release." }, exercises: gerundGaps.map(gap),
  },
  {
    id: "b1_relative_clauses", level: "B1",
    title: { en: "Relative clauses for precise descriptions", uk: "Відносні підрядні для точних описів" },
    summary: { en: "Add essential detail about people, tools, places, and reasons.", uk: "Додавайте важливі деталі про людей, інструменти, місця та причини." },
    formula: "who / which / that / where / when / whose", markers: ["who", "which", "that", "where", "whose"],
    examples: [{ correct: "The tool that generates reports is open source.", translation: "Інструмент, який створює звіти, має відкритий код." }, { correct: "The engineer who wrote the test is on leave.", translation: "Інженер, який написав тест, у відпустці." }],
    commonMistake: { incorrect: "The engineer which wrote the test.", correct: "The engineer who wrote the test." }, exercises: relativeGaps.map(gap),
  },
  {
    id: "b1_future_continuous_perfect", level: "B1",
    title: { en: "Future Continuous and Future Perfect", uk: "Future Continuous та Future Perfect" },
    summary: { en: "Describe work in progress at a future time and results finished by a deadline.", uk: "Описуйте процес у майбутній момент і результати, завершені до дедлайну." },
    formula: "will be + V-ing · will have + V3", markers: ["this time tomorrow", "by Friday", "by the time", "at 10 a.m."],
    examples: [{ correct: "At 10 a.m., we will be reviewing the findings.", translation: "О 10:00 ми будемо переглядати висновки." }, { correct: "By Friday, we will have completed the migration.", translation: "До п’ятниці ми завершимо міграцію." }],
    commonMistake: { incorrect: "By Friday, we will complete the migration.", correct: "By Friday, we will have completed the migration." }, exercises: futureGaps.map(gap),
  },
  {
    id: "b1_linking_reason_result", level: "B1",
    title: { en: "Linking reason, result, and purpose", uk: "Зв’язок причини, наслідку та мети" },
    summary: { en: "Explain why actions happened, what followed, and what a team intended.", uk: "Пояснюйте причини дій, наслідки та наміри команди." },
    formula: "because + clause · because of + noun · so / therefore · to / so that", markers: ["because", "because of", "so", "therefore", "to", "so that"],
    examples: [{ correct: "We added retries to reduce intermittent failures.", translation: "Ми додали повторні спроби, щоб зменшити нестабільні збої." }, { correct: "The service was overloaded, so we enabled rate limiting.", translation: "Сервіс був перевантажений, тому ми ввімкнули обмеження швидкості." }],
    commonMistake: { incorrect: "The test failed because of the variable was missing.", correct: "The test failed because the variable was missing." }, exercises: linkerGaps.map(gap),
  },
];

const combines: CombineSeed[] = [
  ["b1_gerund_combine_01", "b1_gerunds_infinitives", ["We decided to postpone the release.", "The smoke test failed."], ["We decided to postpone the release because the smoke test failed."], "Keep decide + to + infinitive.", "Збережіть decide + to + інфінітив."],
  ["b1_gerund_combine_02", "b1_gerunds_infinitives", ["She enjoys designing tests.", "She works with complex flows."], ["She enjoys designing tests for complex flows."], "Use enjoy + -ing.", "Після enjoy використовуйте -ing."],
  ["b1_gerund_combine_03", "b1_gerunds_infinitives", ["We need to inform the client.", "The outage affects checkout."], ["We need to inform the client that the outage affects checkout."], "Need takes to + infinitive.", "Після need використовуйте to + інфінітив."],
  ["b1_gerund_combine_04", "b1_gerunds_infinitives", ["The team avoided deploying the fix.", "The fix was unverified."], ["The team avoided deploying the unverified fix."], "Avoid takes an -ing form.", "Після avoid використовуйте форму на -ing."],
  ["b1_gerund_combine_05", "b1_gerunds_infinitives", ["The manager asked us to update the assessment.", "The risk changed."], ["The manager asked us to update the assessment because the risk changed."], "Ask someone to do something.", "Використовуйте ask someone to do something."],
  ["b1_gerund_combine_06", "b1_gerunds_infinitives", ["Reproduce the defect.", "Close the ticket after that."], ["Reproduce the defect before closing the ticket."], "Use before + -ing.", "Використовуйте before + -ing."],
  ["b1_gerund_combine_07", "b1_gerunds_infinitives", ["They agreed to prepare a rollback plan.", "The release was risky."], ["They agreed to prepare a rollback plan because the release was risky."], "Agree takes to + infinitive.", "Після agree використовуйте to + інфінітив."],
  ["b1_gerund_combine_08", "b1_gerunds_infinitives", ["I suggest checking the logs.", "Do this before changing code."], ["I suggest checking the logs before changing code."], "Suggest takes an -ing form.", "Після suggest використовуйте -ing."],
  ["b1_gerund_combine_09", "b1_gerunds_infinitives", ["She learned to write SQL queries.", "This helped her investigate faster."], ["She learned to write SQL queries to investigate faster."], "Use learn + to + infinitive for a skill.", "Для навички використовуйте learn + to + інфінітив."],
  ["b1_gerund_combine_10", "b1_gerunds_infinitives", ["We finished running the suite.", "It was noon."], ["We finished running the suite at noon."], "Finish takes an -ing form.", "Після finish використовуйте -ing."],
  ["b1_relative_combine_01", "b1_relative_clauses", ["The engineer is on leave.", "She wrote the test."], ["The engineer who wrote the test is on leave."], "Use who for a person as subject.", "Для людини в ролі підмета використовуйте who."],
  ["b1_relative_combine_02", "b1_relative_clauses", ["The defect blocks payment.", "We found it yesterday."], ["The defect that we found yesterday blocks payment."], "Use that or which for a thing.", "Для предмета використовуйте that або which."],
  ["b1_relative_combine_03", "b1_relative_clauses", ["This is the environment.", "The failure occurs there."], ["This is the environment where the failure occurs."], "Use where for an environment.", "Для середовища використовуйте where."],
  ["b1_relative_combine_04", "b1_relative_clauses", ["The release had a critical blocker.", "It was cancelled."], ["The release that had a critical blocker was cancelled."], "Use that to identify the release.", "Для уточнення релізу використовуйте that."],
  ["b1_relative_combine_05", "b1_relative_clauses", ["The colleague leads mobile.", "I interviewed her."], ["The colleague whom I interviewed leads the mobile team."], "The person is the object of interviewed.", "Людина є додатком після interviewed."],
  ["b1_relative_combine_06", "b1_relative_clauses", ["Friday is the day.", "We deploy then."], ["Friday is the day when we deploy."], "Use when for a time reference.", "Для часу використовуйте when."],
  ["b1_relative_combine_07", "b1_relative_clauses", ["The tool is open source.", "It generates reports."], ["The tool that generates reports is open source."], "Use that for the tool as subject.", "Для інструмента як підмета використовуйте that."],
  ["b1_relative_combine_08", "b1_relative_clauses", ["The client joined the call.", "Their feedback changed priority."], ["The client whose feedback changed the priority joined the call."], "Use whose to show possession.", "Для належності використовуйте whose."],
  ["b1_relative_combine_09", "b1_relative_clauses", ["The dashboard was redesigned.", "We use it for alerts."], ["The dashboard that we use for alerts was redesigned."], "The dashboard is an object in the clause.", "Dashboard є додатком у підрядній частині."],
  ["b1_relative_combine_10", "b1_relative_clauses", ["The reason is clear.", "The test failed for this reason."], ["The reason why the test failed is clear."], "Use why after reason.", "Після reason використовуйте why."],
  ["b1_future_combine_01", "b1_future_continuous_perfect", ["We will run the final suite.", "This time tomorrow."], ["This time tomorrow, we will be running the final suite."], "Use Future Continuous for an activity in progress then.", "Для дії в процесі тоді використовуйте Future Continuous."],
  ["b1_future_combine_02", "b1_future_continuous_perfect", ["The team will complete the migration.", "By Friday."], ["By Friday, the team will have completed the migration."], "Use Future Perfect before a deadline.", "До дедлайну використовуйте Future Perfect."],
  ["b1_future_combine_03", "b1_future_continuous_perfect", ["I will take the client through findings.", "At 10 a.m."], ["At 10 a.m., I will be taking the client through the findings."], "Use will be + -ing for work underway then.", "Для дії, що триватиме тоді, використовуйте will be + -ing."],
  ["b1_future_combine_04", "b1_future_continuous_perfect", ["We will fix all high-priority defects.", "By the sprint end."], ["By the end of the sprint, we will have fixed all high-priority defects."], "Use will have + V3 for a finished future result.", "Для завершеного майбутнього результату використовуйте will have + V3."],
  ["b1_future_combine_05", "b1_future_continuous_perfect", ["Do not call at eight.", "I will lead the review."], ["Please do not call at eight; I will be leading the incident review."], "Future Continuous makes the scheduled activity clear.", "Future Continuous чітко показує заплановану дію."],
  ["b1_future_combine_06", "b1_future_continuous_perfect", ["The deployment will start.", "You will arrive after that."], ["When you arrive, the deployment will have started."], "Use Future Perfect for the earlier future action.", "Для ранішої майбутньої дії використовуйте Future Perfect."],
  ["b1_future_combine_07", "b1_future_continuous_perfect", ["She will learn the tool.", "By next month."], ["By next month, she will have learned the new monitoring tool."], "Use Future Perfect with by next month.", "З by next month використовуйте Future Perfect."],
  ["b1_future_combine_08", "b1_future_continuous_perfect", ["They will analyse data.", "At this stage next week."], ["At this stage next week, they will be analysing performance data."], "Use Future Continuous for an ongoing future task.", "Для тривалої майбутньої задачі використовуйте Future Continuous."],
  ["b1_future_combine_09", "b1_future_continuous_perfect", ["We will test the prototype.", "Before the demo."], ["By the time of the demo, we will have tested the prototype."], "By the time needs Future Perfect for prior completion.", "З by the time для попереднього завершення потрібен Future Perfect."],
  ["b1_future_combine_10", "b1_future_continuous_perfect", ["The on-call engineer will monitor alerts.", "This evening."], ["This evening, the on-call engineer will be monitoring the alerts."], "Use Future Continuous for a temporary duty.", "Для тимчасового обов’язку використовуйте Future Continuous."],
  ["b1_link_combine_01", "b1_linking_reason_result", ["The test failed.", "An environment variable was missing."], ["The test failed because an environment variable was missing."], "Use because before a full clause.", "Перед повним реченням використовуйте because."],
  ["b1_link_combine_02", "b1_linking_reason_result", ["We added retries.", "We wanted to reduce failures."], ["We added retries to reduce intermittent failures."], "Use to + infinitive for purpose.", "Для мети використовуйте to + інфінітив."],
  ["b1_link_combine_03", "b1_linking_reason_result", ["The logs were incomplete.", "We could not confirm the cause."], ["The logs were incomplete; therefore, we could not confirm the root cause."], "Use therefore for a formal result.", "Для формального наслідку використовуйте therefore."],
  ["b1_link_combine_04", "b1_linking_reason_result", ["The team delayed the rollout.", "The API became stable."], ["The team delayed the rollout until the API was stable."], "Use until for the required endpoint.", "Для необхідної точки завершення використовуйте until."],
  ["b1_link_combine_05", "b1_linking_reason_result", ["We reviewed the change twice.", "We wanted to avoid regression."], ["We reviewed the change twice in order to avoid a regression."], "Use in order to + infinitive for purpose.", "Для мети використовуйте in order to + інфінітив."],
  ["b1_link_combine_06", "b1_linking_reason_result", ["The ticket was reopened.", "New evidence appeared."], ["The ticket was reopened because new evidence appeared."], "Because connects a reason clause.", "Because поєднує речення з причиною."],
  ["b1_link_combine_07", "b1_linking_reason_result", ["The service was overloaded.", "We enabled rate limiting."], ["The service was overloaded, so we enabled rate limiting."], "Use so for a consequence.", "Для наслідку використовуйте so."],
  ["b1_link_combine_08", "b1_linking_reason_result", ["We kept the old endpoint.", "Clients could migrate safely."], ["We kept the old endpoint so that existing clients could migrate safely."], "Use so that + clause for purpose.", "Для мети з підрядним реченням використовуйте so that."],
  ["b1_link_combine_09", "b1_linking_reason_result", ["The team documented the workaround.", "Future incidents would be faster to resolve."], ["The team documented the workaround so that future incidents would be faster to resolve."], "Keep a full clause after so that.", "Після so that залишайте повне речення."],
  ["b1_link_combine_10", "b1_linking_reason_result", ["The deployment was paused.", "The security scan finished."], ["The deployment was paused until the security scan finished."], "Until joins an action to its endpoint.", "Until поєднує дію з її завершенням."],
];

export const b1StructureSentenceCombiningExercises = combines.map(combine);

const proofs: ProofSeed[] = [
  ["b1_gerund_proof_01", "b1_gerunds_infinitives", ["We decided ", "postponing", " the release after the smoke test."], ["to postpone"], "Decide takes to + infinitive.", "Після decide використовуйте to + інфінітив."],
  ["b1_gerund_proof_02", "b1_gerunds_infinitives", ["I enjoy ", "to design", " complex test scenarios."], ["designing"], "Enjoy takes an -ing form.", "Після enjoy використовуйте -ing."],
  ["b1_gerund_proof_03", "b1_gerunds_infinitives", ["She avoided ", "to deploy", " an unverified fix."], ["deploying"], "Avoid takes a gerund.", "Після avoid використовуйте герундій."],
  ["b1_gerund_proof_04", "b1_gerunds_infinitives", ["The manager asked us ", "updating", " the assessment."], ["to update"], "Ask someone to do something.", "Використовуйте ask someone to do something."],
  ["b1_gerund_proof_05", "b1_gerunds_infinitives", ["Before ", "to close", " the ticket, reproduce the defect."], ["closing"], "Use before + -ing.", "Використовуйте before + -ing."],
  ["b1_gerund_proof_06", "b1_gerunds_infinitives", ["They agreed ", "preparing", " a rollback plan."], ["to prepare"], "Agree takes to + infinitive.", "Після agree використовуйте to + інфінітив."],
  ["b1_gerund_proof_07", "b1_gerunds_infinitives", ["I suggest ", "to check", " the logs first."], ["checking"], "Suggest takes a gerund.", "Після suggest використовуйте герундій."],
  ["b1_gerund_proof_08", "b1_gerunds_infinitives", ["She learned ", "writing", " SQL queries efficiently."], ["to write"], "Learn a new skill with to + infinitive.", "Нову навичку після learn передавайте через to + інфінітив."],
  ["b1_gerund_proof_09", "b1_gerunds_infinitives", ["We finished ", "to run", " the regression suite."], ["running"], "Finish takes an -ing form.", "Після finish використовуйте -ing."],
  ["b1_gerund_proof_10", "b1_gerunds_infinitives", ["The team needs ", "documenting", " the change."], ["to document"], "Need takes to + infinitive here.", "У цьому значенні після need використовуйте to + інфінітив."],
  ["b1_relative_proof_01", "b1_relative_clauses", ["The engineer ", "which", " wrote the test is on leave."], ["who"], "Use who for people.", "Для людей використовуйте who."],
  ["b1_relative_proof_02", "b1_relative_clauses", ["The defect ", "who", " we found blocks payment."], ["that", "which"], "Use that or which for things.", "Для предметів використовуйте that або which."],
  ["b1_relative_proof_03", "b1_relative_clauses", ["This is the environment ", "which", " the failure occurs."], ["where", "in which"], "Use where for a place.", "Для місця використовуйте where."],
  ["b1_relative_proof_04", "b1_relative_clauses", ["The colleague ", "which", " I interviewed leads mobile."], ["who", "whom", "that"], "The relative pronoun refers to a person.", "Відносний займенник вказує на людину."],
  ["b1_relative_proof_05", "b1_relative_clauses", ["Friday is the day ", "where", " we deploy."], ["when", "on which"], "Use when for time.", "Для часу використовуйте when."],
  ["b1_relative_proof_06", "b1_relative_clauses", ["The client ", "who's", " feedback changed priority joined."], ["whose"], "Use whose, not who's, for possession.", "Для належності використовуйте whose, а не who's."],
  ["b1_relative_proof_07", "b1_relative_clauses", ["The dashboard ", "who", " we use for alerts was redesigned."], ["that", "which"], "A dashboard is a thing.", "Dashboard — це предмет."],
  ["b1_relative_proof_08", "b1_relative_clauses", ["The reason ", "where", " the test failed is clear."], ["why", "that"], "Use why after reason.", "Після reason використовуйте why."],
  ["b1_relative_proof_09", "b1_relative_clauses", ["The tool ", "whose", " generates reports is open source."], ["that", "which"], "The tool is the subject, not a possessor.", "Інструмент є підметом, а не власником."],
  ["b1_relative_proof_10", "b1_relative_clauses", ["The release ", "who", " had a blocker was cancelled."], ["that", "which"], "Use that or which for a release.", "Для релізу використовуйте that або which."],
  ["b1_future_proof_01", "b1_future_continuous_perfect", ["This time tomorrow, we ", "will run", " the final suite."], ["will be running"], "Use Future Continuous for an action in progress then.", "Для дії в процесі тоді використовуйте Future Continuous."],
  ["b1_future_proof_02", "b1_future_continuous_perfect", ["By Friday, the team ", "will complete", " the migration."], ["will have completed"], "Use Future Perfect before a deadline.", "До дедлайну використовуйте Future Perfect."],
  ["b1_future_proof_03", "b1_future_continuous_perfect", ["At 10 a.m., I ", "will take", " the client through findings."], ["will be taking"], "Use will be + -ing for activity in progress.", "Для дії в процесі використовуйте will be + -ing."],
  ["b1_future_proof_04", "b1_future_continuous_perfect", ["By sprint end, we ", "will fix", " all high-priority defects."], ["will have fixed"], "Use Future Perfect for completed work by then.", "Для завершеної до того часу роботи використовуйте Future Perfect."],
  ["b1_future_proof_05", "b1_future_continuous_perfect", ["Please do not call at eight; I ", "will lead", " the review."], ["will be leading"], "Future Continuous marks the scheduled action.", "Future Continuous позначає заплановану дію."],
  ["b1_future_proof_06", "b1_future_continuous_perfect", ["When you arrive, the deployment ", "will start", "."], ["will have started"], "The start precedes your arrival.", "Початок відбудеться до вашого прибуття."],
  ["b1_future_proof_07", "b1_future_continuous_perfect", ["By next month, she ", "will learn", " the tool."], ["will have learned"], "Use Future Perfect with by next month.", "З by next month використовуйте Future Perfect."],
  ["b1_future_proof_08", "b1_future_continuous_perfect", ["Next week, they ", "will analyse", " performance data at this stage."], ["will be analysing", "will be analyzing"], "Use Future Continuous for a task underway then.", "Для задачі, що триватиме тоді, використовуйте Future Continuous."],
  ["b1_future_proof_09", "b1_future_continuous_perfect", ["By the demo, we ", "will test", " the prototype."], ["will have tested"], "Use Future Perfect for prior completion.", "Для попереднього завершення використовуйте Future Perfect."],
  ["b1_future_proof_10", "b1_future_continuous_perfect", ["This evening, the on-call engineer ", "will monitor", " alerts."], ["will be monitoring"], "Use Future Continuous for the temporary duty.", "Для тимчасового обов’язку використовуйте Future Continuous."],
  ["b1_link_proof_01", "b1_linking_reason_result", ["The test failed ", "because of", " an environment variable was missing."], ["because"], "Use because before a clause.", "Перед реченням використовуйте because."],
  ["b1_link_proof_02", "b1_linking_reason_result", ["We added retries ", "for reduce", " intermittent failures."], ["to reduce", "in order to reduce"], "Use to + infinitive for purpose.", "Для мети використовуйте to + інфінітив."],
  ["b1_link_proof_03", "b1_linking_reason_result", ["The logs were incomplete; ", "because", ", we could not confirm the cause."], ["therefore", "as a result"], "Use a result linker here.", "Тут використовуйте зв’язку наслідку."],
  ["b1_link_proof_04", "b1_linking_reason_result", ["The team delayed rollout ", "because", " the API was stable."], ["until"], "The meaning requires waiting until stability.", "За змістом потрібно чекати до стабільності."],
  ["b1_link_proof_05", "b1_linking_reason_result", ["We reviewed the change twice ", "for avoiding", " a regression."], ["to avoid", "in order to avoid"], "Use to + infinitive for purpose.", "Для мети використовуйте to + інфінітив."],
  ["b1_link_proof_06", "b1_linking_reason_result", ["The ticket was reopened ", "because of", " new evidence appeared."], ["because"], "Because of needs a noun phrase, not a clause.", "Після because of потрібна іменникова група, не речення."],
  ["b1_link_proof_07", "b1_linking_reason_result", ["The service was overloaded, ", "because", " we enabled rate limiting."], ["so"], "Use so for result.", "Для наслідку використовуйте so."],
  ["b1_link_proof_08", "b1_linking_reason_result", ["We kept the endpoint ", "for clients could migrate", " safely."], ["so that clients could migrate"], "Use so that before a clause.", "Перед реченням використовуйте so that."],
  ["b1_link_proof_09", "b1_linking_reason_result", ["The team documented the workaround ", "because", " future incidents would be faster."], ["so that"], "The second clause expresses purpose.", "Друга частина виражає мету."],
  ["b1_link_proof_10", "b1_linking_reason_result", ["The deployment was paused ", "because", " the scan finished."], ["until"], "The sentence needs an endpoint, so use until.", "Речення потребує точки завершення, тому використовуйте until."],
];

export const b1StructureProofreaderExercises = proofs.map(proof);
