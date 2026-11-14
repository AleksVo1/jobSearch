import { getResumeMatchForVacancyUsingResume } from "@/server/services/resume-match-service";
import { getResumeById } from "@/server/services/resume-service";
import { resolveOwnerKey } from "@/lib/auth/identity";

export async function getResumeVacancyMatch(input: {
  resumeId: string;
  vacancyId: string;
  ownerKey?: string;
}) {
  const ownerKey = await resolveOwnerKey(input.ownerKey);
  const resume = await getResumeById(input.resumeId, ownerKey);

  if (!resume) {
    throw new Error("Resume not found.");
  }

  return getResumeMatchForVacancyUsingResume(input.vacancyId, resume);
}
