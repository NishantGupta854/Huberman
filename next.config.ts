import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["three"],
  // Read at runtime by the ingestion layer, so make sure they ship with the server build.
  outputFileTracingIncludes: { "/*": ["./data/*.json"] },
};

export default nextConfig;
