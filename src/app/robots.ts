import type { MetadataRoute } from "next";

import { isProductionIndexingEnabled, SEARCH_SITE_ORIGIN } from "@/lib/seo/indexing";

export default function robots(): MetadataRoute.Robots {
  return {
    // Crawlers must be able to read X-Robots-Tag: noindex on non-public pages.
    rules: { userAgent: "*", allow: "/" },
    sitemap: isProductionIndexingEnabled() ? `${SEARCH_SITE_ORIGIN}/sitemap.xml` : undefined,
  };
}
