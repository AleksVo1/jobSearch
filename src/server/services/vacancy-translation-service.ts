import type { VacancyTranslationResult } from "@/features/ai/vacancy-translation";
import { generateVacancyTranslation } from "@/server/services/openai-service";
import { getVacancyById } from "@/server/services/vacancy-query-service";

function normalizeVacancyDescription(value: string) {
  return value
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
}

export async function translateVacancyDescription(vacancyId: string) {
  const vacancy = await getVacancyById(vacancyId);

  if (!vacancy) {
    throw new Error("Vacancy not found.");
  }

  const normalizedDescription = normalizeVacancyDescription(vacancy.description ?? "");

  if (!normalizedDescription) {
    throw new Error("Vacancy description is empty.");
  }

  const generated = await generateVacancyTranslation({
    vacancyTitle: vacancy.title,
    companyName: vacancy.companyName,
    vacancyDescription: normalizedDescription,
  });

  return {
    result: generated.result satisfies VacancyTranslationResult,
    model: generated.model,
  };
}
