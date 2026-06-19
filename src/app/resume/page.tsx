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
