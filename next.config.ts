import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  experimental: {
    middlewareClientMaxBodySize: "120mb",
  },
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
