import type { Metadata } from "next";
import { publicAlternates } from "@/lib/seo";

export const blog = {
  path: "/blog",
  title: "Blog",
  description: "Guides to publishing and checking public web metadata for AI agents.",
};

export const mcpPost = {
  path: "/blog/publish-mcp-server-card",
  title: "How to publish a discoverable MCP server card",
  description:
    "Publish your MCP server card, link it from your domain’s AI Catalog, and verify that a scanner can find it before testing the endpoint.",
  date: "2026-12-20",
  dateLabel: "December 20, 2026",
};

export const aiCatalogSoft404Post = {
  path: "/blog/ai-catalog-ard-soft-404s",
  title: "Publish real /.well-known agent files, not soft 404s",
  description:
    "Check whether your AI Catalog or A2A agent card serves JSON instead of a fallback page, and return HTTP 404 for missing files.",
  date: "2026-12-25",
  dateLabel: "December 25, 2026",
};

export const blogPosts = [aiCatalogSoft404Post, mcpPost];

export const blogOrigin = "https://readyforagents.dev";

export function blogMetadata(
  { path, title, description }: typeof blog,
  publishedTime?: string,
): Metadata {
  return {
    title,
    description,
    alternates: publicAlternates(path),
    openGraph: {
      ...(publishedTime ? { type: "article", publishedTime } : { type: "website" }),
      title,
      description,
      url: path,
      siteName: "Ready for Agents",
      locale: "en_US",
      images: [
        { url: "/brand/social-logo.png", width: 256, height: 256, alt: "Ready for Agents logo" },
      ],
    },
  };
}
