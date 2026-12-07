import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  serverExternalPackages: ["@react-email/render"],
  experimental: {
    agentUpgrade: "security",
    // Receipts and invoices normally upload straight from the browser to R2. This
    // limit only covers the fallback path where the file goes through the action.
    serverActions: {
      bodySizeLimit: "10mb",
    },
  },
};

export default nextConfig;