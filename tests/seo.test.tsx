import { readFileSync } from "node:fs";
import type { Metadata } from "next";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import AgentCardPage, { metadata as agentCard } from "../app/agent-card/page";
import { metadata as example } from "../app/example/page";
import LlmsTxtPage, { metadata as llmsTxt } from "../app/llms-txt/page";
import McpServerCardPage, { metadata as mcpServerCard } from "../app/mcp-server-card/page";
import Home from "../app/page";
import PricingMdPage, { metadata as pricingMd } from "../app/pricing-md/page";
import WebMcpX402Page, { metadata as webMcpX402 } from "../app/webmcp-x402/page";
import { attr, elements, scriptText, sitemapLocations, textOf } from "../lib/scanner/parse";

vi.mock("@/components/scan-form", () => ({ ScanForm: () => null }));

const origin = "https://readyforagents.dev";
const cases: [string, Metadata, () => ReactElement, string, string?][] = [
  ["/llms-txt", llmsTxt, LlmsTxtPage, "https://llmstxt.org/llms.txt"],
  [
    "/agent-card",
    agentCard,
    AgentCardPage,
    "https://a2a-protocol.org/v1.0.0/specification/#85-sample-agent-card",
  ],
  ["/pricing-md", pricingMd, PricingMdPage, "https://resend.com/pricing.md"],
  [
    "/mcp-server-card",
    mcpServerCard,
    McpServerCardPage,
    "https://www.tldraw.com/api/app/mcp/server-card",
    "/example",
  ],
  [
    "/webmcp-x402",
    webMcpX402,
    WebMcpX402Page,
    "https://github.com/x402-foundation/x402/blob/main/specs/x402-specification-v2.md",
    "/example",
  ],
];

function jsonLd(nodes: ReturnType<typeof elements>) {
  const script = nodes.find(
    (node) => node.tagName === "script" && attr(node, "type") === "application/ld+json",
  );
  return script && JSON.parse(scriptText(script));
}

describe("public search metadata", () => {
  it("lists the example and landing pages without marking the example noindex", () => {
    const sitemap = readFileSync(new URL("../public/sitemap.xml", import.meta.url), "utf8");
    expect(sitemapLocations(sitemap)).toEqual(
      expect.arrayContaining(["/example", ...cases.map(([path]) => path)].map((p) => origin + p)),
    );
    expect(example.alternates?.canonical).toBe("/example");
    expect(example.robots).not.toMatchObject({ index: false });
  });

  it("describes the home scanner and links to each standard", () => {
    const nodes = elements(renderToStaticMarkup(<Home />));
    expect(jsonLd(nodes)).toMatchObject({
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      url: origin,
    });
    const allLinks = nodes.filter((node) => node.tagName === "a").map((node) => attr(node, "href"));
    expect(allLinks).toEqual(expect.arrayContaining(cases.map(([path]) => path)));
    expect(nodes.some((node) => attr(node, "id") === "scan")).toBe(true);
  });

  it.each(
    cases,
  )("%s describes its visible page and links to the existing tools", (path, metadata, Page, source, examplePath = "/example#files") => {
    const nodes = elements(renderToStaticMarkup(<Page />));
    const heading = nodes.find((node) => node.tagName === "h1");
    expect(heading && textOf(heading)).toBe(metadata.title);
    expect(metadata.alternates?.canonical).toBe(path);
    expect(jsonLd(nodes)).toMatchObject({
      "@context": "https://schema.org",
      "@type": "WebPage",
      url: origin + path,
      name: metadata.title,
      description: metadata.description,
    });
    const links = nodes.filter((node) => node.tagName === "a").map((node) => attr(node, "href"));
    expect(links).toEqual(expect.arrayContaining(["/#scan", examplePath, "/methodology", source]));
  });
});
