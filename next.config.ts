import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Disable strict mode for now to avoid double-render issues
  reactStrictMode: false,

  // Empty turbopack config to silence warning (Next.js 16 uses Turbopack by default)
  turbopack: {},

  // Handle canvas module for Webpack production builds (Vercel)
  webpack: (config, { isServer }) => {
    // Exclude canvas from being processed - it's optional for pdfjs-dist
    config.resolve.alias = {
      ...config.resolve.alias,
      canvas: false,
    };

    // Fallback for browser-only modules
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        os: false,
      };
    }

    return config;
  },
  // Phase 1 Step 1: pages the PRD removed go to the Dashboard instead of an
  // error page. Their code stays in src/app/app so they can come back.
  redirects: async () =>
    ["method", "attributes", "leader", "friction", "kri"].flatMap((p) => [
      { source: `/app/${p}`, destination: "/app/dashboard", permanent: false },
      { source: `/app/${p}/:rest*`, destination: "/app/dashboard", permanent: false },
    ]),
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "Cache-Control", value: "no-store, must-revalidate" },
      ],
    },
  ],
};

export default nextConfig;
