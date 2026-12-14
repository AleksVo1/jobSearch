import type { Metadata } from "next";

import { DashboardLanding } from "@/components/dashboard/dashboard-landing";
import { getCurrentIdentity } from "@/lib/auth/identity";
import { SEARCH_SITE_ORIGIN } from "@/lib/seo/indexing";
import { getSupabasePublicConfig } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: "JobSearch | IT and QA Job Search Workspace",
  description: "Find IT and QA vacancies, check your resume for ATS, track applications, and prepare for interviews in one workspace.",
  alternates: { canonical: `${SEARCH_SITE_ORIGIN}/` },
};

export default async function Home() {
  const identity = await getCurrentIdentity();
  return <DashboardLanding userEmail={identity.user?.email ?? null} authEnabled={Boolean(getSupabasePublicConfig())} />;
}
