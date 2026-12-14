import type { NextConfig } from "next";

import { isProductionIndexingEnabled, WORKSPACE_ROUTE_ROOTS } from "./src/lib/seo/indexing";

const nextConfig: NextConfig = {
  serverExternalPackages: ["alasql"],
  turbopack: {
    root: process.cwd(),
  },
  async headers() {
    const sources = isProductionIndexingEnabled()
      ? WORKSPACE_ROUTE_ROOTS.map((root) => `/${root}/:path*`)
      : ["/:path*"];

    return sources.map((source) => ({
      source,
      headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
    }));
  },
};

export default nextConfig;
