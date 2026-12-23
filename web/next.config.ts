import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["@sparticuz/chromium", "playwright-core"],
  experimental: { serverActions: { bodySizeLimit: "10mb" } }
};

export default nextConfig;
