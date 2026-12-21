import { normalizeDomain } from "../domain";
import type { Probe, Report, Requester } from "../types";
import {
  analyze,
  json,
  type Observations,
  validMarkdown,
  validOAuthMetadata,
  validSitemap,
} from "./analyze";
import {
  cardTypes,
  catalogCardEntries,
  validAgentCard,
  validCard,
  validServerCard,
} from "./declarations";
import { safeGet, validateTarget } from "./network";
import { attr, elements } from "./parse";

export const MAX_REQUESTS = 24;
export const SCAN_TIMEOUT_MS = 8_000;
const AI_CATALOG_ACCEPT = "application/ai-catalog+json, application/json;q=0.9";

// No deep crawl, no MCP tool calls, and no JavaScript execution.
export async function scanDomain(input: string, request?: Requester): Promise<Report> {
  const domain = normalizeDomain(input);
  const origin = `https://${domain}`;
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SCAN_TIMEOUT_MS);
  timer.unref();
  let count = 0;
  const observations: Observations = {};
  const consume = () => {
    if (count >= MAX_REQUESTS || controller.signal.aborted)
      throw new Error("Scan request/time budget reached.");
    count++;
  };
  const get = async (key: string, path: string, accept = "*/*") => {
    let url = "";
    try {
      url = validateTarget(new URL(path, origin).href).href;
      let probe: Probe;
      if (request) {
        consume();
        probe = await request(url, accept);
      } else probe = await safeGet(url, accept, controller.signal, consume);
      observations[key] = probe;
    } catch (error) {
      observations[key] = {
        url,
        status: 0,
        headers: {},
        body: "",
        error: error instanceof Error ? error.message : "Check unavailable.",
      };
    }
  };
  const batch = async (items: [string, string, string?][]) => {
    // Six concurrent requests per wave, with a shared eight-second hard deadline.
    for (let i = 0; i < items.length; i += 6) {
      await Promise.allSettled(
        items.slice(i, i + 6).map(([key, path, accept]) => get(key, path, accept)),
      );
    }
  };
  try {
    await batch([
      ["home", "/", "text/html"],
      ["robots", "/robots.txt"],
      ["sitemap", "/sitemap.xml"],
      ["llms", "/llms.txt"],
      ["markdown", "/", "text/markdown"],
      ["pricing", "/pricing.md"],
      ["aiCatalog", "/.well-known/ai-catalog.json", AI_CATALOG_ACCEPT],
      ["a2a", "/.well-known/agent-card.json"],
      [
        "apiCatalog",
        "/.well-known/api-catalog",
        "application/linkset+json, application/json;q=0.9",
      ],
      ["oauth", "/.well-known/oauth-protected-resource"],
      ["security", "/.well-known/security.txt"],
      ["x402", "/.well-known/x402"],
    ]);
    if (Object.values(observations).every((p) => p.status === 0)) {
      throw new Error(
        "We could not reach this public HTTPS domain. Check the spelling or try again later. IPv6-only sites are not supported yet.",
      );
    }
    const homeNodes = elements(observations.home?.status === 200 ? observations.home.body : "");
    const fallback: [string, string, string?][] = [];
    const sameSite = (raw: string) => {
      try {
        const url = new URL(raw, observations.home?.url || origin);
        const rootHost = new URL(observations.home?.url || origin).host;
        return url.protocol === "https:" &&
          url.host === rootHost &&
          !url.username &&
          !url.password &&
          !url.port
          ? url.href
          : null;
      } catch {
        return null;
      }
    };
    if (!validMarkdown(observations.markdown))
      fallback.push(["indexMarkdown", "/index.md"], ["fullMarkdown", "/llms-full.txt"]);
    const pricingLink = homeNodes
      .filter((n) => n.tagName === "a")
      .map((n) => sameSite(attr(n, "href")))
      .find((url) => url && /\/pricing\/?$/.test(new URL(url).pathname));
    if (pricingLink) fallback.push(["pricingPage", pricingLink, "text/html"]);
    const sitemapLink = observations.robots?.body.match(/^Sitemap:\s*(\S+)/im)?.[1];
    if (sitemapLink && !validSitemap(observations.sitemap)) {
      const url = sameSite(sitemapLink);
      if (url) fallback.push(["declaredSitemap", url]);
    }
    if (!validAgentCard(json(observations.a2a)))
      fallback.push(["legacyA2a", "/.well-known/agent.json"]);
    if (!validOAuthMetadata(observations.oauth))
      fallback.push(["oauthServer", "/.well-known/oauth-authorization-server"]);
    const apiHeader = observations.home?.headers.link?.match(
      /<([^>]+)>\s*;[^,]*rel\s*=\s*["']?service-desc/i,
    )?.[1];
    const apiLink = homeNodes.find(
      (n) => n.tagName === "link" && attr(n, "rel") === "service-desc",
    );
    const openapiUrl = sameSite(apiHeader || (apiLink ? attr(apiLink, "href") : ""));
    if ((apiHeader || apiLink) && openapiUrl)
      fallback.push(["openapi", openapiUrl, "application/json"]);
    const catalogHeader = observations.home?.headers.link?.match(
      /<([^>]+)>\s*;[^,]*?\brel\s*=\s*(?:"(?:[^"]*\s)?ai-catalog(?:\s[^"]*)?"|ai-catalog(?=\s*(?:[;,]|$)))/i,
    )?.[1];
    const catalogLink = homeNodes.find(
      (n) =>
        n.tagName === "link" && attr(n, "rel").toLowerCase().split(/\s+/).includes("ai-catalog"),
    );
    const advertised = catalogHeader || (catalogLink && attr(catalogLink, "href"));
    const advertisedUrl = advertised && absoluteUrl(advertised, observations.home?.url || origin);
    if (advertisedUrl && advertisedUrl !== observations.aiCatalog?.url)
      await get("advertisedCatalog", advertisedUrl, AI_CATALOG_ACCEPT);
    const linked = (catalog: Probe | undefined, kind: keyof typeof cardTypes) => {
      for (const entry of catalogCardEntries(json(catalog), kind)) {
        if (typeof entry.url !== "string") continue;
        const url = absoluteUrl(entry.url, catalog?.url || origin);
        if (url) return url;
      }
    };
    const mcpFallback: [string, string, string?][] = [
      ["mcpCatalog", "/.well-known/mcp/catalog.json"],
      ["mcpCard", "/.well-known/mcp/server-card.json", cardTypes.mcp],
      ["legacyMcpCard", "/.well-known/mcp-server-card", cardTypes.mcp],
    ];
    const catalogs = [observations.advertisedCatalog, observations.aiCatalog];
    const inCatalog = (kind: keyof typeof cardTypes) =>
      catalogs.some((catalog) =>
        catalogCardEntries(json(catalog), kind).some((entry) => validCard[kind](entry.data)),
      );
    const inlineMcp = inCatalog("mcp");
    const inlineA2a = inCatalog("a2a");
    const mcpUrls = inlineMcp
      ? []
      : catalogs.map((catalog) => linked(catalog, "mcp")).filter(Boolean);
    const a2aUrls = inlineA2a
      ? []
      : catalogs.map((catalog) => linked(catalog, "a2a")).filter(Boolean);
    const [mcpUrl] = mcpUrls;
    const [a2aUrl] = a2aUrls;
    if (a2aUrl) fallback.unshift(["linkedA2aCard", a2aUrl, cardTypes.a2a]);
    if (mcpUrl) fallback.unshift(["linkedMcpCard", mcpUrl, cardTypes.mcp]);
    else if (!inlineMcp) fallback.push(...mcpFallback);
    await batch(fallback);
    const protocolFallback: typeof fallback = [];
    if (a2aUrls[1] && a2aUrls[1] !== a2aUrl && !validAgentCard(json(observations.linkedA2aCard)))
      protocolFallback.push(["alternateLinkedA2aCard", a2aUrls[1], cardTypes.a2a]);
    if (mcpUrl && !validServerCard(json(observations.linkedMcpCard))) {
      if (mcpUrls[1] && mcpUrls[1] !== mcpUrl)
        protocolFallback.push(["alternateLinkedMcpCard", mcpUrls[1], cardTypes.mcp]);
      protocolFallback.push(...mcpFallback);
    }
    await batch(protocolFallback);
    if (
      !inlineMcp &&
      ![
        observations.linkedMcpCard,
        observations.alternateLinkedMcpCard,
        observations.mcpCard,
        observations.legacyMcpCard,
      ].some((probe) => validServerCard(json(probe)))
    ) {
      const secondary = catalogCardEntries(json(observations.mcpCatalog), "mcp").some((entry) =>
        validServerCard(entry.data),
      )
        ? undefined
        : linked(observations.mcpCatalog, "mcp");
      if (secondary) await get("secondaryLinkedMcpCard", secondary, cardTypes.mcp);
    }
    return analyze(domain, observations, count, Date.now() - started);
  } finally {
    clearTimeout(timer);
  }
}

function absoluteUrl(path: string, base: string): string | undefined {
  try {
    return new URL(path, base).href;
  } catch {
    return undefined;
  }
}
