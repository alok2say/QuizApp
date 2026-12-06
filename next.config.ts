import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // workspace packages ship TypeScript source; Next compiles them
  transpilePackages: ["@alok2say/analytics"],
  // let other devices on the LAN load dev resources (HMR, client chunks)
  allowedDevOrigins: ["192.168.1.2"],
};

export default nextConfig;
