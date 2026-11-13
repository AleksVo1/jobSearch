import type {
  GrammarGapFillExercise,
  GrammarProofreaderExercise,
  GrammarSentenceCombiningExercise,
  GrammarTopic,
  LocalizedText,
} from "../grammar";

const text = (en: string, uk: string): LocalizedText => ({ en, uk });

function gap(id: string, before: string, after: string, answers: string[], hint: LocalizedText): GrammarGapFillExercise {
  return {
    id,
    type: "gap_fill",
    prompt: text("Complete the professional sentence with the target form.", "Доповніть професійне речення цільовою формою."),
    sentenceBefore: before,
    sentenceAfter: after,
    answers,
    hint,
    explanation: hint,
  };
}

function combine(id: string, topicId: string, sources: string[], answers: string[], hint: LocalizedText): GrammarSentenceCombiningExercise {
  return {
    id,
    topicId,
    type: "sentence_combining",
    prompt: text("Combine the ideas into one clear professional sentence.", "Об’єднайте думки в одне чітке професійне речення."),
    sourceSentences: sources,
    answers,
    hint,
    explanation: hint,
  };
}

function proof(id: string, topicId: string, segments: string[], answers: string[], hint: LocalizedText): GrammarProofreaderExercise {
  return {
    id,
    topicId,
    type: "proofreader",
    prompt: text("Select the incorrect fragment, then rewrite only that fragment.", "Виберіть помилковий фрагмент і перепишіть лише його."),
    segments,
    errorSegmentIndex: 1,
    answers,
    hint,
    explanation: hint,
  };
}

const modalGaps = [
  gap("a2_mod_gap_01", "QA engineers", "read the acceptance criteria before testing.", ["should"], text("Use should for a recommendation.", "Для рекомендації використайте should.")),
  gap("a2_mod_gap_02", "Only administrators", "change production permissions.", ["can"], text("Use can for role-based permission.", "Для дозволу за роллю використайте can.")),
  gap("a2_mod_gap_03", "We", "document every emergency change.", ["must"], text("Use must for a firm obligation.", "Для суворого обов’язку використайте must.")),
  gap("a2_mod_gap_04", "Contractors", "access customer payment data.", ["must not", "mustn't", "cannot", "can't"], text("Use a negative modal for a restriction.", "Для обмеження використайте заперечне модальне дієслово.")),
  gap("a2_mod_gap_05", "The team", "run the full regression suite today.", ["has to"], text("Team is singular, so use has to.", "Team — однина, тому використайте has to.")),
  gap("a2_mod_gap_06", "Developers", "fix the blocker before deployment.", ["have to"], text("Use have to with a plural subject.", "З підметом у множині використайте have to.")),
  gap("a2_mod_gap_07", "The warning", "mean that the disk is almost full.", ["might"], text("Use might for an uncertain possibility.", "Для невпевненої можливості використайте might.")),
  gap("a2_mod_gap_08", "You", "restart the test environment from this page.", ["can"], text("Use can to describe an available ability.", "Для доступної можливості використайте can.")),
  gap("a2_mod_gap_09", "We", "ignore repeated security alerts.", ["should not", "shouldn't", "must not", "mustn't"], text("Choose a negative modal for unsafe behaviour.", "Оберіть заперечне модальне дієслово для небезпечної дії.")),
  gap("a2_mod_gap_10", "Does the release manager", "approve this hotfix?", ["have to"], text("After does, use have to, not has to.", "Після does використовуйте have to, а не has to.")),
];

