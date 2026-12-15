import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // Images may only load from this site, CoinGecko's coin-image CDN and
  // GeckoTerminal's image host (the two logo hosts allowed by lib/logos.ts).
  // Only img-src is restricted, so scripts and styles are unaffected.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: "img-src 'self' https://coin-images.coingecko.com https://assets.geckoterminal.com",
          },
        ],
      },
    ];
  },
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
