import type { Metadata } from "next";

import { DashboardLanding } from "@/components/dashboard/dashboard-landing";
import { copy } from "@/components/landing-preview/routes";
import { SEARCH_SITE_ORIGIN } from "@/lib/seo/indexing";

type Subpage = "about" | "faq";

export function subpageMetadata(page: Subpage): Metadata {
  const { title, description } = copy.en.meta[page];
  const canonical = SEARCH_SITE_ORIGIN + "/" + page;
  const image = { url: SEARCH_SITE_ORIGIN + "/jobsearch-mark.jpeg", alt: "JobSearch logo" };
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      title, description, type: "website", siteName: "JobSearch", locale: "en_US",
      url: canonical, images: [{ ...image, width: 512, height: 512 }],
    },
    twitter: { title, description, card: "summary", images: [image] },
  };
}

export function PublicSubpage({ page }: { page: Subpage }) {
  return <DashboardLanding page={page} />;
}
