import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ReportView } from "../components/report-view";
import { exampleReport } from "../lib/example";
import { generateFiles } from "../lib/generators";
import { MAX_REQUESTS, scanDomain } from "../lib/scanner";
import type { Probe } from "../lib/types";
import radar from "./december-radar-fixtures.json";

// Excerpts captured from the source URLs below on 2026-12-21.
const mintlifyUrl = "https://www.mintlify.com/llms.txt";
const mintlify = [
  "# Mintlify",
  "",
  "> Mintlify is the knowledge platform built for agents: self-updating documentation for startups, enterprises, and AI agents. This file indexes the markdown version of every page on www.mintlify.com. Append `.md` to any page URL (or send `Accept: text/markdown`) to get its markdown twin.",
  "",
  "## Docs",
  "",
  "- [Set up Mintlify](https://www.mintlify.com/docs/setup.md): connect an AI agent to Mintlify, or have it create a docs site or base",
].join("\n");
const cloudflareUrl = "https://developers.cloudflare.com/llms.txt";
const cloudflare = `# Cloudflare Developer Documentation

Explore guides and tutorials to start building on Cloudflare's platform.

> Each product below links to its own llms.txt, which contains a full index of that product's documentation pages and is the recommended way to explore a specific product's content.

## Application performance

- [Argo Smart Routing](https://developers.cloudflare.com/argo-smart-routing/llms.txt): Route web traffic across the fastest, most reliable network paths`;

const posthogCatalogUrl = "https://posthog.com/.well-known/ai-catalog.json";
const posthogCardUrl = "https://mcp.posthog.com/mcp/server-card";
const posthogCatalog = {
  specVersion: "0.9",
  entries: [
    {
      identifier: "urn:air:posthog.com:mcp",
      type: "application/mcp-server-card+json",
      url: posthogCardUrl,
    },
  ],
};
const posthogCard = {
  $schema: "https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json",
  name: "com.posthog/mcp",
  description:
    "Query analytics, manage feature flags and experiments, and investigate errors in PostHog.",
  version: "1.0.0",
  remotes: [{ type: "streamable-http", url: "https://mcp.posthog.com/mcp" }],
};

const shopifyStoreUrl = "https://partakefoods.com/";
const shopifyBootstrap =
  '<script>(()=>{var d="shopify:webmcp_adapter_loaded",n=Symbol.for("shopify.webmcp_adapter_loading");function s(c,a,{win:r=window,doc:o=document}={}){function p(){try{return r.localStorage.getItem(d)==="true"}catch{return!1}}function l(){try{r.localStorage.setItem(d,"true")}catch{}}function u(){return typeof(o.modelContext||r.navigator?.modelContext)?.registerTool=="function"}function f(){if(r[n]||!u())return;let t=o.head||o.getElementsByTagName("head")[0];if(!t)return;let e=o.createElement("script");e.type="module",e.crossOrigin="anonymous",a&&(e.integrity=a),e.src=c,e.addEventListener("load",l,{once:!0}),e.addEventListener("error",()=>{r[n]=!1},{once:!0}),t.appendChild(e),r[n]=!0}function _(t){let e=o.getElementById("shopify-origin-trials");if(!e||r.__shopifyOriginTrialsDone){t();return}e.addEventListener("load",t,{once:!0}),e.addEventListener("error",t,{once:!0})}function i(){_(()=>r.setTimeout(f,0))}function m(){o.addEventListener("DOMContentLoaded",i,{once:!0})}p()?i():m()}s("\\/\\/partakefoods.com\\/cdn\\/shopifycloud\\/storefront\\/assets\\/storefront\\/webmcp-1a9c24cf.js","sha256-Wo2tr0iuPRMsEN7h6Crb0CK+FRmZK14+\\/uBL3W0dFVg=");})();\n</script>';

const hereNowPricingUrl = "https://here.now/pricing.md";
const hereNowPricing = `# here.now pricing

Machine-readable pricing and limits for here.now.

Last updated: 2026-12-14
Canonical docs: https://here.now/docs#limits

## Anonymous

- Price: $0
- Account required: No
- Storage: Temporary Site storage only`;
const latestPricingUrl = "https://latest.sh/pricing.md";
const latestPricing = `---
title: "latest.sh pricing"
description: "latest.sh is free: the registry, the API, and the MCP server are all public and unmetered."
url: "https://latest.sh/pricing.md"
updated: "2026-12-21"
---

# latest.sh Pricing

> Source: Official pricing.md published by latest.sh | Last verified: 2026-12-21

## Tiers

### Free

- **Price:** Free
- **Model:** free
- **Billing:** none — no account, no API key, no signup`;

