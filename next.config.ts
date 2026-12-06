import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // workspace packages ship TypeScript source; Next compiles them
  transpilePackages: ["@alok2say/analytics"],
};

export default nextConfig;
