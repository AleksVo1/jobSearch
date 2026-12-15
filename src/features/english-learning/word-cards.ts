export type WordDeck = "general" | "qa-interview";
export type WordLanguage = "uk" | "en";
type Translation = Readonly<Record<WordLanguage, string>>;

export type WordCard = Readonly<{
  id: string;
  deck: WordDeck;
  cue: Translation;
  gap: string;
  answer: string;
  accepted?: readonly string[]; // Orthographic variants of the target.
  alternatives?: readonly string[]; // Valid phrasing, but not evidence of recalling this target.
  example: string;
  why: Translation;
}>;

export const wordDeckNames: Record<WordDeck, Translation> = {
  general: { uk: "Робота", en: "Work" },
  "qa-interview": { uk: "QA-співбесіда", en: "QA interview" },
};

// IDs are progress keys. Keep them stable when refining wording, not when replacing a target.
export const wordCards: readonly WordCard[] = [
  {
    id: "work-01", deck: "general",
    cue: { uk: "Знову зв’язатися, щоб дізнатися про результат", en: "Contact someone again to ask about the outcome" },
    gap: "I’ll ___ with the recruiter on Friday.",
    answer: "follow up", alternatives: ["check in", "touch base", "get in touch"],
    example: "Could you follow up on my request?",
    why: { uk: "З людиною вживаємо follow up with, а щодо питання або запиту — follow up on.", en: "Follow up with a person, but follow up on a request or issue." },
  },
  {
    id: "work-02", deck: "general",
    cue: { uk: "Уточнити, пояснити зрозуміліше", en: "Make the meaning clearer" },
    gap: "Could you ___ what you mean by “urgent”?",
    answer: "clarify", alternatives: ["explain", "specify", "elaborate on"],
    example: "Let me clarify one point before we move on.",
    why: { uk: "Після clarify можна одразу назвати те, що треба уточнити: clarify a point.", en: "Put the thing that needs explaining right after clarify: clarify a point." },
  },
  {
    id: "work-03", deck: "general",
    cue: { uk: "Встигнути до визначеного терміну", en: "Finish the work on time" },
    gap: "We need another designer to ___ the deadline.",
    answer: "meet", alternatives: ["hit"],
    example: "We met the deadline by cutting two optional features.",
    why: { uk: "Meet a deadline означає «встигнути вчасно». Форма минулого часу — met.", en: "Meet a deadline means to finish on time. The past form of meet is met." },
  },
  {
    id: "work-04", deck: "general",
    cue: { uk: "Розібратися в проблемі (два слова)", en: "Investigate a problem (two words)" },
    gap: "I’ll ___ the delay and get back to you.",
    answer: "look into", alternatives: ["check on", "investigate"],
    example: "Who can look into the missing invoices?",
    why: { uk: "У фразі look into обидва слова стоять поруч: look into it, а не look it into.", en: "Keep the two parts together: say look into it, not look it into." },
  },
  {
    id: "work-05", deck: "general",
    cue: { uk: "Змінити дату або час зустрічі", en: "Arrange a different time for a meeting" },
    gap: "Can we ___ our call for Tuesday?",
    answer: "reschedule", alternatives: ["rebook", "rearrange"],
    example: "We rescheduled the interview for next week.",
    why: { uk: "Reschedule означає змінити час, а не скасувати подію. Після for назвіть нову дату.", en: "Reschedule means changing the time rather than cancelling. Use for before the new date." },
  },
  {
    id: "work-06", deck: "general",
    cue: { uk: "Надолужити пропущене", en: "Get up to date after time away" },
    gap: "After my holiday, I needed a day to ___ on email.",
    answer: "catch up",
    example: "I’ll catch up on the meeting notes tonight.",
    why: { uk: "Щоб назвати те, що треба надолужити, додайте on: catch up on work.", en: "Say catch up on work when you need to finish tasks that have piled up." },
  },
  {
    id: "work-07", deck: "general",
    cue: { uk: "За планом, без відставання", en: "Progressing as planned" },
    gap: "Are we still ___ to launch in May?",
    answer: "on track", alternatives: ["on schedule", "on target"],
    example: "The project is back on track after a short delay.",
    why: { uk: "Be on track to + дієслово означає, що все йде за планом і мета досяжна.", en: "Use be on track to + verb when progress suggests you can reach your goal." },
  },
  {
    id: "work-08", deck: "general",
    cue: { uk: "Передати обов’язки іншій людині", en: "Pass responsibility to another person" },
    gap: "Before I leave, I’ll ___ my tasks to Mia.",
    answer: "hand over", alternatives: ["pass on", "hand off", "delegate"],
    example: "I’ll hand the project over to you next week.",
    why: { uk: "Hand over — дієслово з двох слів. Іменник handover позначає сам процес передачі.", en: "Hand over is a two-word verb. The noun handover describes the process." },
  },
  {
    id: "work-09", deck: "general",
    cue: { uk: "Дружнє попередження про майбутню подію", en: "An informal warning in advance" },
    gap: "Thanks for the ___ about the schedule change.",
    answer: "heads-up", accepted: ["heads up"], alternatives: ["warning", "advance notice"],
    example: "Just a heads-up: the office will be closed tomorrow.",
    why: { uk: "A heads-up доречно в розмові з колегами. У формальному листі краще вжити advance notice.", en: "A heads-up works well with colleagues. In a formal email, try advance notice." },
  },
  {
    id: "work-10", deck: "general",
    cue: { uk: "Компроміс: здобуваємо одне ціною іншого", en: "A balance between two competing benefits" },
    gap: "There’s a ___ between speed and precision.",
    answer: "trade-off", accepted: ["tradeoff"], alternatives: ["compromise", "balance"],
    example: "The team discussed the trade-off between cost and quality.",
    why: { uk: "A trade-off between A and B підкреслює, що поліпшення одного може погіршити інше.", en: "A trade-off between A and B suggests that improving one may come at the expense of the other." },
  },
  {
    id: "work-11", deck: "general",
    cue: { uk: "Готовий до зустрічі в запропонований час", en: "Able to meet at a particular time" },
    gap: "Are you ___ for a quick call at noon?",
    answer: "available", alternatives: ["free"],
    example: "I’m available after three on Wednesday.",
    why: { uk: "Available for a call означає, що людина має час на дзвінок, а available to talk — час поговорити.", en: "Use available for before a noun and available to before a verb: available to talk." },
  },
  {
    id: "work-12", deck: "general",
    cue: { uk: "Заздалегідь, до певної події", en: "Before something is due to happen" },
    gap: "Please book a room at least two days ___.",
    answer: "in advance", alternatives: ["ahead", "ahead of time", "beforehand"],
    example: "We received the agenda a week in advance.",
    why: { uk: "Поставте проміжок часу перед in advance: a day in advance — за день.", en: "Put the amount of time first: a day in advance means one day before the event." },
  },
  {
    id: "qa-01", deck: "qa-interview",
    cue: { uk: "Відтворити помилку", en: "Make the same bug happen again" },
    gap: "I could only ___ the crash on older phones.",
    answer: "reproduce", alternatives: ["replicate", "recreate"],
    example: "Can you reproduce it on the latest build?",
    why: { uk: "Reproduce a bug означає повторити дії й побачити ту саму помилку.", en: "Reproduce a bug means repeating the steps and observing the same problem." },
  },
  {
    id: "qa-02", deck: "qa-interview",
    cue: { uk: "Виключити можливу причину (два слова)", en: "Eliminate a possible cause (two words)" },
    gap: "I tried another network to ___ a connection issue.",
    answer: "rule out",
    example: "We ruled out a permissions issue.",
    why: { uk: "Із займенником ставимо його між двома частинами дієслова: rule it out.", en: "Put a pronoun between the two parts of the verb: rule it out." },
  },
  {
    id: "qa-03", deck: "qa-interview",
    cue: { uk: "Звузити коло можливих причин (два слова)", en: "Reduce the number of possibilities (two words)" },
    gap: "The logs helped me ___ the list of possible causes.",
    answer: "narrow down",
    example: "We narrowed it down to two recent changes.",
    why: { uk: "Після narrow down to можна уточнити, які варіанти залишилися.", en: "Use narrow down to when you name the remaining possibilities." },
  },
  {
    id: "qa-04", deck: "qa-interview",
    cue: { uk: "Нетиповий випадок на межі звичних умов", en: "An unusual situation at the limit of normal use" },
    gap: "A leap-day birthday is an ___ worth testing.",
    answer: "edge case",
    example: "We added a test for that edge case.",
    why: { uk: "Edge case — це особливий сценарій, а не обов’язково помилка. Перед edge вживаємо an.", en: "An edge case is an unusual scenario, not necessarily a bug. Use an before edge." },
  },
  {
    id: "qa-05", deck: "qa-interview",
    cue: { uk: "Тимчасовий спосіб обійти проблему", en: "A temporary way around a problem" },
    gap: "Using the web app was a useful ___ until the update.",
    answer: "workaround", accepted: ["work-around"],
    example: "Support shared a workaround for the login issue.",
    why: { uk: "Іменник workaround зазвичай пишуть разом. Дієслово work around — окремо.", en: "The noun workaround is usually one word. The verb work around is two." },
  },
  {
    id: "qa-06", deck: "qa-interview",
    cue: { uk: "Першопричина, а не видимий наслідок", en: "The underlying reason for a failure" },
    gap: "A missing time zone was the ___ of the date error.",
    answer: "root cause", alternatives: ["underlying cause"],
    example: "How did you identify the root cause?",
    why: { uk: "У виразі the root cause of після of називаємо проблему, яку пояснює ця причина.", en: "Use the root cause of followed by the problem you are explaining." },
  },
  {
    id: "qa-07", deck: "qa-interview",
    cue: { uk: "Умови, яким має відповідати готова функція", en: "Conditions a feature must meet to be accepted" },
    gap: "I reviewed the ___ with the product owner before testing.",
    answer: "acceptance criteria",
    example: "One acceptance criterion covered expired links.",
    why: { uk: "Criteria — множина. Для однієї умови вживаємо criterion.", en: "Criteria is plural. A single condition is a criterion." },
  },
  {
    id: "qa-08", deck: "qa-interview",
    cue: { uk: "Частка функціональності, яку охопили тестами", en: "How much of the product is checked by tests" },
    gap: "We improved ___ by adding checks for failed payments.",
    answer: "test coverage", alternatives: ["testing coverage"],
    example: "I mapped test coverage to the release requirements.",
    why: { uk: "Coverage зазвичай незлічуване: кажемо improve test coverage, без артикля a.", en: "Coverage is usually uncountable: say improve test coverage, without the article a." },
  },
  {
    id: "qa-09", deck: "qa-interview",
    cue: { uk: "Збій у функції, яка раніше працювала", en: "A failure in a feature that previously worked" },
    gap: "The new build introduced a ___ in the checkout flow.",
    answer: "regression",
    example: "Our smoke tests caught a regression in search.",
    why: { uk: "A regression — нова проблема в тому, що вже працювало. Regression testing — перевірка таких змін.", en: "A regression breaks previously working behaviour. Regression testing looks for such changes." },
  },
  {
    id: "qa-10", deck: "qa-interview",
    cue: { uk: "Визначати, що перевіряти насамперед", en: "Decide what to check first" },
    gap: "When time is short, I ___ tests by risk.",
    answer: "prioritise", accepted: ["prioritize"], alternatives: ["rank", "order"],
    example: "We prioritised the most common payment methods.",
    why: { uk: "Prioritise та prioritize — варіанти того самого слова. By risk означає «за рівнем ризику».", en: "Prioritise and prioritize are both valid spellings. By risk describes how you set the order." },
  },
  {
    id: "qa-11", deck: "qa-interview",
    cue: { uk: "Перевірити й підтвердити результат", en: "Make sure a result is correct" },
    gap: "I reran the original steps to ___ the fix.",
    answer: "verify", alternatives: ["check", "confirm", "validate", "test", "retest"],
    example: "How did you verify that the totals were correct?",
    why: { uk: "Verify може стояти перед іменником (verify the fix) або перед that і реченням.", en: "You can verify a fix or verify that something works. Use that before a complete statement." },
  },
  {
    id: "qa-12", deck: "qa-interview",
    cue: { uk: "Такий, що з’являється час від часу", en: "Happening only from time to time" },
    gap: "The failure was ___: only two of ten runs failed.",
    answer: "intermittent", alternatives: ["sporadic", "occasional", "inconsistent"],
    example: "We collected more logs to investigate the intermittent failure.",
    why: { uk: "Intermittent описує частоту прояву, а не серйозність проблеми.", en: "Intermittent tells us how often the problem appears, not how serious it is." },
  },
];