const check = (report: Awaited<ReturnType<typeof scanDomain>>, id: string) =>
  report.blocks.flatMap((b) => b.checks).find((c) => c.id === id);

function fixture(
  body: string,
  contentType: string,
  headers: Record<string, string> = {},
): Omit<Probe, "url"> {
  return { body, status: 200, headers: { "content-type": contentType, ...headers } };
}

function requester(probes: Record<string, Omit<Probe, "url">>) {
  return vi.fn(async (url: string): Promise<Probe> => {
    const response = probes[url] ?? { body: "", status: 404, headers: {} };
    return { url, ...response };
  });
}

function captured(...samples: { url: string; type: string; body: string | object }[]) {
  return Object.fromEntries(
    samples.map(({ url, type, body }) => [
      url,
      fixture(typeof body === "string" ? body : JSON.stringify(body), type),
    ]),
  );
}

describe("December standards radar adopters", () => {
  it.each([
    [mintlifyUrl, mintlify],
    [cloudflareUrl, cloudflare],
  ])("recognizes the published index at %s", async (url, body) => {
    const report = await scanDomain(
      new URL(url).hostname,
      requester({ [url]: fixture(body, "text/plain") }),
    );
    expect(check(report, "llms")).toMatchObject({ points: 8, url });
  });

  it.each([
    ["", "./setup.md"],
    ["Base URL: https://www.mintlify.com/docs\n\n", "setup.md"],
  ])("accepts relative links with Base URL %j", async (base, target) => {
    const body = mintlify
      .replace("## Docs", `${base}### Preamble heading\n\n## Docs\n\nA section summary.`)
      .replace("https://www.mintlify.com/docs/setup.md", target)
      .replace("- [Set up", "* [Set up");
    const request = requester({ [mintlifyUrl]: fixture(body, "text/plain") });
    const report = await scanDomain("www.mintlify.com", request);
    expect(check(report, "llms")?.points).toBe(8);
    expect(request.mock.calls.some(([url]) => new URL(url).pathname.endsWith("setup.md"))).toBe(
      false,
    );
  });

  it.each([
    ["without BOM, LF", "", "\n"],
    ["with BOM, LF", "\uFEFF", "\n"],
    ["without BOM, CRLF", "", "\r\n"],
    ["with BOM, CRLF", "\uFEFF", "\r\n"],
  ] as const)("scores a leading-BOM llms.txt equivalently: %s", async (_label, bom, newline) => {
    const body = bom + mintlify.replaceAll("\n", newline);
    const report = await scanDomain(
      "www.mintlify.com",
      requester({ [mintlifyUrl]: fixture(body, "text/plain") }),
    );
    expect(check(report, "llms")?.points).toBe(8);
  });

  it("discovers PostHog's cross-host card from its AI Catalog without calling the MCP remote", async () => {
    const request = requester({
      [posthogCatalogUrl]: fixture(JSON.stringify(posthogCatalog), "application/ai-catalog+json"),
      [posthogCardUrl]: fixture(JSON.stringify(posthogCard), "application/mcp-server-card+json"),
    });
    const report = await scanDomain("posthog.com", request);
    expect(check(report, "mcp")).toMatchObject({ points: 8, url: posthogCardUrl });
    expect(request).not.toHaveBeenCalledWith("https://mcp.posthog.com/mcp", expect.anything());
  });

  it("detects the static WebMCP API reference in a Shopify storefront bootstrap", async () => {
    const report = await scanDomain(
      "partakefoods.com",
      requester({
        [shopifyStoreUrl]: fixture(shopifyBootstrap, "text/html"),
      }),
    );
    expect(check(report, "webmcp")).toMatchObject({ points: 3, url: shopifyStoreUrl });
  });

  it.each([
    [hereNowPricingUrl, hereNowPricing],
    [latestPricingUrl, latestPricing],
  ])("recognizes the pricing convention at %s", async (url, body) => {
    const report = await scanDomain(
      new URL(url).hostname,
      requester({ [url]: fixture(body, "text/markdown") }),
    );
    expect(check(report, "pricing")).toMatchObject({ points: 8, url });
  });

  it.each([
    "describedby",
    "llms-txt",
  ])("follows one advertised scoped Mintlify index via %s", async (rel) => {
    const request = requester({
      "https://www.mintlify.com/": fixture("", "text/html", {
        link: `<https://example.net/llms.txt>; rel="describedby", </docs/llms.txt>; title="Docs, index"; rel="${rel}"`,
      }),
      ...captured(radar.mintlifyDocs),
    });
    const report = await scanDomain("www.mintlify.com", request);
    expect(check(report, "llms")).toMatchObject({ points: 8, url: radar.mintlifyDocs.url });
    expect(request).not.toHaveBeenCalledWith("https://example.net/llms.txt", expect.anything());
  });

  it("recognizes Quicknode's index with links under Optional", async () => {
    const report = await scanDomain("x402.quicknode.com", requester(captured(radar.quicknode)));
    expect(check(report, "llms")).toMatchObject({ points: 8, url: radar.quicknode.url });
  });

  it("accepts Pilcrino's list-based pricing", async () => {
    const report = await scanDomain("pilcrino.com", requester(captured(radar.pilcrino)));
    expect(check(report, "pricing")).toMatchObject({ points: 8, url: radar.pilcrino.url });
  });

  it.each([
    [radar.agentValley, 7],
    [radar.attio, 4],
  ] as const)("scores the direct A2A card at $0.url", async (sample, points) => {
    const request = requester(captured(sample));
    const report = await scanDomain(new URL(sample.url).hostname, request);
    expect(check(report, "a2a")).toMatchObject({ points, url: sample.url });
    expect(request).not.toHaveBeenCalledWith(
      sample.body.supportedInterfaces[0].url,
      expect.anything(),
    );
  });

  it.each([
    [radar.tensorpassDocs, radar.tensorpassDocs.url],
    [radar.tensorpassConnector, radar.tensorpassConnector.url],
  ] as const)("finds a qualifying TensorPass card when available at $1", async (sample, url) => {
    const request = requester(captured(radar.tensorpassCatalog, sample));
    const report = await scanDomain("tensorpass.app", request);
    expect(check(report, "mcp")).toMatchObject({ points: 8, url });
    expect(report.requests).toBeLessThanOrEqual(MAX_REQUESTS);
  });

  it("shows that latest.sh's catalog found a legacy card, not a current Server Card", async () => {
    const report = await scanDomain(
      "latest.sh",
      requester(captured(radar.latestCatalog, radar.latestLegacy)),
    );
    expect(check(report, "mcp")).toMatchObject({ points: 0, url: radar.latestLegacy.url });
    expect(check(report, "mcp")?.evidence).toContain(
      "A legacy MCP card was found through a catalog",
    );
    const markup = renderToStaticMarkup(createElement(ReportView, { report, demo: true }));
    expect(markup.match(/id="check-mcp"[^>]*><summary>.*?<\/summary>/)?.[0]).toContain(
      'Legacy card</span><span class="check-points">0/8',
    );
    expect(markup).toContain("<strong>Legacy MCP card found, not scored.</strong>");
    expect(check(report, "mcp")?.fix).toBe(
      "Update the linked MCP card to the v1 remote Server Card schema ($schema, namespaced name, description, version and remotes) so it can be scored.",
    );
    expect(markup).not.toContain("No MCP discovery signal detected in this scan.");
  });

  it.each([
    radar.render,
    radar.cloudflare,
  ])("detects WebMCP in the live script at $url", async (sample) => {
    const report = await scanDomain(new URL(sample.url).hostname, requester(captured(sample)));
    expect(check(report, "webmcp")).toMatchObject({ points: 3, url: sample.url });
  });
});

