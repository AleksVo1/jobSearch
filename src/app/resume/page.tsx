import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ResumeAtsCheckCard } from "@/components/resume/resume-ats-check-card";
import { getCurrentAtsCheckForResume } from "@/server/services/ats-check-service";
import { listResumes } from "@/server/services/resume-service";
import { listVacancies } from "@/server/services/vacancy-query-service";

export const dynamic = "force-dynamic";

export default async function ResumePage() {
  const resumes = await listResumes();
  const activeResume = resumes.find((item) => item.isActive);
  const initialAtsCheck = activeResume
    ? await getCurrentAtsCheckForResume(activeResume.id)
    : null;
  const vacancies = await listVacancies({ limit: 100, onlyRelevant: false });

  return (
    <div className="flex flex-col gap-6">
      <Card className="border-none bg-[linear-gradient(135deg,#0f172a_0%,#1d4ed8_48%,#93c5fd_100%)] text-white ring-0">
        <CardHeader>
          <Badge variant="secondary">ATS Resume Check</Badge>
          <CardTitle className="text-3xl">ATS Resume Check</CardTitle>
          <CardDescription className="max-w-3xl text-white/78">
            Keep your skills and experience up to date. The better your profile, the more accurate our match-scoring algorithm becomes.
          </CardDescription>
        </CardHeader>
      </Card>

      <ResumeAtsCheckCard
        initialResume={
          activeResume
            ? {
                id: activeResume.id,
                fileName: activeResume.fileName,
                fileType: activeResume.fileType,
                fileSizeBytes: activeResume.fileSizeBytes,
                fileUrl: activeResume.fileUrl,
              }
            : null
        }
        initialAtsCheck={initialAtsCheck}
        vacancies={vacancies.map((vacancy) => ({
          id: vacancy.id,
          title: vacancy.title,
          companyName: vacancy.companyName,
        }))}
      />
    </div>
  );
}
