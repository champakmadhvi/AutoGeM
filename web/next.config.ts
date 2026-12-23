import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Keep the native Chromium package out of webpack's relocation and explicitly
  // trace its compressed browser payload into the Vercel function artifact.
  serverExternalPackages: ["@sparticuz/chromium", "playwright-core"],
  outputFileTracingIncludes: {
    "/api/tenders/search": [
      "./node_modules/@sparticuz/chromium/bin/**/*"
    ]
  },
  experimental: { serverActions: { bodySizeLimit: "10mb" } }
};

export default nextConfig;
