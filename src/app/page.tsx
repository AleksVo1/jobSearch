import type { Metadata } from "next";

import { DashboardLanding } from "@/components/dashboard/dashboard-landing";
import { getCurrentIdentity } from "@/lib/auth/identity";
import { SEARCH_SITE_ORIGIN } from "@/lib/seo/indexing";
import { getSupabasePublicConfig } from "@/lib/supabase/config";

const landingTitle = "JobSearch | Job Search and Application Tracker";
const landingDescription = "Browse job listings, check your resume for ATS readability, track applications, and prepare for interviews.";
const canonical = `${SEARCH_SITE_ORIGIN}/`;
const socialImage = {
  url: `${SEARCH_SITE_ORIGIN}/jobsearch-mark.jpeg`,
  alt: "JobSearch logo",
};

export const metadata: Metadata = {
  title: landingTitle,
  description: landingDescription,
  alternates: { canonical },
  openGraph: {
    type: "website",
    url: canonical,
    siteName: "JobSearch",
    locale: "en_US",
    title: landingTitle,
    description: landingDescription,
    images: [{ ...socialImage, width: 512, height: 512 }],
  },
  twitter: {
    card: "summary",
    title: landingTitle,
    description: landingDescription,
    images: [socialImage],
  },
};

export default async function Home() {
  const identity = await getCurrentIdentity();
  return <DashboardLanding userEmail={identity.user?.email ?? null} authEnabled={Boolean(getSupabasePublicConfig())} />;
}
