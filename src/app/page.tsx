import type { Metadata } from "next";

import { DashboardLanding } from "@/components/dashboard/dashboard-landing";
import { SEARCH_SITE_ORIGIN } from "@/lib/seo/indexing";

const landingTitle = "JobSearch | Job Search and Application Tracker";
const landingDescription = "Browse job listings, check your resume for ATS readability, draft cover letters, track applications and prepare for interviews with English and SQL practice.";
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

export default function Home() {
  return <DashboardLanding />;
}
