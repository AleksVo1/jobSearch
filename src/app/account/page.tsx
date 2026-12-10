import { redirect } from "next/navigation";

import { AccountPageContent } from "@/components/auth/account-page-content";
import { getCurrentIdentity } from "@/lib/auth/identity";
import { listResumes } from "@/server/services/resume-service";
import { getCurrentAtsCheckForResume } from "@/server/services/ats-check-service";
import { listApplications } from "@/server/services/application-service";
import { listResumeBuilderDocuments } from "@/server/services/resume-builder-service";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const identity = await getCurrentIdentity();
  if (!identity.authenticated) redirect("/auth");

  const [resumes, applications, documents] = await Promise.all([
    listResumes().catch(() => null),
    listApplications().catch(() => null),
    listResumeBuilderDocuments().catch(() => null),
  ]);
  const activeResume = resumes?.find((item) => item.isActive);
  const ats = activeResume ? await getCurrentAtsCheckForResume(activeResume.id).catch(() => null) : null;

  return <AccountPageContent email={identity.user.email ?? null} createdAt={identity.user.created_at ?? null} emailConfirmed={Boolean(identity.user.email_confirmed_at)} atsScore={ats?.score ?? null} hasResume={Boolean(activeResume)} resumeAvailable={resumes !== null} applicationCount={applications?.length ?? null} replyCount={applications?.filter((item) => item.responseStatus !== "no_response" && item.responseStatus !== "withdrawn").length ?? null} hasDraft={documents === null ? null : documents.length > 0} />;
}
