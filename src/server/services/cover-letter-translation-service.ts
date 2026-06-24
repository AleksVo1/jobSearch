import type { CoverLetterTranslationResult } from "@/features/ai/cover-letter-translation";
import { generateCoverLetterTranslation } from "@/server/services/openai-service";

function normalizeText(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

export async function translateCoverLetter(input: {
  subject: string;
  content: string;
}) {
  const subject = normalizeText(input.subject);
  const content = input.content.trim();

  if (!subject) {
    throw new Error("Cover letter subject is empty.");
  }

  if (!content) {
    throw new Error("Cover letter content is empty.");
  }

  const generated = await generateCoverLetterTranslation({
    subject,
    content,
  });

  return {
    result: generated.result satisfies CoverLetterTranslationResult,
    model: generated.model,
  };
}
