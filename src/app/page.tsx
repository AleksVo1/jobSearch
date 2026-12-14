import type { Metadata } from "next";

import { LandingV2 } from "@/components/dashboard/landing-v2";
import { SEARCH_SITE_ORIGIN } from "@/lib/seo/indexing";
import { getSupabasePublicConfig } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: "JobSearch | Job Search Workspace",
  description: "Browse available vacancies, review your resume, track applications, and prepare for interviews in one workspace.",
  alternates: { canonical: `${SEARCH_SITE_ORIGIN}/` },
};

export default function Home() {
  return <LandingV2 authEnabled={Boolean(getSupabasePublicConfig())} />;
}
