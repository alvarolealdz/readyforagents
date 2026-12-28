import { normalizeDomain } from "../domain";
import type { Probe, Report, Requester } from "../types";
import {
  analyze,
  json,
  type Observations,
  validLlms,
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
import { MAX_REQUESTS, SCAN_BUDGET_ERROR } from "./limits";
import { safeGet, validateTarget } from "./network";
import { attr, elements, linkTargets } from "./parse";

export { MAX_REQUESTS } from "./limits";
export const SCAN_TIMEOUT_MS = 8_000;
export const MAX_CONCURRENT_REQUESTS = 6;
const AI_CATALOG_ACCEPT = "application/ai-catalog+json, application/json;q=0.9";
type ScanOptions = {
  wrapNetwork?: (request: Requester, fetchRobots: Requester) => Requester;
  onRequest?: () => void;
  onObservations?: (observations: Observations) => void;
  allow?: (url: URL, fetchRobots: Requester) => Promise<boolean>;
};

// No deep crawl, no MCP tool calls, and no JavaScript execution.
export async function scanDomain(
  input: string,
  request?: Requester,
  options?: ScanOptions,
): Promise<Report> {
  const domain = normalizeDomain(input);
  const origin = `https://${domain}`;
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SCAN_TIMEOUT_MS);
  timer.unref();
  let count = 0;
  const observations: Observations = {};
  const consume = () => {
    if (count >= MAX_REQUESTS || controller.signal.aborted) throw new Error(SCAN_BUDGET_ERROR);
    count++;
  };
  const fetchRobots: Requester = (url, accept) =>
    safeGet(url, accept, controller.signal, consume, { onRequest: options?.onRequest });
  const allow = options?.allow;
  const fetchPublic: Requester = (url, accept) =>
    safeGet(url, accept, controller.signal, consume, {
      onRequest: options?.onRequest,
      allow: allow && ((target) => allow(target, fetchRobots)),
    });
  const liveRequest = options?.wrapNetwork?.(fetchPublic, fetchRobots) ?? fetchPublic;
  const get = async (key: string, path: string, accept = "*/*") => {
    let url = "";
    try {
      url = validateTarget(new URL(path, origin).href).href;
      if (controller.signal.aborted) throw new Error(SCAN_BUDGET_ERROR);
      let probe: Probe;
      if (request) {
        consume();
        probe = await request(url, accept);
      } else probe = await liveRequest(url, accept);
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
    for (let i = 0; i < items.length; i += MAX_CONCURRENT_REQUESTS) {
      await Promise.allSettled(
        items
          .slice(i, i + MAX_CONCURRENT_REQUESTS)
          .map(([key, path, accept]) => get(key, path, accept)),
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
      ["agentSkills", "/.well-known/agent-skills/index.json", "application/json"],
    ]);
    if (Object.values(observations).every((p) => p.status === 0)) {
      throw new Error(
        "We could not reach this public HTTPS domain. Check the spelling or try again later. IPv6-only sites are not supported yet.",
      );
    }
    const homeNodes = elements(observations.home?.status === 200 ? observations.home.body : "");
    const fallback: [string, string, string?][] = [];
    const additionalDiscovery: typeof fallback = [];
    const homeUrl = observations.home?.url || origin;
    const base = homeNodes.find(
      (node) =>
        node.tagName === "base" && node.attrs.some((attribute) => attribute.name === "href"),
    );
    const htmlBase = (base && absoluteUrl(attr(base, "href"), homeUrl)) || homeUrl;
    const sameSite = (raw: string) => {
      try {
        const url = new URL(raw, homeUrl);
        const rootHost = new URL(homeUrl).host;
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
    const homepageLinks = (relation: string) =>
      [
        ...linkTargets(observations.home?.headers.link ?? "", relation).map((href) =>
          absoluteUrl(href, homeUrl),
        ),
        ...homeNodes
          .filter(
            (n) =>
              n.tagName === "link" && attr(n, "rel").toLowerCase().split(/\s+/).includes(relation),
          )
          .map((n) => {
            const href = attr(n, "href");
            return href ? absoluteUrl(href, htmlBase) : undefined;
          }),
      ].filter((url): url is string => !!url);
    if (!validLlms(observations.llms)) {
      const scoped = [...homepageLinks("describedby"), ...homepageLinks("llms-txt")]
        .map(sameSite)
        .find((url) => {
          if (!url) return false;
          const { pathname } = new URL(url);
          return pathname.endsWith("/llms.txt") && pathname !== "/llms.txt";
        });
      if (scoped) additionalDiscovery.push(["declaredLlms", scoped]);
    }
    const needsMarkdownFallback = !validMarkdown(observations.markdown);
    if (needsMarkdownFallback) fallback.push(["indexMarkdown", "/index.md"]);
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
    const [advertisedUrl] = homepageLinks("ai-catalog");
    if (advertisedUrl && advertisedUrl !== observations.aiCatalog?.url)
      await get("advertisedCatalog", advertisedUrl, AI_CATALOG_ACCEPT);
    const linked = (catalog: Probe | undefined, kind: keyof typeof cardTypes) => {
      const urls = new Set<string>();
      for (const entry of catalogCardEntries(json(catalog), kind)) {
        if (typeof entry.url !== "string") continue;
        const url = absoluteUrl(entry.url, catalog?.url || origin);
        if (url) urls.add(url);
        if (urls.size === 2) break;
      }
      return [...urls];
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
    const candidateUrls = (kind: keyof typeof cardTypes) => {
      const [advertised, wellKnown] = catalogs.map((catalog) => linked(catalog, kind));
      return [
        ...new Set([advertised[0], wellKnown[0], advertised[1], wellKnown[1]].filter(Boolean)),
      ];
    };
    const [mcpUrl, mcpAlternate] = inlineMcp ? [] : candidateUrls("mcp");
    const [a2aUrl, a2aAlternate] = inlineA2a ? [] : candidateUrls("a2a");
    if (mcpUrl) fallback.unshift(["linkedMcpCard", mcpUrl, cardTypes.mcp]);
    else if (!inlineMcp) fallback.push(...mcpFallback);
    await batch(fallback);
    if (mcpUrl && !validServerCard(json(observations.linkedMcpCard))) await batch(mcpFallback);
    if (needsMarkdownFallback && !validMarkdown(observations.indexMarkdown))
      additionalDiscovery.push(["fullMarkdown", "/llms-full.txt"]);
    if (
      !inlineMcp &&
      ![observations.linkedMcpCard, observations.mcpCard, observations.legacyMcpCard].some(
        (probe) => validServerCard(json(probe)),
      )
    ) {
      const secondary = catalogCardEntries(json(observations.mcpCatalog), "mcp").some((entry) =>
        validServerCard(entry.data),
      )
        ? undefined
        : linked(observations.mcpCatalog, "mcp")[0];
      if (secondary) await get("secondaryLinkedMcpCard", secondary, cardTypes.mcp);
      if (mcpAlternate && !validServerCard(json(observations.secondaryLinkedMcpCard)))
        additionalDiscovery.unshift(["alternateLinkedMcpCard", mcpAlternate, cardTypes.mcp]);
    }
    if (a2aUrl) additionalDiscovery.unshift(["linkedA2aCard", a2aUrl, cardTypes.a2a]);
    await batch(additionalDiscovery);
    if (a2aAlternate && !validAgentCard(json(observations.linkedA2aCard)))
      await get("alternateLinkedA2aCard", a2aAlternate, cardTypes.a2a);
    return analyze(domain, observations, count, Date.now() - started);
  } finally {
    clearTimeout(timer);
    options?.onObservations?.(observations);
  }
}

function absoluteUrl(path: string, base: string): string | undefined {
  try {
    return new URL(path, base).href;
  } catch {
    return undefined;
  }
}
