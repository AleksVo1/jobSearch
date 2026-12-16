import { and, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { applications, vacancies } from "@/lib/db/schema";
import { buildHrInterviewPrep } from "@/features/hr-agent/interview-prep";
import { resolveOwnerKey } from "@/lib/auth/identity";
import { listApplicationPipelineEvents } from "./application-history-service";
import { HrSubmissionError, listHrSubmissionSnapshots } from "./hr-agent-submission-service";
import { listHrUserCases } from "./hr-agent-case-service";
export async function getApplicationWorkspace(id: string, language: "uk" | "en") {
  const ownerKey = await resolveOwnerKey();
  const snapshots = await listHrSubmissionSnapshots(id);
  const [row] = await getDb().select({ application: applications, vacancy: vacancies }).from(applications).innerJoin(vacancies, eq(applications.vacancyId, vacancies.id)).where(and(eq(applications.id, id), eq(applications.ownerKey, ownerKey))).limit(1);
  if (!row) throw new HrSubmissionError("not_found");
  const history = await listApplicationPipelineEvents(id, ownerKey);
  const ready = ["interview_scheduled", "screening", "test_task"].includes(row.application.responseStatus);
  let cases: Awaited<ReturnType<typeof listHrUserCases>> = [];
  let casesUnavailable = false;
  if (ready) { try { cases = await listHrUserCases(); } catch { casesUnavailable = true; } }
  const prep = ready ? buildHrInterviewPrep({ description: row.vacancy.description, title: row.vacancy.title, language, cases }) : null;
  if (prep && casesUnavailable) prep.warnings.push(language === "uk" ? "Банк кейсів недоступний; підказки з історій не підібрано." : "The case bank is unavailable; story hints could not be selected.");
  return {
    application: {
      id,
      vacancyId: row.application.vacancyId,
      applicationDate: row.application.applicationDate.toISOString(),
      responseStatus: row.application.responseStatus,
      responseDate: row.application.responseDate?.toISOString() ?? null,
      notes: row.application.notes,
      channel: row.application.channel,
      nextFollowUpAt: row.application.nextFollowUpAt?.toISOString() ?? null,
    },
    vacancy: {
      title: row.vacancy.title,
      companyName: row.vacancy.companyName,
      description: row.vacancy.description,
      itDomain: row.vacancy.itDomain,
    },
    snapshots,
    history,
    prep,
  };
}
