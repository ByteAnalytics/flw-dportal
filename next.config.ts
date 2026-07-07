import type { NextConfig } from "next";

// NEXT_PUBLIC_* vars are inlined at build time, so a missing value must
// fail the build here rather than surface at runtime
// (FLW-SEC-DPORTAL-FRONTEND F4).
if (!process.env.NEXT_PUBLIC_API_BASE_URL) {
  throw new Error(
    "NEXT_PUBLIC_API_BASE_URL must be set before building or starting the app.",
  );
}

const nextConfig: NextConfig = {
  output: "standalone",
  /* config options here */
};

export default nextConfig;
