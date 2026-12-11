import { readFile } from "node:fs/promises";

import {
  bulkCreateQaQuestions,
  listQaQuestions,
  normalizeQaQuestion,
} from "../src/server/services/qa-knowledge-base-service";
import type { QaKnowledgeBaseCategory, QaKnowledgeBaseLevel } from "../src/features/qa-knowledge-base/types";

type ImportedQuestion = {
  number: number;
  question: string;
  category: QaKnowledgeBaseCategory;
  level: QaKnowledgeBaseLevel;
};

const sectionMetadata: Record<string, { category: QaKnowledgeBaseCategory; level: QaKnowledgeBaseLevel }> = {
  "ТЕОРІЯ ТЕСТУВАННЯ": { category: "manual_qa", level: "junior" },
  GIT: { category: "general", level: "junior" },
  WEB: { category: "web_testing", level: "middle" },
  DATABASE: { category: "sql", level: "middle" },
  MOBILE: { category: "mobile_testing", level: "middle" },
  SELENIUM: { category: "automation_basics", level: "middle" },
  SCRUM: { category: "general", level: "middle" },
  "ЗАГАЛЬНІ ПИТАННЯ": { category: "interview", level: "middle" },
  "ПРАКТИЧНІ ЗАВДАННЯ": { category: "manual_qa", level: "middle" },
};

const categoryByQuestion: Array<[RegExp, QaKnowledgeBaseCategory]> = [
  [/\b(?:sql|баз[аи]\s+даних|foreign key|primary key|join|таблиц|стовпц|truncate|drop|delete|select)\b/iu, "sql"],
  [/\b(?:api|http|rest|soap|json|xml|status code|web.?service|crud|post|patch|put|get)\b/iu, "api_testing"],
  [/\b(?:owasp|security|безпек|sql injection|шифруван)/iu, "security_basics"],
  [/\b(?:performance|load|stress|навантаженн|стабільност)/iu, "performance_basics"],
  [/\b(?:selenium|webdriver|xpath|automation|автоматичн|appium|grid|локатор)/iu, "automation_basics"],
  [/\b(?:android|ios|мобільн|testflight|емулятор|симулятор|face id|відбитк)/iu, "mobile_testing"],
  [/\b(?:browser|браузер|html|css|javascript|websocket|cookies|cache|devtools|вебсторін|верстк)/iu, "web_testing"],
  [/\b(?:bug.report|тест.кейс|чекліст|test plan|тест.план|стратегія тестування|traceability|документаці)/iu, "documentation"],
];

function classify(question: string, section: string, number: number) {
  const defaults = sectionMetadata[section] ?? { category: "general" as const, level: "middle" as const };
  const category = categoryByQuestion.find(([pattern]) => pattern.test(question))?.[1] ?? defaults.category;
  const level: QaKnowledgeBaseLevel = number >= 382 ? "middle" : number >= 299 ? "middle" : defaults.level;
  return { category, level };
}

export function parseQaInterviewQuestions(text: string): ImportedQuestion[] {
  let section = "";
  let pending: { number: number; question: string; section: string } | null = null;
  const unique = new Set<string>();
  const questions: ImportedQuestion[] = [];

  const flush = () => {
    if (!pending) return;
    const question = pending.question.replace(/\s+/g, " ").trim();
    const normalized = normalizeQaQuestion(question);
    if (question && !unique.has(normalized)) {
      unique.add(normalized);
      questions.push({ number: pending.number, question, ...classify(question, pending.section, pending.number) });
    }
    pending = null;
  };

  for (const rawLine of text.split(/\r?\n/u)) {
    const line = rawLine.trim();
    if (sectionMetadata[line]) {
      flush();
      section = line;
      continue;
    }
    const match = line.match(/^(\d{1,3})\.\s+(.+)$/u);
    if (match) {
      flush();
      pending = { number: Number(match[1]), question: match[2].trim(), section };
    } else if (pending && line) {
      pending.question = `${pending.question} ${line}`;
    }
  }
  flush();

  return questions;
}

async function main() {
  const [filePath, flag] = process.argv.slice(2);
  if (!filePath) throw new Error("Usage: tsx scripts/import-qa-interview-questions.ts <questions.txt> [--dry-run]");

  const parsed = parseQaInterviewQuestions(await readFile(filePath, "utf8"));
  const existing = [] as Awaited<ReturnType<typeof listQaQuestions>>["questions"];
  let existingTotal = 0;
  do {
    const page = await listQaQuestions({ limit: 100, offset: existing.length });
    existing.push(...page.questions);
    existingTotal = page.total;
  } while (existing.length < existingTotal);
  const existingNormalized = new Set(existing.map((item) => item.normalizedQuestion));
  const missing = parsed.filter((item) => !existingNormalized.has(normalizeQaQuestion(item.question)));
  const duplicates = parsed.length - missing.length;

  if (flag === "--dry-run") {
    console.log(JSON.stringify({ parsed: parsed.length, alreadyPresent: duplicates, toAdd: missing.length }, null, 2));
    return;
  }

  const grouped = new Map<string, ImportedQuestion[]>();
  for (const item of missing) {
    const key = `${item.category}:${item.level}`;
    grouped.set(key, [...(grouped.get(key) ?? []), item]);
  }

  let added = 0;
  let skipped = duplicates;
  for (const [key, items] of grouped) {
    const [category, level] = key.split(":") as [QaKnowledgeBaseCategory, QaKnowledgeBaseLevel];
    const result = await bulkCreateQaQuestions({
      // The existing bulk endpoint uses numbered lines as explicit item separators.
      text: items.map((item, index) => `${index + 1}. ${item.question}`).join("\n"),
      category,
      level,
      language: "uk",
    });
    added += result.added;
    skipped += result.duplicates;
  }

  console.log(JSON.stringify({ parsed: parsed.length, alreadyPresent: duplicates, added, skipped }, null, 2));
}

if (process.argv[1]?.endsWith("import-qa-interview-questions.ts")) {
  void main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
