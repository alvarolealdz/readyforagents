import type { Block, Check, Probe, Report, SiteMetadata } from "../types";
import { COOLDOWN_MS, scoreBand } from "../types";
import {
  attr,
  cleanMarkdown,
  elements,
  jsonObject,
  retrievalAllowed,
  scriptText,
  sitemapLocations,
  textOf,
} from "./parse";

export type Observations = Record<string, Probe>;
export const SOURCES = {
  robots: "https://www.rfc-editor.org/rfc/rfc9309",
  signals: "https://contentsignals.org/",
  sitemap: "https://www.sitemaps.org/protocol.html",
  llms: "https://llmstxt.org/",
  links: "https://www.rfc-editor.org/rfc/rfc8288",
  pricing:
    "https://github.com/ItamarZand88/awesome-agent-conventions/tree/main/conventions/pricing-md",
  schema: "https://schema.org/SoftwareApplication",
  mcp: "https://github.com/modelcontextprotocol/ext-server-card/blob/main/docs/discovery.md",
  a2a: "https://a2a-protocol.org/latest/specification/",
  api: "https://www.rfc-editor.org/rfc/rfc9727",
  webmcp: "https://webmachinelearning.github.io/webmcp/",
  tls: "https://www.rfc-editor.org/rfc/rfc6797",
  oauth: "https://www.rfc-editor.org/rfc/rfc9728",
  security: "https://www.rfc-editor.org/rfc/rfc9116",
  x402: "https://github.com/x402-foundation/x402/blob/main/specs/x402-specification-v2.md",
};
const ok = (p?: Probe) => p?.status === 200 && !p.error;
const isText = (p?: Probe) =>
  ok(p) &&
  /text\/(plain|markdown)/i.test(p?.headers["content-type"] ?? "") &&
  !/<(?:!doctype|html)\b/i.test(p?.body ?? "");
