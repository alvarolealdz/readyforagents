import type { NextConfig } from "next";

const markdownRequest = [{ type: "header", key: "accept", value: "text/markdown" }] as const;
const documentCache = "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400";
const discoveryDocuments = [
  ["/.well-known/ai-catalog.json", "application/ai-catalog+json"],
  ["/.well-known/mcp/server-card.json", "application/mcp-server-card+json"],
  ["/.well-known/agent-skills/index.json", "application/json"],
  ["/.well-known/agent-skills/scan-site/SKILL.md", "text/markdown; charset=utf-8"],
  ["/.well-known/api-catalog", "application/linkset+json"],
  ["/openapi.json", "application/json"],
] as const;

const config: NextConfig = {
  poweredByHeader: false,
  async rewrites() {
    return {
      beforeFiles: [{ source: "/", has: [...markdownRequest], destination: "/index.md" }],
    };
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Language", value: "en" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
          },
          {
            key: "Link",
            value:
              '</llms.txt>; rel="describedby", </index.md>; rel="alternate"; type="text/markdown"',
          },
        ],
      },
      {
        source: "/",
        headers: [{ key: "Vary", value: "Accept" }],
      },
      {
        source: "/",
        has: [...markdownRequest],
        headers: [
          { key: "Content-Type", value: "text/markdown; charset=utf-8" },
          { key: "Cache-Control", value: documentCache },
        ],
      },
      {
        source: "/brand/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400",
          },
        ],
      },
      {
        source: "/benchmarks/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400",
          },
        ],
      },
      {
        source: "/:file(llms\\.txt|index\\.md|pricing\\.md|robots\\.txt|sitemap\\.xml)",
        headers: [{ key: "Cache-Control", value: documentCache }],
      },
      ...discoveryDocuments.map(([source, type]) => ({
        source,
        headers: [
          { key: "Content-Type", value: type },
          { key: "Cache-Control", value: documentCache },
        ],
      })),
    ];
  },
};
export default config;
