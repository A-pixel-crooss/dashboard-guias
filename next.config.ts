import type { NextConfig } from "next";

// GitHub Actions setea GITHUB_PAGES=true al compilar para el deploy a Pages — en local
// (dev o build normal) no hay basePath, para no romper el flujo de desarrollo de siempre.
const isGhPages = process.env.GITHUB_PAGES === "true";
const repoName = "dashboard-guias";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  basePath: isGhPages ? `/${repoName}` : "",
  assetPrefix: isGhPages ? `/${repoName}/` : "",
  images: { unoptimized: true },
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