const conditionalGaps = [
  gap("a2_cond_gap_01", "If the build fails, we", "the deployment.", ["will stop", "'ll stop"], text("Use will + base verb for the likely result.", "Для ймовірного наслідку використайте will + базова форма.")),
  gap("a2_cond_gap_02", "We use staging", "the migration safely.", ["to test"], text("Use to + verb to express purpose.", "Для вираження мети використайте to + дієслово.")),
  gap("a2_cond_gap_03", "If the alert", "again, the engineer will investigate it.", ["appears"], text("Use Present Simple after if.", "Після if використовуйте Present Simple.")),
  gap("a2_cond_gap_04", "I opened the logs", "the error message.", ["to find"], text("Use the infinitive to explain why you opened them.", "Використайте інфінітив, щоб пояснити мету.")),
  gap("a2_cond_gap_05", "We will release the fix when the tests", ".", ["pass"], text("Use Present Simple after when for a future event.", "Після when для майбутньої події використайте Present Simple.")),
  gap("a2_cond_gap_06", "Unless the smoke tests pass, we", "to production.", ["will not deploy", "won't deploy"], text("Unless means if not; use will not in the result.", "Unless означає if not; у наслідку використайте will not.")),
  gap("a2_cond_gap_07", "She joined the call", "the release risk.", ["to explain"], text("Use to explain for purpose.", "Для мети використайте to explain.")),
  gap("a2_cond_gap_08", "As soon as the backup", ", we will test recovery.", ["finishes"], text("Use Present Simple after as soon as.", "Після as soon as використовуйте Present Simple.")),
  gap("a2_cond_gap_09", "If users report the issue, support", "a ticket.", ["will create", "'ll create"], text("Use will for the future result.", "Для майбутнього наслідку використайте will.")),
  gap("a2_cond_gap_10", "The team added monitoring", "failures earlier.", ["to detect"], text("Use an infinitive of purpose.", "Використайте інфінітив мети.")),
];

export const a2ApplicationTopics: GrammarTopic[] = [
  {
    id: "a2_basic_modals",
    level: "A2",
    title: text("Basic modals for rules and advice", "Базові модальні дієслова для правил і порад"),
    summary: text("Express ability, permission, obligation, advice, and possibility at work.", "Передавайте можливість, дозвіл, обов’язок, пораду та ймовірність на роботі."),
    formula: "can / must / should / might + V1 · have to + V1",
    markers: ["can", "must", "have to", "should", "might"],
    examples: [
      { correct: "You should check the requirements first.", translation: "Спочатку варто перевірити вимоги." },
      { correct: "Only admins can change this setting.", translation: "Лише адміністратори можуть змінити це налаштування." },
    ],
    commonMistake: { incorrect: "We must to test the rollback.", correct: "We must test the rollback." },
    exercises: modalGaps,
  },
  {
    id: "a2_first_conditional_purpose",
    level: "A2",
    title: text("First conditional and purpose", "Перший умовний та вираження мети"),
    summary: text("Connect realistic future conditions with results and explain why an action is taken.", "Пов’язуйте реальні майбутні умови з наслідками та пояснюйте мету дії."),
    formula: "If + Present, will + V1 · to + V1 for purpose",
    markers: ["if", "unless", "when", "as soon as", "to"],
    examples: [
      { correct: "If the build passes, we will deploy.", translation: "Якщо збірка пройде, ми виконаємо deployment." },
      { correct: "We added logs to diagnose failures faster.", translation: "Ми додали логи, щоб швидше діагностувати збої." },
    ],
    commonMistake: { incorrect: "If the build will pass, we will deploy.", correct: "If the build passes, we will deploy." },
    exercises: conditionalGaps,
  },
];

