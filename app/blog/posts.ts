import type { Metadata } from "next";

export const blog = {
  path: "/blog",
  title: "Blog",
  description: "Weekly notes on agent standards and what to check on your website.",
};

export const mcpPost = {
  path: "/blog/publish-mcp-server-card",
  title: "How to publish a discoverable MCP server card",
  description:
    "MCP’s Swift SDK reached 1.0 with beta Server Cards support. Here’s how to check that your domain points to your public card.",
  date: "2026-12-20",
  dateLabel: "December 20, 2026",
};

export const blogOrigin = "https://readyforagents.dev";

export function blogMetadata(
  { path, title, description }: typeof blog,
  publishedTime?: string,
): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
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
