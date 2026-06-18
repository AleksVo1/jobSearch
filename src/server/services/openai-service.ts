import OpenAI from "openai";
import { zodResponseFormat } from "openai/helpers/zod";

import { getAiEnv } from "@/env";
import {
  type CoverLetterResult,
  coverLetterResultSchema,
} from "@/features/ai/cover-letter";
import {
  type ResumeMatchResult,
  resumeMatchResultSchema,
} from "@/features/ai/resume-match";

let client: OpenAI | null = null;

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
  const completion = await getClient().chat.completions.parse({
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
    response_format: zodResponseFormat(resumeMatchResultSchema, "resume_match"),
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
}) {
  const env = getAiEnv();
  const completion = await getClient().chat.completions.parse({
    model: env.OPENAI_MODEL,
    messages: [
      {
        role: "developer",
        content: [
          "You are an experienced QA Career Assistant.",
          "Write a concise, credible cover letter in English.",
          "Use only facts from the provided resume and vacancy.",
          "Do not invent achievements, years of experience, tools, or responsibilities.",
          "Keep the tone practical and professional.",
          "The letter should be ready to copy into a job application.",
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
    response_format: zodResponseFormat(coverLetterResultSchema, "cover_letter"),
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
