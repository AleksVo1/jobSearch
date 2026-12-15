import { NextResponse } from "next/server";

import { getHrAgentLanguage, type HrAgentLanguage } from "@/features/hr-agent/i18n";
import { HrAiClientError, hrAiErrorMessage } from "@/server/services/hr-ai-client";
import { getHrAgentContext } from "@/server/services/hr-agent-service";
import { getVacancyById } from "@/server/services/vacancy-query-service";

export function hrJson(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" },
  });
}

export function resolveRequestLanguage(request: Request, body?: unknown): HrAgentLanguage {
  const fromBody = body && typeof body === "object" && "language" in body ? (body as { language?: unknown }).language : undefined;
  return getHrAgentLanguage(fromBody ?? new URL(request.url).searchParams.get("language"));
}

export function handleHrCopilotError(error: unknown, language: HrAgentLanguage) {
  if (error instanceof HrAiClientError) {
    const status =
      error.code === "configuration"
        ? 503
        : error.code === "authentication" || error.code === "permission"
          ? 503
          : error.code === "rate_limit" || error.code === "quota"
            ? 429
            : error.code === "timeout"
              ? 504
              : error.code === "validation"
                ? 422
                : 502;
    return hrJson({ code: error.code, error: hrAiErrorMessage(error.code, language) }, status);
  }
  const msg = error instanceof Error ? error.message : "";
  if (msg === "MOCK_SESSION_NOT_FOUND" || msg === "MOCK_TURN_NOT_FOUND") {
    return hrJson({ code: "not_found", error: language === "uk" ? "Сесію співбесіди не знайдено." : "Interview session not found." }, 404);
  }
  if (msg === "HR_RESUME_NOT_FOUND") {
    return hrJson({ code: "not_found", error: language === "uk" ? "Резюме не знайдено." : "Resume not found." }, 404);
  }
  console.error("hr-copilot-api-error", error);
  return hrJson(
    {
      code: "internal_error",
      error: language === "uk" ? "Не вдалося виконати запит HR Agent. Спробуйте ще раз." : "HR Agent request failed. Please try again.",
    },
    500,
  );
}

export async function resolveHrResumeAndVacancy(input: {
  language: HrAgentLanguage;
  resumeId?: string;
  resumeBuilderDocumentId?: string;
  selectedVacancyId?: string;
  externalVacancyText?: string;
  externalVacancyTitle?: string;
  externalCompanyName?: string;
}) {
  const context = await getHrAgentContext(input.language, input.resumeBuilderDocumentId, input.resumeId);
  const resumeText = context.resume?.text ?? "";

  let vacancyTitle = input.externalVacancyTitle?.trim() || "";
  let companyName = input.externalCompanyName?.trim() || "";
  let vacancyDescription = input.externalVacancyText?.trim() || "";
  let vacancyId: string | null = null;

  if (input.selectedVacancyId) {
    const found =
      context.vacancies.find(item => item.id === input.selectedVacancyId)
      ?? await getVacancyById(input.selectedVacancyId);
    if (found) {
      vacancyId = found.id;
      vacancyTitle = found.title;
      companyName = found.companyName;
      vacancyDescription = found.description;
    }
  } else if (vacancyDescription && !vacancyTitle) {
    vacancyTitle = vacancyDescription.split(/\r?\n/).find(line => line.trim())?.trim().slice(0, 140) ?? "";
  }

  return {
    context,
    resumeText,
    vacancyId,
    vacancyTitle,
    companyName,
    vacancyDescription,
  };
}
