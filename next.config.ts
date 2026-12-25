import type { NextConfig } from "next";

// 静的に書き出して Netlify に置く（scripts/pack-netlify.mjs）。
const nextConfig: NextConfig = { output: "export", trailingSlash: true };

export default nextConfig;
