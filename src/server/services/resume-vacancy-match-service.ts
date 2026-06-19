import { getResumeMatchForVacancyUsingResume } from "@/server/services/resume-match-service";
import { getResumeById } from "@/server/services/resume-service";

const DEFAULT_OWNER_KEY = "default";

export async function getResumeVacancyMatch(input: {
  resumeId: string;
  vacancyId: string;
  ownerKey?: string;
}) {
  const ownerKey = input.ownerKey ?? DEFAULT_OWNER_KEY;
  const resume = await getResumeById(input.resumeId, ownerKey);

  if (!resume) {
    throw new Error("Resume not found.");
  }

  return getResumeMatchForVacancyUsingResume(input.vacancyId, resume);
}
