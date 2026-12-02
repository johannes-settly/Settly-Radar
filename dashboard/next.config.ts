import path from "node:path";
import type { NextConfig } from "next";

try {
  process.loadEnvFile(path.join(process.cwd(), "..", ".env"));
} catch {}

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
