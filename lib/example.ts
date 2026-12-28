import { analyze, type Observations } from "./scanner/analyze";
import type { Probe } from "./types";

export const exampleProbe = (path: string, body: string, type = "text/plain"): Probe => ({
  url: `https://example.com${path}`,
  status: 200,
  headers: { "content-type": type },
  body,
});
export function exampleObservations(): Observations {
  const home = exampleProbe(
    "/",
    '<!doctype html><html><head><title>Example Product</title><meta name="description" content="An illustrative product for demonstrating the public signal report."><link rel="describedby" href="/llms.txt"><script type="application/ld+json">{"@context":"https://schema.org","@type":"SoftwareApplication","name":"Example Product"}</script></head><body><h1>Example Product</h1><p>A fictional product for a demonstration report. This is fixture content, not a live observation of example.com. We use these examples to show how public signals, recommendations and file editors appear in the product.</p><a href="/docs">Documentation</a><a href="/pricing">Pricing</a><a href="/blog">Blog</a></body></html>',
    "text/html",
  );
  home.headers["strict-transport-security"] = "max-age=31536000";
  home.headers.vary = "Accept";
  const markdown = exampleProbe(
    "/",
    "# Example Product\n\nIllustrative Markdown describing a fictional product, used as a sample only.",
    "text/markdown",
  );
  markdown.headers.vary = "Accept";
  return {
    home,
    robots: exampleProbe(
      "/robots.txt",
      "User-agent: *\nAllow: /\nContent-Signal: search=yes, ai-input=yes, ai-train=no\nSitemap: https://example.com/sitemap.xml",
    ),
    sitemap: exampleProbe(
      "/sitemap.xml",
      '<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://example.com/</loc></url></urlset>',
      "application/xml",
    ),
    llms: {
      url: "https://example.com/llms.txt",
      status: 404,
      body: "Not found",
      headers: { "content-type": "text/plain" },
    },
    markdown,
    pricing: {
      url: "https://example.com/pricing.md",
      status: 404,
      body: "Not found",
      headers: { "content-type": "text/plain" },
    },
    pricingPage: exampleProbe(
      "/pricing",
      "<html><body><h1>Pricing</h1><h2>Example plan</h2><p>$20 per month, illustrative fixture, not a commercial offer.</p></body></html>",
      "text/html",
    ),
    security: exampleProbe(
      "/.well-known/security.txt",
      "Contact: https://example.com/security\nExpires: 2027-12-01T00:00:00Z",
    ),
    aiCatalog: {
      url: "https://example.com/.well-known/ai-catalog.json",
      status: 404,
      headers: {},
      body: "",
    },
    a2a: {
      url: "https://example.com/.well-known/agent-card.json",
      status: 404,
      headers: {},
      body: "",
    },
    agentSkills: {
      url: "https://example.com/.well-known/agent-skills/index.json",
      status: 404,
      headers: {},
      body: "",
    },
    apiCatalog: {
      url: "https://example.com/.well-known/api-catalog",
      status: 404,
      headers: {},
      body: "",
    },
    oauth: {
      url: "https://example.com/.well-known/oauth-protected-resource",
      status: 404,
      headers: {},
      body: "",
    },
    x402: { url: "https://example.com/.well-known/x402", status: 404, headers: {}, body: "" },
  };
}
export const exampleReport = analyze(
  "example.com",
  exampleObservations(),
  22,
  1260,
  new Date("2026-12-19T12:00:00.000Z"),
);
