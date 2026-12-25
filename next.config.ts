import type { NextConfig } from "next";

// GitHub Pages 用の書き出し（npm run build:pages）のときだけ静的ページにする。
// 何も付けない npm run build は、これまでどおり。
const pages = process.env.GITHUB_PAGES === "1";
const basePath = pages ? "/douconmonlis" : "";

const nextConfig: NextConfig = {
  ...(pages ? { output: "export" as const, basePath } : {}),
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
};

export default nextConfig;
