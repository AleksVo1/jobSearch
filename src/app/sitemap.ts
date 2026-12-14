import type { MetadataRoute } from "next";

import { isProductionIndexingEnabled, SEARCH_SITE_ORIGIN } from "@/lib/seo/indexing";

export default function sitemap(): MetadataRoute.Sitemap {
  return isProductionIndexingEnabled() ? [{ url: `${SEARCH_SITE_ORIGIN}/` }] : [];
}