describe("December discovery and presence rules", () => {
  const home = "https://example.com/";
  const catalog = `${home}metadata/discovery.json`;
  const agent = `${home}metadata/travel.json`;
  const type = "application/a2a-agent-card+json";
  const card = generateFiles(exampleReport)[2].content;

  it.each([
    [
      "header",
      "",
      '</sitemap.xml>; rel="sitemap", </metadata/discovery.json>; rel="alternate ai-catalog"',
    ],
    ["html", '<link rel="alternate ai-catalog" href="/metadata/discovery.json">', ""],
    ["relative header", '<base href="/ignored/">', '<metadata/discovery.json>; rel="ai-catalog"'],
    [
      "relative HTML",
      '<base href="/metadata/"><base href="/ignored/"><link rel="alternate ai-catalog" href="discovery.json">',
      "",
    ],
  ])("discovers a linked A2A card through the advertised %s catalog", async (_source, html, link) => {
    const request = requester({
      [home]: fixture(html, "text/html", link ? { link } : {}),
      [catalog]: fixture(
        JSON.stringify({
          specVersion: "0.9",
          entries: [{ identifier: "urn:air:example.com:travel:a2a", type, url: "travel.json" }],
        }),
        "application/ai-catalog+json",
      ),
      [agent]: fixture(card, "application/json"),
    });
    const report = await scanDomain("example.com", request);
    expect(check(report, "a2a")).toMatchObject({ points: 7, url: agent });
    expect(report.requests).toBeLessThanOrEqual(MAX_REQUESTS);
  });

  it("resolves a scoped llms.txt from the HTML base URL", async () => {
    const request = requester({
      "https://www.mintlify.com/": fixture(
        '<base href="/docs/"><link rel="describedby" href="llms.txt">',
        "text/html",
      ),
      ...captured(radar.mintlifyDocs),
    });
    const report = await scanDomain("www.mintlify.com", request);
    expect(check(report, "llms")).toMatchObject({ points: 8, url: radar.mintlifyDocs.url });
  });

  it("recognizes inline A2A metadata without probing the agent endpoint", async () => {
    const url = `${home}.well-known/ai-catalog.json`;
    const request = requester({
      [url]: fixture(
        JSON.stringify({
          specVersion: "0.9",
          entries: [{ identifier: "urn:air:example.com:travel:a2a", type, data: JSON.parse(card) }],
        }),
        "application/ai-catalog+json",
      ),
    });
    const report = await scanDomain("example.com", request);
    expect(check(report, "a2a")).toMatchObject({ points: 7, url });
    expect(request).not.toHaveBeenCalledWith(
      JSON.parse(card).supportedInterfaces[0].url,
      expect.anything(),
    );
  });

  it.each(["inline", "linked"])("scores incomplete %s A2A metadata as partial", async (source) => {
    const url = `${home}.well-known/ai-catalog.json`;
    const partial = { name: "Travel", description: "A travel agent", skills: [], url: agent };
    const report = await scanDomain(
      "example.com",
      requester({
        [url]: fixture(
          JSON.stringify({
            specVersion: "0.9",
            entries: [
              {
                identifier: "urn:air:example.com:travel:a2a",
                type,
                ...(source === "inline" ? { data: partial } : { url: agent }),
              },
            ],
          }),
          "application/ai-catalog+json",
        ),
        [agent]: fixture(JSON.stringify(partial), "application/json"),
      }),
    );
    expect(check(report, "a2a")).toMatchObject({
      points: 4,
      status: "partial",
      url: source === "inline" ? url : agent,
    });
  });

  it.each([
    ['<script type="module">const context = document.modelContext;</script>', 3],
    ["<script>const context = navigator.modelContext;</script>", 3],
    [
      '<code>navigator.modelContext</code><script type="application/json">"document.modelContext"</script>',
      0,
    ],
    [
      '<script>self.__next_f.push([1,"const modelContext = navigator.modelContext;"]); /* document.modelContext */</script>',
      0,
    ],
    ["<script>const pattern = /document.modelContext/;</script>", 0],
    [`<script>const value = \`\${document.modelContext}\`;</script>`, 3],
    ["<script>const pattern = /[//]/; navigator.modelContext;</script>", 3],
    ["<script>window.toolManager.registerTool(tool);</script>", 3],
    ['<script type="module">await window?.toolManager?.registerTool(tool);</script>', 3],
    ["<script>const manager = self.toolManager; manager.registerTool(tool);</script>", 3],
    ["<script>const { registerTool } = globalThis.toolManager;</script>", 3],
    ['<script>window.toolManager.setActiveTool("pen");</script>', 0],
    ["<script>editor.toolManager.registerTool(pen);</script>", 0],
    ["<script>editor.window.toolManager.registerTool(pen);</script>", 0],
    ["<script>toolManager.registerTool(pen);</script>", 0],
    ["<script>window.toolManager; // registerTool</script>", 0],
    ['<script src="/app.js">window.toolManager.registerTool(tool);</script>', 0],
  ])("recognizes static WebMCP evidence: %s", async (html, points) => {
    const report = await scanDomain(
      "example.com",
      requester({ [home]: fixture(html, "text/html") }),
    );
    expect(check(report, "webmcp")?.points).toBe(points);
  });

  it("names the detected WebMCP API without extra requests", async () => {
    const run = async (script: string) => {
      const request = vi.fn(requester({ [home]: fixture(script, "text/html") }));
      const report = await scanDomain("example.com", request);
      return { evidence: check(report, "webmcp")?.evidence, requests: request.mock.calls.length };
    };
    const baseline = await run("<p>No scripts</p>");
    for (const [script, api] of [
      ["<script>window.toolManager.registerTool(tool);</script>", "toolManager"],
      ["<script>document.modelContext.registerTool(tool);</script>", "modelContext"],
    ]) {
      const result = await run(script);
      expect(result.evidence).toContain(`A ${api} reference`);
      expect(result.requests).toBe(baseline.requests);
    }
  });

  it.each([
    ["Contact us for a quote. Contracts are billed annually in arrears.", 8],
    ["404: Not found", 0],
    ["<html><h1>Not found</h1></html>", 0],
    ["", 0],
  ])("does not require pricing syntax in %j", async (body, points) => {
    const report = await scanDomain(
      "example.com",
      requester({ [`${home}pricing.md`]: fixture(body, "text/plain") }),
    );
    expect(check(report, "pricing")?.points).toBe(points);
  });
});
