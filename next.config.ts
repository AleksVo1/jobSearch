import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["alasql"],
  turbopack: {
    root: process.cwd(),
  },
};

export default nextConfig;
