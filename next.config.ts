import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Chromium loads compressed binaries at runtime; import tracing misses them.
  serverExternalPackages: ["@sparticuz/chromium", "puppeteer-core", "alasql"],
  outputFileTracingIncludes: {
    "/settings": ["./node_modules/@sparticuz/chromium/bin/**"],
    "/api/cron/jooble": ["./node_modules/@sparticuz/chromium/bin/**"],
    "/api/cron/automatic-sync": ["./node_modules/@sparticuz/chromium/bin/**"],
  },
  turbopack: {
    root: process.cwd(),
  },
};

export default nextConfig;
