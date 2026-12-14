import type { MetadataRoute } from "next";

import { publicPagePaths } from "@/lib/workspace-theme";
import { isProductionIndexingEnabled, SEARCH_SITE_ORIGIN } from "@/lib/seo/indexing";

export default function sitemap(): MetadataRoute.Sitemap {
  return isProductionIndexingEnabled()
    ? publicPagePaths.map(path => ({ url: SEARCH_SITE_ORIGIN + path }))
    : [];
}
