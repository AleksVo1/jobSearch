/** Original diagnostic prompts. Bands denote practice difficulty, not a certified CEFR result. */
export const placementBands = ["A2", "B1", "B2", "C1"] as const;
export const placementSkills = ["grammar", "vocabulary", "reading"] as const;
export type PlacementBand = (typeof placementBands)[number];
export type PlacementSkill = (typeof placementSkills)[number];

export interface PlacementItem {
  id: string;
  band: PlacementBand;
  skill: PlacementSkill;
  prompt: string;
  choices: [string, string, string, string];
  answer: number;
  why: { uk: string; en: string };
}

export const placementItems: readonly PlacementItem[] = [
  {
    id: "meeting", band: "A2", skill: "grammar",
    prompt: "Maya ___ a short meeting every Monday.",
    choices: ["have", "has", "having", "to have"], answer: 1,
    why: {
      uk: "Maya — третя особа однини. Для звичної дії вживаємо has.",
      en: "Maya is one person. A weekly routine takes the simple present: has.",
    },
  },
  {
    id: "attachment", band: "A2", skill: "vocabulary",
    prompt: "Please ___ the file to your email before you send it.",
    choices: ["borrow", "invite", "attach", "reply"], answer: 2,
    why: { uk: "Attach a file означає «прикріпити файл».", en: "To attach a file is to include it with your email." },
  },
  {
    id: "break", band: "A2", skill: "reading",
    prompt: "‘Lunch is at 12. Please call me 30 minutes before lunch.’ When should you call?",
    choices: ["11:30", "12:00", "12:30", "13:00"], answer: 0,
    why: { uk: "Before означає «до»: за пів години до 12:00 буде 11:30.", en: "Before means earlier than. Half an hour before noon is 11:30." },
  },
  {
    id: "since", band: "B1", skill: "grammar",
    prompt: "I ___ in this office since I joined the company, and I still work here.",
    choices: ["work", "am working", "will work", "have worked"], answer: 3,
    why: { uk: "Дія почалася в минулому й триває зараз. Тут потрібен Present Perfect.", en: "The work started in the past and continues now, so use the present perfect." },
  },
  {
    id: "move", band: "B1", skill: "vocabulary",
    prompt: "We had to put off the interview until Friday. What did we do?",
    choices: ["Started it early", "Postponed it", "Cut it short", "Called it off permanently"], answer: 1,
    why: { uk: "Put off означає «відкласти», а не «скасувати».", en: "To put something off is to delay it, not cancel it." },
  },
  {
    id: "rsvp", band: "B1", skill: "reading",
    prompt: "‘Everyone is on the guest list. Only reply if you cannot make it.’ You can attend. What should you do?",
    choices: ["Ask to join the list", "Confirm by email", "Attend without replying", "Wait for another invitation"], answer: 2,
    why: { uk: "Only reply if означає, що відповідь потрібна лише тим, хто не прийде.", en: "Only people who cannot attend need to reply." },
  },
  {
    id: "counterfactual", band: "B2", skill: "grammar",
    prompt: "If I had checked the address before leaving, I ___ the wrong train yesterday.",
    choices: ["would not have taken", "will not take", "did not take", "would not be taking"], answer: 0,
    why: { uk: "Для уявного наслідку в минулому потрібне would have + третя форма дієслова.", en: "An unreal past result takes would have plus a past participle." },
  },
  {
    id: "tradeoff", band: "B2", skill: "vocabulary",
    prompt: "The new design is faster but harder to maintain. We need to weigh up the ___.",
    choices: ["deadlines", "headlines", "receipts", "trade-offs"], answer: 3,
    why: { uk: "Trade-offs означає, що заради однієї переваги доводиться поступитися іншою.", en: "Trade-offs are compromises between competing benefits or costs." },
  },
  {
    id: "pilot", band: "B2", skill: "reading",
    prompt: "‘We can pilot the change next week, provided support is available. A wider rollout is still up for discussion.’ What is agreed?",
    choices: ["Everyone will get the change next week.", "A trial depends on support being available.", "Support has already confirmed.", "The trial has been cancelled."], answer: 1,
    why: { uk: "Provided вказує на умову. Загальний запуск ще не погодили.", en: "Provided introduces a condition. A wider rollout has not been agreed." },
  },
  {
    id: "inversion", band: "C1", skill: "grammar",
    prompt: "Not until the second interview ___ how much the role had changed.",
    choices: ["I had realised", "had realised I", "did I realise", "I did realise"], answer: 2,
    why: { uk: "Після Not until на початку речення в головній частині потрібна інверсія: did I realise.", en: "Initial Not until triggers inversion in the main clause: did I realise." },
  },
  {
    id: "bearout", band: "C1", skill: "vocabulary",
    prompt: "The early figures looked promising, but the longer study failed to bear them out. What did the study fail to do?",
    choices: ["Confirm the initial findings", "Publish the research", "Extend the deadline", "Explain the study design"], answer: 0,
    why: { uk: "Bear something out означає «підтвердити щось доказами».", en: "To bear something out is to support it with evidence." },
  },
  {
    id: "reservation", band: "C1", skill: "reading",
    prompt: "‘I would stop short of calling the trial a failure, though the results hardly warrant the enthusiasm they have generated.’ What is the writer implying?",
    choices: ["The trial met every expectation.", "There are no results to assess.", "The trial was an outright failure.", "The reaction is more positive than the evidence supports."], answer: 3,
    why: { uk: "Автор не вважає випробування повним провалом, але й не бачить підстав для такого захоплення.", en: "The writer rejects an extreme negative verdict while questioning the enthusiastic reception." },
  },
];
// A conservative curriculum recommendation, not a calibrated language exam.
// A skip is absence of evidence, never an incorrect answer.
export type PlacementResponses = Readonly<Record<string, number | null | undefined>>;

export function evaluatePlacement(responses: PlacementResponses) {
  const results = placementItems.map((item) => {
    const option = responses[item.id];
    const answered = typeof option === "number" && Number.isInteger(option)
      && option >= 0 && option < item.choices.length;
    return { item, answered, correct: answered && option === item.answer };
  });

  function count(group: typeof results) {
    return {
      attempted: group.filter(({ answered }) => answered).length,
      correct: group.filter(({ correct }) => correct).length,
      total: group.length,
    };
  }

  const byBand = placementBands.map((band) => ({
    band,
    ...count(results.filter(({ item }) => item.band === band)),
  }));
  const bySkill = placementSkills.map((skill) => ({
    skill,
    ...count(results.filter(({ item }) => item.skill === skill)),
  }));
  const evidence = { ...count(results), byBand, bySkill };
  if (evidence.attempted !== evidence.total) {
    return { ...evidence, status: "incomplete" as const, recommendedBand: null };
  }
  const firstGap = byBand.findIndex(({ correct }) => correct < 2);
  if (firstGap !== -1 && byBand.slice(firstGap + 1).some(({ correct }) => correct >= 2)) {
    return { ...evidence, status: "mixed" as const, recommendedBand: null };
  }
  if (firstGap === 0) {
    // A2 is the first available course. Do not claim the learner has reached A2.
    return { ...evidence, status: "start" as const, recommendedBand: placementBands[0] };
  }
  const highest = firstGap === -1 ? byBand.length - 1 : firstGap - 1;
  return { ...evidence, status: "practice" as const, recommendedBand: byBand[highest].band };
}

// Generate once when the learner starts a check, never during render.
// Each displayed position maps back to an immutable, canonical answer index.
export function placementOrder(random = Math.random) {
  return placementItems.map(({ choices }) => {
    const indices = choices.map((_, index) => index);
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    return indices;
  });
}
