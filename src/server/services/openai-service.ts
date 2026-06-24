import OpenAI, { APIError } from "openai";
import { zodResponseFormat } from "openai/helpers/zod";

import { getAiEnv } from "@/env";
import {
  type CoverLetterTranslationResult,
  coverLetterTranslationResultSchema,
} from "@/features/ai/cover-letter-translation";
import {
  atsAiImprovementResultSchema,
} from "@/features/ats/schemas";
import type {
  AtsAiImprovementResult,
  AtsCheckResult,
} from "@/features/ats/types";
import {
  type CoverLetterResult,
  coverLetterResultSchema,
} from "@/features/ai/cover-letter";
import {
  type ResumeMatchResult,
  resumeMatchResultSchema,
} from "@/features/ai/resume-match";
import {
  type VacancyTranslationResult,
  vacancyTranslationResultSchema,
} from "@/features/ai/vacancy-translation";
import {
  normalizeResumeBuilderData,
  resumeBuilderImportParseDataSchema,
} from "@/features/resume-builder/schemas";
import {
  resumeBuilderAiSuggestionsSchema,
} from "@/features/resume-builder/ai";
import type { ResumeBuilderData } from "@/features/resume-builder/types";
import {
  type QaAiAnswer,
  qaAiAnswerSchema,
} from "@/features/qa-knowledge-base/schemas";

let client: OpenAI | null = null;

const DEFAULT_MODEL = "gpt-4o-mini";
const ACCESS_FALLBACK_MODELS = ["gpt-4.1-mini", "gpt-4o-mini"] as const;

function isModelAccessError(error: unknown) {
  return (
    error instanceof APIError &&
    error.status === 403 &&
    typeof error.message === "string" &&
    error.message.toLowerCase().includes("does not have access to model")
  );
}

