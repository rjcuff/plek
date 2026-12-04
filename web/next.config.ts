import type { NextConfig } from "next";

// A static export: `pnpm build` writes plain HTML to out/, which the plek API
// serves at / (see src/plek/site.py). No Node server in production.
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default nextConfig;
