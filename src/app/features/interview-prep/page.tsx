import type { Metadata } from "next";
import { LandingV2 } from "@/components/dashboard/landing-v2";
import { features } from "@/components/dashboard/landing-v2-content";
import { isProductionIndexingEnabled, SEARCH_SITE_ORIGIN } from "@/lib/seo/indexing";
import { getSupabasePublicConfig } from "@/lib/supabase/config";

const feature = features[3];
export const metadata: Metadata = {
  title: feature.title[0],
  description: feature.description[0],
  alternates: { canonical: `${SEARCH_SITE_ORIGIN}/features/${feature.slug}` },
  robots: { index: isProductionIndexingEnabled(), follow: isProductionIndexingEnabled() },
};

export default function FeaturePage() {
  return <LandingV2 feature={feature.slug} authEnabled={Boolean(getSupabasePublicConfig())} />;
}