export const a2ApplicationCombiningExercises: GrammarSentenceCombiningExercise[] = [
  combine("a2_mod_combine_01", "a2_basic_modals", ["Reading the checklist is recommended.", "Do it before release."], ["You should read the checklist before release."], text("Use should for the recommendation.", "Для рекомендації використайте should.")),
  combine("a2_mod_combine_02", "a2_basic_modals", ["The rule is mandatory.", "Document every production change."], ["We must document every production change."], text("Use must for the mandatory rule.", "Для обов’язкового правила використайте must.")),
  combine("a2_mod_combine_03", "a2_basic_modals", ["You have editor access.", "You are allowed to update the dashboard."], ["You can update the dashboard because you have editor access."], text("Use can for permission.", "Для дозволу використайте can.")),
  combine("a2_mod_combine_04", "a2_basic_modals", ["The alert is not certain.", "It may indicate high latency."], ["The alert might indicate high latency."], text("Use might for an uncertain possibility.", "Для невпевненої можливості використайте might.")),
  combine("a2_mod_combine_05", "a2_basic_modals", ["Sharing the token is forbidden.", "It is a security rule."], ["You must not share the token.", "You mustn't share the token."], text("Use must not for a prohibition.", "Для заборони використайте must not.")),
  combine("a2_mod_combine_06", "a2_basic_modals", ["The team has a required task.", "Run regression today."], ["The team has to run regression today."], text("Use has to with the singular team.", "З team в однині використайте has to.")),
  combine("a2_mod_combine_07", "a2_basic_modals", ["Ignoring flaky tests is a bad idea.", "They may hide regressions."], ["We should not ignore flaky tests because they may hide regressions."], text("Use should not for advice and may for possibility.", "Для поради використайте should not, а для можливості — may.")),
  combine("a2_mod_combine_08", "a2_basic_modals", ["Only reviewers have permission.", "They approve pull requests."], ["Only reviewers can approve pull requests."], text("Use can for permission.", "Для дозволу використайте can.")),
  combine("a2_mod_combine_09", "a2_basic_modals", ["The log may be incomplete.", "Check the source event too."], ["The log might be incomplete, so you should check the source event too."], text("Combine possibility with advice.", "Поєднайте можливість із порадою.")),
  combine("a2_mod_combine_10", "a2_basic_modals", ["A rollback plan is required.", "Every hotfix includes one."], ["Every hotfix must include a rollback plan."], text("Use must for the requirement.", "Для вимоги використайте must.")),
  combine("a2_cond_combine_01", "a2_first_conditional_purpose", ["The tests pass.", "We will approve the release."], ["If the tests pass, we will approve the release."], text("Use the first conditional.", "Використайте перший умовний.")),
  combine("a2_cond_combine_02", "a2_first_conditional_purpose", ["We enabled tracing.", "We wanted to diagnose failures."], ["We enabled tracing to diagnose failures."], text("Use an infinitive of purpose.", "Використайте інфінітив мети.")),
  combine("a2_cond_combine_03", "a2_first_conditional_purpose", ["The queue grows.", "The alert will notify support."], ["If the queue grows, the alert will notify support."], text("Use Present Simple after if.", "Після if використайте Present Simple.")),
  combine("a2_cond_combine_04", "a2_first_conditional_purpose", ["The backup finishes.", "We will start recovery testing."], ["When the backup finishes, we will start recovery testing."], text("Use Present Simple after when.", "Після when використайте Present Simple.")),
  combine("a2_cond_combine_05", "a2_first_conditional_purpose", ["I opened DevTools.", "I wanted to inspect the request."], ["I opened DevTools to inspect the request."], text("Use to inspect for purpose.", "Для мети використайте to inspect.")),
  combine("a2_cond_combine_06", "a2_first_conditional_purpose", ["The blocker remains.", "We will not deploy."], ["If the blocker remains, we will not deploy.", "We will not deploy if the blocker remains."], text("Connect the condition with its future result.", "Поєднайте умову з майбутнім наслідком.")),
  combine("a2_cond_combine_07", "a2_first_conditional_purpose", ["The team added metrics.", "They wanted to measure latency."], ["The team added metrics to measure latency."], text("Use an infinitive of purpose.", "Використайте інфінітив мети.")),
  combine("a2_cond_combine_08", "a2_first_conditional_purpose", ["The certificate expires.", "Authentication will stop."], ["If the certificate expires, authentication will stop."], text("Use the first conditional for a realistic risk.", "Для реального ризику використайте перший умовний.")),
  combine("a2_cond_combine_09", "a2_first_conditional_purpose", ["The fix reaches staging.", "QA will verify it immediately."], ["As soon as the fix reaches staging, QA will verify it."], text("Use Present Simple after as soon as.", "Після as soon as використайте Present Simple.")),
  combine("a2_cond_combine_10", "a2_first_conditional_purpose", ["We created a checklist.", "We wanted to prevent missed steps."], ["We created a checklist to prevent missed steps."], text("Use to prevent for purpose.", "Для мети використайте to prevent.")),
];