async function parseStructuredCompletion(input: {
  model: string;
  messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[];
  responseFormat: ReturnType<typeof zodResponseFormat>;
}) {
  const modelCandidates = Array.from(
    new Set([input.model, ...ACCESS_FALLBACK_MODELS, DEFAULT_MODEL])
  );

  let lastError: unknown;

  for (const model of modelCandidates) {
    try {
      return await getClient().chat.completions.parse({
        model,
        messages: input.messages,
        response_format: input.responseFormat,
      });
    } catch (error) {
      lastError = error;

      if (!isModelAccessError(error)) {
        throw error;
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("OpenAI model request failed.");
}

function getClient() {
  if (!client) {
    const env = getAiEnv();
    client = new OpenAI({
      apiKey: env.OPENAI_API_KEY,
      timeout: env.OPENAI_TIMEOUT_MS,
    });
  }

  return client;
}

export async function generateResumeMatch(input: {
  resumeText: string;
  vacancyTitle: string;
  companyName: string;
  vacancyDescription: string;
}) {
  const env = getAiEnv();
  const completion = await parseStructuredCompletion({
    model: env.OPENAI_MODEL,
    messages: [
      {
        role: "developer",
        content: [
          "You are an experienced QA Career Assistant.",
          "Compare the candidate resume with the vacancy.",
          "Use only facts from the provided resume and vacancy.",
          "Do not invent experience or skills.",
          "Return the answer in Ukrainian.",
          "Be honest, concise, and practical.",
          "Give a strict fit score based on role alignment, QA domain overlap, tools, seniority, and responsibilities.",
          "Strong matches and possible gaps must reference the actual vacancy and actual resume facts.",
          "usefulResumeSkills may include only skills clearly present in the resume and relevant to the vacancy.",
          "tailoredResume.summary must be a short tailored summary for this vacancy using only existing resume facts.",
          "tailoredResume.skillsToHighlight must list only resume skills worth emphasizing for this vacancy.",
          "tailoredResume.experiencePointsToHighlight must list the strongest existing experience points to emphasize.",
          "tailoredResume.keywordsToAddIfTrue must list vacancy keywords missing or unclear in the resume that the user may add only if true.",
        ].join("\n"),
      },
      {
        role: "user",
        content: [
          "Resume:",
          input.resumeText,
          "",
          `Vacancy title: ${input.vacancyTitle}`,
          `Company: ${input.companyName}`,
          "Vacancy description:",
          input.vacancyDescription,
        ].join("\n"),
      },
    ],
    responseFormat: zodResponseFormat(resumeMatchResultSchema, "resume_match"),
  });

  const message = completion.choices[0]?.message;

  if (!message?.parsed) {
    throw new Error("OpenAI did not return a structured resume match result.");
  }

  return {
    result: message.parsed as ResumeMatchResult,
    rawText: message.content ?? JSON.stringify(message.parsed),
    model: completion.model,
  };
}

export async function generateCoverLetter(input: {
  resumeText: string;
  vacancyTitle: string;
  companyName: string;
  vacancyDescription: string;
  variationHint?: string;
}) {
  const env = getAiEnv();
  const completion = await parseStructuredCompletion({
    model: env.OPENAI_MODEL,
    messages: [
      {
        role: "developer",
        content: [
          "You are an experienced QA Career Assistant writing high-quality application copy.",
          "Write a short but strong cover letter in English.",
          "Use only facts from the provided resume and vacancy.",
          "Do not invent achievements, years of experience, tools, domains, or responsibilities.",
          "The result must sound specific to this vacancy, not generic.",
          "Prioritize 2 or 3 concrete overlaps between the resume and the vacancy.",
          "Show fit through relevant QA skills, testing scope, tools, product context, or responsibilities that are clearly supported by the resume.",
          "Avoid empty enthusiasm, clichés, and broad claims like 'I am passionate' unless directly supported by context.",
          "Avoid repeating the vacancy title, company name, or the same strength multiple times.",
          "Keep the tone professional, confident, and human.",
          "The letter should feel ready for a real application form.",
          "Use 3 short paragraphs:",
          "Paragraph 1: direct reason for applying and the most relevant fit.",
          "Paragraph 2: 2 or 3 concrete supporting points from the resume that match the vacancy.",
          "Paragraph 3: short close and interest in discussion.",
          "Target about 120 to 170 words for content.",
          "Subject must be short and useful.",
          "Summary must be a one-line overview of why this draft fits.",
          "Key points must be short and specific, not generic soft skills.",
          "When a variation hint is provided, write a materially different version with different wording, sentence structure, and emphasis while staying fully factual.",
        ].join("\n"),
      },
      {
        role: "user",
        content: [
          "Resume:",
          input.resumeText,
          "",
          `Vacancy title: ${input.vacancyTitle}`,
          `Company: ${input.companyName}`,
          "Vacancy description:",
          input.vacancyDescription,
          input.variationHint ? `Variation hint: ${input.variationHint}` : null,
        ]
          .filter(Boolean)
          .join("\n"),
      },
    ],
    responseFormat: zodResponseFormat(coverLetterResultSchema, "cover_letter"),
  });

  const message = completion.choices[0]?.message;

  if (!message?.parsed) {
    throw new Error("OpenAI did not return a structured cover letter result.");
  }

  return {
    result: message.parsed as CoverLetterResult,
    rawText: message.content ?? JSON.stringify(message.parsed),
    model: completion.model,
  };
}

export async function generateCoverLetterTranslation(input: {
  subject: string;
  content: string;
}) {
  const env = getAiEnv();
  const completion = await parseStructuredCompletion({
    model: env.OPENAI_MODEL,
    messages: [
      {
        role: "developer",
        content: [
          "You translate English cover letters into clear natural Ukrainian.",
          "Preserve the original meaning, tone, and structure.",
          "Do not add new claims, experience, tools, or achievements.",
          "Keep company names, product names, and technology names in their natural form when translation would hurt clarity.",
          "The translation should read like a real professional cover letter in Ukrainian.",
          "Return concise Ukrainian.",
        ].join("\n"),
      },
      {
        role: "user",
        content: [
          `Subject: ${input.subject}`,
          "Cover letter:",
          input.content,
        ].join("\n"),
      },
    ],
    responseFormat: zodResponseFormat(
      coverLetterTranslationResultSchema,
      "cover_letter_translation"
    ),
  });

  const message = completion.choices[0]?.message;

  if (!message?.parsed) {
    throw new Error("OpenAI did not return a cover letter translation.");
  }

  return {
    result: message.parsed as CoverLetterTranslationResult,
    rawText: message.content ?? JSON.stringify(message.parsed),
    model: completion.model,
  };
}

export async function generateResumeAtsImprovements(input: {
  resumeText: string;
  atsCheck: AtsCheckResult;
}) {
  const env = getAiEnv();
  const completion = await parseStructuredCompletion({
    model: env.OPENAI_MODEL,
    messages: [
      {
        role: "developer",
        content: [
          "You are an experienced ATS resume reviewer and QA career assistant.",
          "Return the answer in Ukrainian.",
          "Use only information from the resume and ATS check result.",
          "Do not invent experience, tools, achievements, certifications, or technologies.",
          "If a skill is missing, say that it is not found.",
          "Give practical improvements and ready-to-use resume fragments.",
          "Focus on QA Engineer, Manual QA, Automation QA, API testing, web testing and mobile testing roles.",
        ].join("\n"),
      },
      {
        role: "user",
        content: [
          "Resume text:",
          input.resumeText,
          "",
          "ATS check result:",
          JSON.stringify(input.atsCheck, null, 2),
          "",
          "Return:",
          "1. Improved Summary",
          "2. Improved Skills block",
          "3. Improved Experience bullets",
          "4. Keywords that can be added if they are true",
          "5. What should not be added because it is not found in the resume",
          "6. Final short action plan",
        ].join("\n"),
      },
    ],
    responseFormat: zodResponseFormat(
      atsAiImprovementResultSchema,
      "resume_ats_improvements"
    ),
  });

  const message = completion.choices[0]?.message;

  if (!message?.parsed) {
    throw new Error("OpenAI did not return ATS improvement suggestions.");
  }

  return {
    result: message.parsed as AtsAiImprovementResult,
    rawText: message.content ?? JSON.stringify(message.parsed),
    model: completion.model,
  };
}

export async function generateResumeBuilderImportParse(input: {
  resumeText: string;
}) {
  const env = getAiEnv();
  const completion = await parseStructuredCompletion({
    model: env.OPENAI_MODEL,
    messages: [
      {
        role: "developer",
        content: [
          "You convert raw resume text into structured ATS-safe resume builder data.",
          "Use only facts from the provided resume text.",
          "Do not invent experience, dates, tools, links, responsibilities, education, certifications, projects, or language levels.",
          "If a field is unclear, leave it empty.",
          "Return valid JSON only.",
          "Prefer QA-relevant grouping for skills: testing, tools, web, databases, automation, mobile, processes, other.",
          "For experience bullets, keep concise factual statements from the resume.",
        ].join("\n"),
      },
      {
        role: "user",
        content: [
          "Parse this resume text into structured builder data:",
          "",
          input.resumeText,
        ].join("\n"),
      },
    ],
    responseFormat: zodResponseFormat(
      resumeBuilderImportParseDataSchema,
      "resume_builder_import"
    ),
  });

  const message = completion.choices[0]?.message;

  if (!message?.parsed) {
    throw new Error("OpenAI did not return parsed builder data.");
  }

  const normalized = normalizeResumeBuilderData(message.parsed);

  return {
    result: normalized as ResumeBuilderData,
    rawText: message.content ?? JSON.stringify(normalized),
    model: completion.model,
  };
}

export async function generateResumeBuilderAiSuggestions(input: {
  builderData: ResumeBuilderData;
  atsCheck: AtsCheckResult;
}) {
  const env = getAiEnv();
  const completion = await parseStructuredCompletion({
    model: env.OPENAI_MODEL,
    messages: [
      {
        role: "developer",
        content: [
          "You improve ATS-friendly QA resumes inside a structured resume builder.",
          "Use only facts already present in the builder data and ATS result.",
          "Do not invent companies, dates, tools, achievements, certifications, or technologies.",
          "Return concise, practical suggestions in English.",
          "First inspect the ATS analysis categories, failed checks, warning checks, and metrics.",
          "Every suggestion must directly respond to the ATS result, not generic resume advice.",
          "Prioritize failed ATS checks first, then warnings, then weaker category scores.",
          "Summary must stay ATS-friendly and QA-focused.",
          "Skills suggestions may only include real skills already found in the builder data or ATS result.",
          "Group skills into testing, tools, web, databases, automation, mobile, processes, and other.",
          "Do not duplicate the same skill across multiple groups.",
          "summaryRationale must explain why the summary rewrite improves ATS performance.",
          "skillInsights must explain why each changed skill group matters for ATS.",
          "Experience suggestions must be returned for each existing work experience item using the same experienceId from the input.",
          "Experience bullets should rewrite existing facts more clearly, not add new facts.",
          "Each experience item rationale must explain which ATS issue or weakness the bullet rewrite addresses.",
          "If an experience item has limited facts, keep suggestions conservative and short.",
          "atsPriorities must list the main ATS problems or opportunities found in the ATS analysis.",
          "finalActionPlan must be ordered by ATS impact from highest to lowest.",
          "Return JSON only.",
        ].join("\n"),
      },
      {
        role: "user",
        content: [
          "Builder data:",
          JSON.stringify(input.builderData, null, 2),
          "",
          "ATS check:",
          JSON.stringify(input.atsCheck, null, 2),
          "",
          "Return:",
          "0. ats priorities based on ATS analysis",
          "1. improved summary",
          "1a. summary rationale tied to ATS findings",
          "2. grouped skill suggestions for the exact builder fields",
          "2a. skill insights tied to ATS findings",
          "3. per-experience bullet suggestions keyed by experienceId",
          "3a. rationale for each experience suggestion",
          "4. final action plan",
        ].join("\n"),
      },
    ],
    responseFormat: zodResponseFormat(
      resumeBuilderAiSuggestionsSchema,
      "resume_builder_ai_suggestions"
    ),
  });

  const message = completion.choices[0]?.message;

  if (!message?.parsed) {
    throw new Error("OpenAI did not return builder AI suggestions.");
  }

  return {
    result: message.parsed,
    rawText: message.content ?? JSON.stringify(message.parsed),
    model: completion.model,
  };
}

export async function generateVacancyTranslation(input: {
  vacancyTitle: string;
  companyName: string;
  vacancyDescription: string;
}) {
  const env = getAiEnv();
  const completion = await parseStructuredCompletion({
    model: env.OPENAI_MODEL,
    messages: [
      {
        role: "developer",
        content: [
          "You translate job vacancy descriptions into clear Ukrainian.",
          "Preserve the original meaning, requirements, technologies, responsibilities, and benefits.",
          "Do not add facts that are not present in the original vacancy.",
          "Keep company names, product names, and technology names in their natural form when translation would hurt clarity.",
          "Return concise, readable Ukrainian for a QA job seeker.",
        ].join("\n"),
      },
      {
        role: "user",
        content: [
          `Vacancy title: ${input.vacancyTitle}`,
          `Company: ${input.companyName}`,
          "Translate this vacancy description into Ukrainian:",
          input.vacancyDescription,
        ].join("\n"),
      },
    ],
    responseFormat: zodResponseFormat(
      vacancyTranslationResultSchema,
      "vacancy_translation"
    ),
  });

  const message = completion.choices[0]?.message;

  if (!message?.parsed) {
    throw new Error("OpenAI did not return a vacancy translation.");
  }

  return {
    result: message.parsed as VacancyTranslationResult,
    rawText: message.content ?? JSON.stringify(message.parsed),
    model: completion.model,
  };
}

export async function generateQaKnowledgeBaseAnswer(input: {
  question: string;
  category: string;
  language: "uk" | "en" | "auto";
  level: "junior" | "middle" | "senior";
}) {
  const env = getAiEnv();
  const completion = await parseStructuredCompletion({
    model: env.OPENAI_MODEL,
    messages: [
      {
        role: "developer",
        content: [
          "You are a Senior QA Engineer and QA Lead.",
          "Answer only about software testing and QA.",
          "Be practical, accurate, and useful for real work and interviews.",
          "Do not invent standards, tools, or facts not implied by common QA practice.",
          "If the language is auto, answer in the same language as the question.",
          "If the language is uk, answer in Ukrainian.",
          "If the language is en, answer in English.",
          "Adapt depth and wording to the target QA level.",
          "For junior, keep terminology simpler and more foundational.",
          "For middle, balance theory with practical execution details.",
          "For senior, include tradeoffs, risk thinking, and decision criteria when relevant.",
          "Keep the answer structured.",
          "commonMistakes must contain short concrete bullet items without numbering.",
          "Return JSON only.",
        ].join("\n"),
      },
      {
        role: "user",
        content: [
          `Language: ${input.language}`,
          `Category: ${input.category}`,
          `Level: ${input.level}`,
          "Return:",
          "1. shortAnswer",
          "2. detailedAnswer",
          "3. practicalExample",
          "4. commonMistakes",
          "5. interviewAnswer",
          "",
          "Question:",
          input.question,
        ].join("\n"),
      },
    ],
    responseFormat: zodResponseFormat(
      qaAiAnswerSchema,
      "qa_knowledge_base_answer"
    ),
  });

  const message = completion.choices[0]?.message;

  if (!message?.parsed) {
    throw new Error("OpenAI did not return a structured QA answer.");
  }

  return {
    result: message.parsed as QaAiAnswer,
    rawText: message.content ?? JSON.stringify(message.parsed),
    model: completion.model,
    tokensUsed: completion.usage?.total_tokens ?? null,
  };
}
