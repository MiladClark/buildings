import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  transpilePackages: [
    "@vahedban/db",
    "@vahedban/auth",
    "@vahedban/payments",
    "@vahedban/ui",
  ],
  allowedDevOrigins: ["127.0.0.1"],
  serverExternalPackages: ["postgres"],
  experimental: {
    agentUpgrade: "security",
  },
};

export default nextConfig;