export const a2ApplicationProofreaderExercises: GrammarProofreaderExercise[] = [
  proof("a2_mod_proof_01", "a2_basic_modals", ["You ", "should to check", " the logs first."], ["should check"], text("Remove to after should.", "Приберіть to після should.")),
  proof("a2_mod_proof_02", "a2_basic_modals", ["Only admins ", "can changes", " this setting."], ["can change"], text("Use the base verb after can.", "Після can використовуйте базову форму.")),
  proof("a2_mod_proof_03", "a2_basic_modals", ["We ", "must to document", " the rollback."], ["must document"], text("Must takes the base verb directly.", "Після must одразу вживається базова форма.")),
  proof("a2_mod_proof_04", "a2_basic_modals", ["The team ", "have to runs", " regression today."], ["has to run"], text("Use has to + base verb with team.", "З team використайте has to + базова форма.")),
  proof("a2_mod_proof_05", "a2_basic_modals", ["The warning ", "might means", " high memory use."], ["might mean"], text("Use the base verb after might.", "Після might використовуйте базову форму.")),
  proof("a2_mod_proof_06", "a2_basic_modals", ["Guests ", "mustn't to access", " production data."], ["mustn't access", "must not access"], text("Remove to after must not.", "Приберіть to після must not.")),
  proof("a2_mod_proof_07", "a2_basic_modals", ["Does QA ", "has to approve", " this change?"], ["have to approve"], text("After does, use have to.", "Після does використовуйте have to.")),
  proof("a2_mod_proof_08", "a2_basic_modals", ["You ", "shouldn't ignoring", " repeated failures."], ["shouldn't ignore", "should not ignore"], text("Use the base verb after should not.", "Після should not використовуйте базову форму.")),
  proof("a2_mod_proof_09", "a2_basic_modals", ["Reviewers ", "can to approve", " pull requests."], ["can approve"], text("Can is followed by the base verb.", "Після can вживається базова форма.")),
  proof("a2_mod_proof_10", "a2_basic_modals", ["Every hotfix ", "must includes", " a rollback plan."], ["must include"], text("The verb after must has no -s.", "Дієслово після must не має -s.")),
  proof("a2_cond_proof_01", "a2_first_conditional_purpose", ["If the build ", "will pass", ", we will deploy."], ["passes"], text("Use Present Simple after if.", "Після if використовуйте Present Simple.")),
  proof("a2_cond_proof_02", "a2_first_conditional_purpose", ["We added logs ", "for diagnose", " the timeout."], ["to diagnose"], text("Use to + verb for purpose.", "Для мети використовуйте to + дієслово.")),
  proof("a2_cond_proof_03", "a2_first_conditional_purpose", ["When the tests ", "will finish", ", we will publish the report."], ["finish"], text("Use Present Simple after when.", "Після when використовуйте Present Simple.")),
  proof("a2_cond_proof_04", "a2_first_conditional_purpose", ["If latency ", "increase", ", the alert will fire."], ["increases"], text("The singular subject latency needs -s.", "Підмет latency в однині потребує -s.")),
  proof("a2_cond_proof_05", "a2_first_conditional_purpose", ["I opened the dashboard ", "for check", " the metrics."], ["to check"], text("Use an infinitive of purpose.", "Використайте інфінітив мети.")),
  proof("a2_cond_proof_06", "a2_first_conditional_purpose", ["Unless the tests ", "won't pass", ", we will postpone release."], ["pass"], text("Unless already carries the negative meaning.", "Unless уже містить заперечне значення.")),
  proof("a2_cond_proof_07", "a2_first_conditional_purpose", ["As soon as staging ", "will be", " ready, QA will start."], ["is"], text("Use Present Simple after as soon as.", "Після as soon as використовуйте Present Simple.")),
  proof("a2_cond_proof_08", "a2_first_conditional_purpose", ["The team created alerts ", "to detected", " failures earlier."], ["to detect"], text("To is followed by the base verb.", "Після to вживається базова форма.")),
  proof("a2_cond_proof_09", "a2_first_conditional_purpose", ["If users ", "will report", " the problem, support will open a ticket."], ["report"], text("Use Present Simple in the if-clause.", "У частині з if використовуйте Present Simple.")),
  proof("a2_cond_proof_10", "a2_first_conditional_purpose", ["We use staging ", "for test", " risky migrations."], ["to test"], text("Use to test to express purpose.", "Для мети використовуйте to test.")),
];
