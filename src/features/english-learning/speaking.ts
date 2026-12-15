export type SpeakingRoleId =
  | "qa"
  | "automation"
  | "developer"
  | "product"
  | "hr"
  | "workplace"
  | "negotiation";

export type SpeakingRole = {
  id: SpeakingRoleId;
  title: string;
  shortTitle: string;
  questions: string[];
  grammarTarget: string;
  hints: string[];
};

export const speakingRoles: SpeakingRole[] = [
  {
    id: "qa",
    title: "QA Engineer",
    shortTitle: "Manual QA",
    questions: [
      "Tell me about a challenging bug you found and how you investigated it.",
      "How do you decide what to test first when the release deadline is close?",
      "Describe a situation where your testing changed a product decision.",
      "How would you explain a critical defect to a developer who disagrees with you?",
      "What would you improve in the QA process of your current or previous team?",
    ],
    grammarTarget: "Past Simple + Past Perfect",
    hints: ["The issue appeared when…", "Before I reproduced it, I had…", "As a result, the team…"],
  },
  {
    id: "automation",
    title: "Automation QA Engineer",
    shortTitle: "Automation QA",
    questions: [
      "Describe an automation framework you built or significantly improved.",
      "How do you choose which test cases should be automated?",
      "Tell me about a flaky test and how you made it reliable.",
      "How would you introduce automated testing into a project that has none?",
      "What metrics do you use to evaluate the value of test automation?",
    ],
    grammarTarget: "Present Perfect + because / therefore",
    hints: ["I have worked with…", "We chose this approach because…", "Therefore, the pipeline…"],
  },
  {
    id: "developer",
    title: "Software Developer",
    shortTitle: "Developer",
    questions: [
      "Tell me about a technical decision you made and the trade-offs you considered.",
      "Describe a production incident and your role in resolving it.",
      "How do you keep a codebase maintainable as a product grows?",
      "Tell me about a disagreement during a code review.",
      "What would you change if you rebuilt your most recent project today?",
    ],
    grammarTarget: "Second Conditional + contrast clauses",
    hints: ["If I rebuilt it, I would…", "Although the first option…", "The main trade-off was…"],
  },
  {
    id: "product",
    title: "Product Manager",
    shortTitle: "Product",
    questions: [
      "Describe a product decision you made with incomplete information.",
      "How do you prioritize conflicting requests from stakeholders?",
      "Tell me about a feature that did not perform as expected.",
      "How do you connect user feedback with measurable product outcomes?",
      "What would you do if engineering estimates made a key deadline impossible?",
    ],
    grammarTarget: "Conditionals + language of evidence",
    hints: ["The data suggested that…", "If we delayed it, we would…", "The outcome showed…"],
  },
  {
    id: "hr",
    title: "HR General Interview",
    shortTitle: "General HR",
    questions: [
      "Tell me about yourself and the experience most relevant to this role.",
      "Why are you considering a new opportunity now?",
      "Describe a difficult situation with a colleague and how you handled it.",
      "What professional achievement are you most proud of?",
      "What are you looking for in your next team and manager?",
    ],
    grammarTarget: "Present Perfect + STAR structure",
    hints: ["I have focused on…", "The situation was…", "The result was measurable because…"],
  },
  {
    id: "workplace",
    title: "IT Daily Standup & Sync",
    shortTitle: "Daily Standup",
    questions: [
      "Give a 60-second standup update: what you finished yesterday, today's plan, and one blocker.",
      "Explain a delay to your manager and propose a realistic recovery plan.",
      "Push back politely on an urgent scope change right before a release.",
      "Clarify an ambiguous ticket requirement with a product manager on a call.",
      "Summarize the root cause and follow-up actions after a tricky sprint issue.",
    ],
    grammarTarget: "Present Perfect + Diplomatic Modals (would / could)",
    hints: ["Since yesterday, I've completed…", "The main blocker right now is…", "To stay on track, could we…"],
  },
  {
    id: "negotiation",
    title: "Offer & Salary Discussion",
    shortTitle: "Offer & Salary",
    questions: [
      "What are your compensation expectations for this role and why?",
      "Respond politely to an initial offer that is slightly below your target range.",
      "Ask a hiring manager about team expectations for the first 90 days.",
      "Explain a short career gap or job switch clearly and confidently.",
      "Ask for a compensation review based on your measurable impact this year.",
    ],
    grammarTarget: "Polite Framing + Conditional Proposals",
    hints: ["Based on the scope of this role…", "I'm really excited about the team, and if we could…", "Over the past year, I've delivered…"],
  },
];

export const SPEAKING_ANSWER_LIMIT_SECONDS = 120;
export const SPEAKING_STALL_THRESHOLD_MS = 4_000;

export const SPEAKING_UPLOAD_LIMIT_SECONDS = 180;
export const SPEAKING_UPLOAD_LIMIT_BYTES = 4 * 1024 * 1024;

const audioExtensions: Readonly<Record<string, string>> = {
  "audio/webm": "webm",
  "audio/mp4": "mp4",
  "audio/m4a": "m4a",
  "audio/x-m4a": "m4a",
  "audio/mpeg": "mp3",
  "audio/mp3": "mp3",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/ogg": "ogg",
};

export function speakingAudioExtension(type: string) {
  const mime = type.split(";")[0].trim().toLowerCase();
  return Object.hasOwn(audioExtensions, mime) ? audioExtensions[mime] : null;
}