export const json = (p?: Probe) => (ok(p) ? jsonObject(p?.body ?? "") : null);
export const validMarkdown = (p?: Probe) => !!p && isText(p) && cleanMarkdown(p.body);
export const validSitemap = (p?: Probe) => !!p && ok(p) && !!sitemapLocations(p.body);
export function validOAuthMetadata(p?: Probe) {
  const value = json(p);
  return (
    !!value &&
    ((typeof value.resource === "string" && /^https:\/\//.test(value.resource)) ||
      (typeof value.issuer === "string" && /^https:\/\//.test(value.issuer)))
  );
}
const unreadable = (p?: Probe) =>
  !!p && (!!p.error || p.status === 0 || (p.status >= 400 && ![404, 410].includes(p.status)));
// A denial, throttling or outage cannot establish that an optional signal is absent.
const unavailable = (probes: (Probe | undefined)[]) =>
  probes.some(unreadable) || probes.every((p) => !p);
const evidence = (p?: Probe) =>
  !p
    ? "Not requested within the scan budget."
    : p.error
      ? p.error
      : `HTTP ${p.status} · ${(p.headers["content-type"] ?? "no Content-Type").split(";")[0]}`;

function check(
  id: string,
  label: string,
  max: number,
  points: number,
  detail: string,
  fix: string,
  source: string,
  probes: (Probe | undefined)[],
  note?: string,
): Check {
  const status: Check["status"] =
    points === max
      ? "pass"
      : points > 0
        ? "partial"
        : unavailable(probes)
          ? "not-evaluable"
          : "fail";
  return {
    id,
    label,
    max,
    points,
    status,
    evidence: detail,
    fix:
      status === "not-evaluable"
        ? "This check could not be read reliably. Review access restrictions or retry later before changing your site."
        : note
          ? `${fix} ${note}`
          : fix,
    source,
    url:
      (status === "not-evaluable" ? probes.find((p) => p?.url && unreadable(p)) : undefined)?.url ??
      probes.find((p) => p?.url)?.url,
  };
}

export function validAgentCard(value: Record<string, unknown> | null): boolean {
  return (
    !!value &&
    typeof value.name === "string" &&
    !!value.name.trim() &&
    typeof value.description === "string" &&
    !!value.description.trim() &&
    typeof value.version === "string" &&
    Array.isArray(value.supportedInterfaces) &&
    value.supportedInterfaces.length > 0 &&
    value.supportedInterfaces.every((item: unknown) => {
      if (!item || typeof item !== "object") return false;
      const entry = item as Record<string, unknown>;
      return (
        typeof entry.url === "string" &&
        /^https:\/\//.test(entry.url) &&
        ["JSONRPC", "HTTP+JSON", "GRPC"].includes(String(entry.protocolBinding)) &&
        typeof entry.protocolVersion === "string"
      );
    }) &&
    !!value.capabilities &&
    typeof value.capabilities === "object" &&
    Array.isArray(value.defaultInputModes) &&
    value.defaultInputModes.length > 0 &&
    Array.isArray(value.defaultOutputModes) &&
    value.defaultOutputModes.length > 0 &&
    Array.isArray(value.skills) &&
    value.skills.length > 0 &&
    value.skills.every((s: unknown) => {
      const skill = s as Record<string, unknown> | null;
      return (
        skill &&
        ["id", "name", "description"].every(
          (key) => typeof skill[key] === "string" && !!skill[key],
        ) &&
        Array.isArray(skill.tags)
      );
    })
  );
}
export function validServerCard(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const card = value as Record<string, unknown>;
  return (
    typeof card.name === "string" &&
    typeof card.version === "string" &&
    ((Array.isArray(card.remotes) && card.remotes.length > 0) ||
      (Array.isArray(card.packages) && card.packages.length > 0))
  );
}
export function catalogCardEntries(
  value: Record<string, unknown> | null,
): Record<string, unknown>[] {
  if (!Array.isArray(value?.entries)) return [];
  return value.entries.filter(
    (entry: unknown) =>
      entry &&
      typeof entry === "object" &&
      (entry as Record<string, unknown>).type === "application/mcp-server-card+json",
  ) as Record<string, unknown>[];
}

export function metadataFrom(probes: Observations, domain: string): SiteMetadata {
  const home = probes.home;
  const nodes = elements(ok(home) ? home.body : "");
  const title = nodes.find((e) => e.tagName === "title");
  const description = nodes.find(
    (e) => e.tagName === "meta" && attr(e, "name").toLowerCase() === "description",
  );
  const links: SiteMetadata["links"] = [];
  const origin = `https://${domain}`;
  for (const node of nodes.filter((e) => e.tagName === "a")) {
    try {
      const url = new URL(attr(node, "href"), home?.url || origin);
      if (
        url.protocol !== "https:" ||
        url.host !== new URL(home?.url || origin).host ||
        url.username ||
        url.password
      )
        continue;
      url.hash = "";
      url.search = "";
      if (
        url.href.length > 1000 ||
        links.some((link) => link.url === url.href) ||
        links.length >= 24
      )
        continue;
      const text = textOf(node).slice(0, 100);
      if (text) links.push({ title: text, url: url.href });
    } catch {
      /* Malformed navigation is ignored, never fetched. */
    }
  }
  const pricingNodes = ok(probes.pricingPage) ? elements(probes.pricingPage.body) : [];
  const priceBlocks = pricingNodes
    .filter((e) => ["p", "li", "h2", "h3", "td"].includes(e.tagName))
    .map(textOf)
    .filter((s) =>
      /(?:[$€£]\s*\d|\b\d+(?:\.\d+)?\s*(?:USD|EUR|GBP)\b|\bfree\b|\/mo(?:nth)?|per month)/i.test(s),
    );
  return {
    name: title ? textOf(title).slice(0, 100) || domain : domain,
    description: description ? attr(description, "content").slice(0, 350) : "",
    links,
    pricingExcerpt: [...new Set(priceBlocks)].slice(0, 8).join("\n").slice(0, 1400),
  };
}

export function analyze(
  domain: string,
  p: Observations,
  requests = 0,
  durationMs = 0,
  now = new Date(),
): Report {
  const root = p.home;
  const html = ok(root) ? root.body : "";
  const nodes = elements(html);
  const homeText = nodes
    .filter((e) => e.tagName === "body")
    .map(textOf)
    .join(" ");
  const blocked =
    /just a moment|verify you are human|checking your browser|access denied|enable javascript and cookies/i.test(
      homeText.slice(0, 2000),
    );
  const metadata = metadataFrom(p, domain);
  const robots = p.robots;
  const robotsValid = isText(robots) && /^\s*user-agent\s*:\s*\S/im.test(robots.body);
  const retrieval = robotsValid && retrievalAllowed(robots.body);
  const signals =
    robotsValid &&
    /(?:^|\n)\s*Content-Signal\s*:\s*(?:[^\n]*(?:ai-train|search|ai-input)\s*=\s*(?:yes|no))/i.test(
      robots.body,
    );
  const sitemap = [p.sitemap, p.declaredSitemap].find(validSitemap);
  const llms = p.llms;
  const llmsExists = isText(llms);
  const llmsFull =
    llmsExists &&
    /^#\s+\S/m.test(llms.body) &&
    /^>\s+\S/m.test(llms.body) &&
    /^##\s+\S/m.test(llms.body) &&
    /^\s*-\s+\[[^\]]+\]\([^)]+\)/m.test(llms.body);
  const discovered =
    /rel\s*=\s*["']?(?:describedby|api-catalog)\b/i.test(root?.headers.link ?? "") ||
    /rel\s*=\s*["']?alternate\b[^,]*type\s*=\s*["']?text\/markdown/i.test(
      root?.headers.link ?? "",
    ) ||
    nodes.some(
      (e) =>
        e.tagName === "link" &&
        !!attr(e, "href") &&
        (attr(e, "rel")
          .split(/\s+/)
          .some((r) => ["describedby", "api-catalog"].includes(r)) ||
          (attr(e, "rel") === "alternate" && attr(e, "type") === "text/markdown")),
    );
  const markdown = [p.markdown, p.indexMarkdown, p.fullMarkdown].find(validMarkdown);
  const pricing = p.pricing;
  const pricingFull =
    isText(pricing) &&
    cleanMarkdown(pricing.body) &&
    /(?:\|.+\||[$€£]\s*\d|\bfree\b|\b\d+\s*(USD|EUR|GBP)\b)/i.test(pricing.body);
  const pricePartial = !!metadata.pricingExcerpt && ok(p.pricingPage);
  let schema = false;
  for (const element of nodes.filter(
    (e) => e.tagName === "script" && attr(e, "type").toLowerCase() === "application/ld+json",
  )) {
    try {
      const value: unknown = JSON.parse(scriptText(element));
      const typed = (item: unknown): boolean =>
        !!item &&
        typeof item === "object" &&
        ("@type" in item ||
          ("@graph" in item &&
            Array.isArray(item["@graph"]) &&
            item["@graph"].some((v: unknown) => v && typeof v === "object" && "@type" in v)));
      if (Array.isArray(value) ? value.some(typed) : typed(value)) schema = true;
    } catch {
      /* A broken script does not pass. */
    }
  }
  const inlineCard = [p.aiCatalog, p.mcpCatalog].find((probe) =>
    catalogCardEntries(json(probe)).some((entry) => validServerCard(entry.data)),
  );
  const mcpCard = [p.mcpCard, p.legacyMcpCard, p.linkedMcpCard, p.secondaryLinkedMcpCard].find(
    (probe) => validServerCard(json(probe)),
  );
  const mcp = inlineCard || mcpCard;
  const a2a = json(p.a2a);
  const a2aPartial = [p.a2a, p.legacyA2a].find((probe) => {
    const card = json(probe);
    return (
      card &&
      typeof card.name === "string" &&
      typeof card.description === "string" &&
      Array.isArray(card.skills) &&
      (typeof card.url === "string" || Array.isArray(card.supportedInterfaces))
    );
  });
  const api = json(p.apiCatalog);
  const apiCatalog = api && Array.isArray(api.linkset) && api.linkset.length > 0;
  const openapi = json(p.openapi);
  const hasOpenapi =
    openapi &&
    (typeof openapi.openapi === "string" || openapi.swagger === "2.0") &&
    !!openapi.paths;
  const webmcp = nodes.some(
    (e) => e.tagName === "form" && !!attr(e, "toolname") && !!attr(e, "tooldescription"),
  );
  const tls = root && root.status > 0;
  const hsts =
    tls && /max-age\s*=\s*[1-9]\d*/i.test(root.headers["strict-transport-security"] ?? "");
  const oauth = [p.oauth, p.oauthServer].find(validOAuthMetadata);
  const security = p.security;
  const expires = isText(security)
    ? security.body.match(/^Expires:\s*(.+)$/im)?.[1]?.trim()
    : undefined;
  const contact = isText(security) && /^Contact:\s*(?:mailto:|https:\/\/)\S+/im.test(security.body);
  const validSecurity =
    contact &&
    expires &&
    Number.isFinite(Date.parse(expires)) &&
    Date.parse(expires) > now.getTime();
  let paymentHeader = false;
  let paymentProbe: Probe | undefined;
  for (const probe of Object.values(p)) {
    if (probe.status !== 402 || !probe.headers["payment-required"]) continue;
    try {
      const value = jsonObject(
        Buffer.from(probe.headers["payment-required"], "base64").toString("utf8"),
      );
      if (value?.x402Version === 2 && Array.isArray(value.accepts) && value.accepts.length > 0) {
        paymentHeader = true;
        paymentProbe = probe;
      }
    } catch {
      /* Not a valid x402 v2 header. */
    }
  }
  const x402 = json(p.x402);
  const paymentDraft =
    x402?.x402Version === 2 &&
    ((Array.isArray(x402.resources) && x402.resources.length > 0) ||
      (Array.isArray(x402.accepts) && x402.accepts.length > 0));
  const blocks: Block[] = [
    {
      id: "discovery",
      label: "Discovery",
      description: "Can agents find your entry points?",
      checks: [
        check(
          "robots",
          "Robots & content signals",
          8,
          (retrieval ? 4 : 0) + (signals ? 4 : 0),
          `${evidence(robots)}. Retrieval access: ${retrieval ? "no blanket block detected" : "not established"}. Content-Signal: ${signals ? "found" : "not found"}.`,
          "Publish text/plain robots.txt with explicit retrieval policy and Content-Signal preferences. Access preferences are your choice, not a security flaw.",
          SOURCES.robots,
          [robots],
        ),
        check(
          "sitemap",
          "XML sitemap",
          5,
          sitemap ? 5 : 0,
          sitemap ? `Valid sitemap at ${sitemap.url}` : evidence(p.sitemap),
          "Publish a valid XML sitemap or declare one in robots.txt.",
          SOURCES.sitemap,
          [sitemap, p.sitemap, p.declaredSitemap],
        ),
        check(
          "llms",
          "llms.txt",
          8,
          llmsFull ? 8 : llmsExists ? 4 : 0,
          `${evidence(llms)}. ${llmsFull ? "Title, summary, sections and links found." : "Recommended title, summary, sections and links not all found."}`,
          "Add /llms.txt with a title, summary and curated links. Only the H1 is required by the proposal; this rubric awards full points for recommended structure.",
          SOURCES.llms,
          [llms],
        ),
        check(
          "links",
          "Agent link discovery",
          4,
          discovered ? 4 : 0,
          discovered
            ? "Agent discovery relation found in Link header or HTML <link>."
            : "No describedby, Markdown alternate or api-catalog relation detected.",
          "Link to /llms.txt with rel=describedby, or expose a Markdown alternate/API catalog link.",
          SOURCES.links,
          [root],
        ),
      ],
    },
    {
      id: "content",
      label: "Content for agents",
      description: "Can agents read what you offer?",
      checks: [
        check(
          "markdown",
          "Clean Markdown",
          9,
          markdown ? 9 : 0,
          markdown
            ? `Markdown found at ${markdown.url}`
            : "No clean Markdown from content negotiation, /index.md or /llms-full.txt.",
          "Serve text/markdown for Accept: text/markdown or publish a clean Markdown twin.",
          SOURCES.llms,
          [markdown, p.markdown, p.indexMarkdown, p.fullMarkdown],
        ),
        check(
          "pricing",
          "Machine-readable pricing",
          8,
          pricingFull ? 8 : pricePartial ? 4 : 0,
          pricingFull
            ? "Structured /pricing.md detected."
            : pricePartial
              ? "Pricing text detected in linked SSR pricing page; no structured pricing.md."
              : evidence(pricing),
          "Publish /pricing.md with real plans, prices, billing periods and limits; keep it in sync with your pricing page.",
          SOURCES.pricing,
          [
            pricingFull ? pricing : pricePartial ? p.pricingPage : undefined,
            pricing,
            p.pricingPage,
          ],
        ),
        check(
          "html",
          "Readable server HTML",
          5,
          ok(root) && !blocked && homeText.length >= 120 ? 5 : 0,
          `${evidence(root)}. ${blocked ? "Possible bot challenge detected." : `${homeText.length} visible-text characters in initial HTML.`}`,
          "Provide meaningful initial HTML without a blocking bot challenge. No browser JavaScript runs in this scan.",
          SOURCES.llms,
          [root],
        ),
        check(
          "schema",
          "Structured data",
          3,
          schema ? 3 : 0,
          schema
            ? "Parseable typed JSON-LD found."
            : "No parseable typed application/ld+json found in initial HTML.",
          "Add accurate schema.org JSON-LD describing your organization or product.",
          SOURCES.schema,
          [root],
        ),
      ],
    },
    {
      id: "protocols",
      label: "Protocols / Tools",
      description: "Can agents discover ways to act?",
      checks: [
        check(
          "mcp",
          "MCP discovery",
          10,
          mcp ? 10 : 0,
          mcp
            ? "MCP server card with name, version and connection metadata found (discovery only)."
            : "No usable MCP server card found in checked catalogs or draft card paths.",
          "Advertise a real MCP server card in an AI catalog. This is read-only discovery, not a connection or tool execution test.",
          SOURCES.mcp,
          [
            mcpCard,
            inlineCard,
            p.aiCatalog,
            p.mcpCatalog,
            p.mcpCard,
            p.legacyMcpCard,
            p.linkedMcpCard,
            p.secondaryLinkedMcpCard,
          ],
        ),
        check(
          "a2a",
          "A2A agent card",
          8,
          validAgentCard(a2a) ? 8 : a2aPartial ? 4 : 0,
          validAgentCard(a2a)
            ? "A2A v1-style required fields, interfaces and skills found."
            : a2aPartial
              ? "Legacy or incomplete agent card; review migration to supportedInterfaces."
              : evidence(p.a2a),
          "Describe an existing A2A agent at /.well-known/agent-card.json. A generated template does not create an agent.",
          SOURCES.a2a,
          [validAgentCard(a2a) ? p.a2a : a2aPartial, p.a2a, p.legacyA2a],
        ),
        check(
          "api",
          "API catalog / OpenAPI",
          4,
          apiCatalog || hasOpenapi ? 4 : 0,
          apiCatalog
            ? "API catalog linkset found."
            : hasOpenapi
              ? "Linked OpenAPI JSON with paths found."
              : "No valid API catalog or linked OpenAPI JSON detected.",
          "Publish an RFC 9727 API catalog or Link: <schema-url>; rel=service-desc. YAML-only schemas are not parsed in v1.",
          SOURCES.api,
          [apiCatalog ? p.apiCatalog : hasOpenapi ? p.openapi : undefined, p.apiCatalog, p.openapi],
        ),
        check(
          "webmcp",
          "Declarative WebMCP",
          3,
          webmcp ? 3 : 0,
          webmcp
            ? "Form with toolname and tooldescription detected."
            : "No declarative tool form detected in initial HTML.",
          "WebMCP is an emerging draft. Imperative document.modelContext is not evaluable without browser JavaScript in v1.",
          SOURCES.webmcp,
          [root],
        ),
      ],
    },
    {
      id: "trust",
      label: "Trust / Payments",
      description: "Are trust and payment signals explicit?",
      checks: [
        check(
          "https",
          "HTTPS & HSTS",
          7,
          (tls ? 3 : 0) + (hsts ? 4 : 0),
          `TLS: ${tls ? "validated" : "not established"}. HSTS: ${hsts ? "found" : "not found"}. HTTP→HTTPS redirect is not tested (HTTPS-only scanner).`,
          "Use valid TLS and an HSTS max-age greater than zero. Plain HTTP is deliberately never requested.",
          SOURCES.tls,
          [root],
        ),
        check(
          "oauth",
          "OAuth discovery",
          7,
          oauth ? 7 : 0,
          oauth
            ? `OAuth resource or issuer metadata found at ${oauth.url}`
            : "No valid protected-resource or authorization-server metadata found.",
          "Publish discovery metadata for the OAuth service you actually operate; not every site needs OAuth.",
          SOURCES.oauth,
          [oauth, p.oauth, p.oauthServer],
        ),
        check(
          "security",
          "Security contact",
          5,
          validSecurity ? 5 : 0,
          validSecurity
            ? `Contact and unexpired Expires found (${expires}).`
            : `${evidence(security)}. Valid Contact + future Expires required.`,
          "Publish /.well-known/security.txt with a real Contact and a future Expires timestamp.",
          SOURCES.security,
          [security],
        ),
        check(
          "payments",
          "Agentic payments · optional",
          6,
          paymentHeader || paymentDraft ? 6 : 0,
          paymentHeader
            ? "HTTP 402 with a parseable x402 v2 PAYMENT-REQUIRED header found."
            : paymentDraft
              ? "x402 v2 declaration found at the draft discovery path; payment flow not tested."
              : "No x402 v2 signal on checked responses or draft discovery path.",
          "Optional if your product does not charge per HTTP call. The 100-point scale stays fixed for comparison; no payment is attempted.",
          SOURCES.x402,
          [paymentProbe, p.x402, root],
        ),
      ],
    },
  ];
  const score = blocks.flatMap((b) => b.checks).reduce((sum, c) => sum + c.points, 0);
  return {
    version: 1,
    domain,
    origin: `https://${domain}`,
    scannedAt: now.toISOString(),
    nextScanAt: new Date(now.getTime() + COOLDOWN_MS).toISOString(),
    score,
    band: scoreBand(score),
    blocks,
    metadata,
    requests,
    durationMs,
    coverage:
      "Public HTTP signals only. Missing, blocked and not-evaluable checks earn no points; this is not a security audit or protocol certification. Independent rubric v1, not an industry standard.",
  };
}
