import { Suspense } from "react";
import { redirect } from "next/navigation";

import { AccountPageContent, AccountShortcuts } from "@/components/auth/account-page-content";
import { getCurrentIdentity } from "@/lib/auth/identity";
import { listResumes } from "@/server/services/resume-service";
import { getCurrentAtsCheckForResume } from "@/server/services/ats-check-service";
import { listApplications } from "@/server/services/application-service";
import { listResumeBuilderDocuments } from "@/server/services/resume-builder-service";

export const dynamic = "force-dynamic";

async function ProfileShortcuts() {
  const [resumes, applications, documents] = await Promise.all([
    listResumes().catch(() => null),
    listApplications().catch(() => null),
    listResumeBuilderDocuments().catch(() => null),
  ]);
  const activeResume = resumes?.find(item => item.isActive);
  // A missing check (null), failed read (undefined), and valid 0 are three distinct states.
  const ats = activeResume ? await getCurrentAtsCheckForResume(activeResume.id).catch(() => undefined) : null;
  return (
    <AccountShortcuts summary={{
      resumeAvailable: resumes !== null && ats !== undefined,
      hasResume: Boolean(activeResume),
      hasUploads: Boolean(resumes?.length),
      atsScore: ats?.score ?? null,
      applicationCount: applications?.length ?? null,
      replyCount: applications?.filter(item => item.responseStatus !== "no_response" && item.responseStatus !== "withdrawn").length ?? null,
      hasDraft: documents === null ? null : documents.length > 0,
    }} />
  );
}

export default async function AccountPage() {
  const identity = await getCurrentIdentity();
  if (!identity.authenticated) redirect("/auth");

  return (
    <AccountPageContent
      email={identity.user.email ?? null}
      createdAt={identity.user.created_at ?? null}
      emailConfirmed={Boolean(identity.user.email_confirmed_at)}
    >
      <Suspense fallback={<AccountShortcuts />}><ProfileShortcuts /></Suspense>
    </AccountPageContent>
  );
}
