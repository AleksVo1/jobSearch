import type { Metadata } from "next";

import { DashboardLanding } from "@/components/dashboard/dashboard-landing";
import { copy } from "@/components/landing-preview/routes";
import { SEARCH_SITE_ORIGIN } from "@/lib/seo/indexing";
import { publishedDocs, type PublishedSubpageSlug } from "./public-docs";

export function subpageMetadata(page: PublishedSubpageSlug): Metadata {
  const { title, description } =
    page === "about" || page === "faq"
      ? copy.en.meta[page]
      : {
          title: publishedDocs.en[page].metaTitle,
          description: publishedDocs.en[page].metaDescription,
        };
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

export function PublicSubpage({ page }: { page: PublishedSubpageSlug }) {
  return <DashboardLanding page={page} />;
}
