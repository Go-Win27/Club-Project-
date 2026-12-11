import type { NextConfig } from "next";

const API_ORIGIN = process.env.CAMPUS_API_ORIGIN ?? "http://127.0.0.1:8000";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      {
        source: "/c/:clubname",
        destination: "/club/:clubname",
        permanent: true,
      },
    ];
  },
  async rewrites() {
    // Same-origin /api + /storage in browser → local Laravel (also works behind the public proxy).
    return [
      { source: "/api/:path*", destination: `${API_ORIGIN}/api/:path*` },
      { source: "/storage/:path*", destination: `${API_ORIGIN}/storage/:path*` },
    ];
  },
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
};

export default nextConfig;
