import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["sharp", "pg"],
  turbopack: { rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } } },
  logging: { serverFunctions: false }, // their arguments can hold a key or a password
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  async redirects() { return [{ source: "/team", destination: "/admin/people", permanent: false }] },
  async headers() {
    return [
      { source: "/engine/:path*", headers: [{ key: "Content-Security-Policy", value: "frame-ancestors 'self'" }] },
      { source: "/((?!engine).*)", headers: [{ key: "X-Frame-Options", value: "DENY" }, { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }, { key: "X-Content-Type-Options", value: "nosniff" }] },
    ];
  },
};
export default nextConfig;
