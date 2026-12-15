// Deliberately synthetic fixtures for offline integration checks only. Not learning content.
export function testVocabulary(count = 2_000) {
  const examples = [
    ["open", "___ a window", "відчинити вікно", ["plant", "sleep", "teach"]],
    ["read", "___ a book", "читати книжку", ["paint", "borrow", "print"]],
    ["wait", "___ for a train", "чекати на потяг", ["speak", "cook", "fold"]],
    ["share", "___ the news", "поділитися новиною", ["weigh", "measure", "paint"]],
    ["leave", "___ a note", "залишити записку", ["join", "carry", "spend"]],
    ["picture", "a family ___", "родинне фото", ["cloud", "door", "brush"]],
  ];
  return Array.from({ length: count }, (_, index) => {
    const suffix = index.toString(26).padStart(3, "0").split("").map(c => String.fromCharCode(97 + parseInt(c, 26))).join("");
    const [answer, gap, uk, distractors] = examples[index] ??
      ["fixture" + suffix, "a ___ example", "навчальний приклад", ["fakeone", "faketwo", "fakethree"]];
    return {
      id: "vocab-" + answer, deck: "vocabulary",
      cue: { uk: "Завершіть переклад: «" + uk + "».", en: "Complete the translation of «" + uk + "»." },
      gap, answer, distractors, example: gap.replace("___", answer),
      why: { uk: "Переклад у контексті: «" + uk + "».", en: "In context: «" + uk + "»." },
    };
  });
}
