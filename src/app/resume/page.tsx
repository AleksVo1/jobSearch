import { ResumeAtsCheckCard } from "@/components/resume/resume-ats-check-card";
import { getCurrentAtsCheckForResume } from "@/server/services/ats-check-service";
import { getActiveResume } from "@/server/services/resume-service";
import { listVacancyOptions } from "@/server/services/vacancy-query-service";

export const dynamic = "force-dynamic";

export default async function ResumePage() {
  const activeResume = await getActiveResume();
  const initialAtsCheck = activeResume ? await getCurrentAtsCheckForResume(activeResume.id) : null;
  const vacancies = await listVacancyOptions(100);

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <ResumeAtsCheckCard
        initialResume={activeResume ? { id: activeResume.id, fileName: activeResume.fileName, fileType: activeResume.fileType, fileSizeBytes: activeResume.fileSizeBytes, fileUrl: activeResume.fileUrl } : null}
        initialAtsCheck={initialAtsCheck}
        vacancies={vacancies.map((vacancy) => ({ id: vacancy.id, title: vacancy.title, companyName: vacancy.companyName }))}
      />
    </div>
  );
}
