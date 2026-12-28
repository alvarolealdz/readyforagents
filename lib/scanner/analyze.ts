import type { Block, Check, Probe, Report, SiteMetadata } from "../types";
import { COOLDOWN_MS, RUBRIC_VERSION, scoreBand } from "../types";
import {
  catalogCardEntries,
  legacyServerCard,
  validAgentCard,
  validAgentSkills,
  validPaymentRequired,
  validServerCard,
} from "./declarations";
import { MAX_REQUESTS, SCAN_BUDGET_ERROR } from "./limits";
import {
  attr,
  cleanMarkdown,
  elements,
  jsonObject,
  llmsListLink,
  retrievalAllowed,
  scriptText,
  sitemapLocations,
  textOf,
  textOfExcluding,
  webMcpReference,
} from "./parse";
import { type SignalId, signalReaders } from "./readers";

export type Observations = Record<string, Probe>;
export const SOURCES = {
  robots: "https://www.rfc-editor.org/rfc/rfc9309",
  signals: "https://contentsignals.org/",
  sitemap: "https://www.sitemaps.org/protocol.html",
  llms: "https://llmstxt.org/",
  links: "https://www.rfc-editor.org/rfc/rfc8288",
  markdown: "https://www.rfc-editor.org/rfc/rfc9110#section-12",
  cloudflareMarkdown:
    "https://developers.cloudflare.com/fundamentals/reference/markdown-for-agents/",
  vercelMarkdown: "https://vercel.com/docs/llms.txt",
  pricing: "https://resend.com/pricing.md",
  schema: "https://schema.org/SoftwareApplication",
  mcp: "https://github.com/modelcontextprotocol/ext-server-card/blob/main/docs/discovery.md",
  a2a: "https://a2a-protocol.org/v1.0.0/specification/",
  agentSkills: "https://github.com/cloudflare/agent-skills-discovery-rfc#discovery-index",
  api: "https://www.rfc-editor.org/rfc/rfc9727#section-4",
  webmcp: "https://github.com/webmachinelearning/webmcp/blob/main/declarative-api-explainer.md",
  tls: "https://www.rfc-editor.org/rfc/rfc6797",
  oauth: "https://www.rfc-editor.org/rfc/rfc9728",
  security: "https://www.rfc-editor.org/rfc/rfc9116",
  x402: "https://github.com/x402-foundation/x402/blob/main/specs/x402-specification-v2.md",
  x402Discovery:
    "https://datatracker.ietf.org/doc/html/draft-hawkins-x402-dns-discovery-03#section-4",
};
const sourceLabels: Record<string, string> = {
  robots: "RFC 9309",
  sitemap: "Sitemaps protocol",
  llms: "llms.txt proposal",
  links: "RFC 8288 (Web Linking)",
  markdown: "RFC 9110 §12 (Content Negotiation)",
  pricing: "Published example",
  html: "Related reading: llms.txt proposal",
  schema: "Schema.org SoftwareApplication",
  mcp: "Server Card discovery draft",
  a2a: "A2A 1.0 specification",
  agentSkills: "Agent Skills Discovery draft",
  api: "RFC 9727 §4",
  webmcp: "Declarative explainer",
  https: "RFC 6797 (HSTS)",
  oauth: "RFC 9728",
  security: "RFC 9116",
  payments: "x402 v2 specification",
};
const additionalSources: Record<string, { label: string; url: string }[]> = {
  robots: [
    { label: "Content Signals", url: SOURCES.signals },
    {
      label: "Cloudflare checker: Content Signals",
      url: "https://isitagentready.com/llms-full.txt",
    },
  ],
  llms: [
    {
      label: "Google Search guidance on llms.txt",
      url: "https://developers.google.com/search/docs/fundamentals/ai-optimization-guide",
    },
  ],
  markdown: [
    { label: "Cloudflare Markdown for Agents", url: SOURCES.cloudflareMarkdown },
    { label: "Vercel Docs Markdown index", url: SOURCES.vercelMarkdown },
  ],
  agentSkills: [
    {
      label: "Cloudflare’s published skill index",
      url: "https://isitagentready.com/.well-known/agent-skills/index.json",
    },
  ],
  mcp: [
    {
      label: "Server Card schema",
      url: "https://github.com/modelcontextprotocol/ext-server-card/blob/main/schema.json",
    },
  ],
  api: [{ label: "OpenAPI specification", url: "https://spec.openapis.org/oas/latest.html" }],
  a2a: [{ label: "AI Catalog draft", url: "https://agent-card.github.io/ai-catalog/spec/" }],
  webmcp: [
    {
      label: "Community Group draft, Dec 24, 2026",
      url: "https://webmachinelearning.github.io/webmcp/",
    },
    { label: "Chrome origin trial", url: "https://developer.chrome.com/docs/ai/webmcp" },
    { label: "ChatGPT desktop site tools", url: "https://learn.chatgpt.com/docs/webmcp" },
  ],
  oauth: [{ label: "RFC 8414", url: "https://www.rfc-editor.org/rfc/rfc8414" }],
};
const challengeEvidence =
  "A bot challenge prevented us from evaluating the response. This does not show that the signal is absent.";
export function botChallenge(p?: Probe): boolean {
  if (!p) return false;
  if (p.headers["cf-mitigated"]?.trim().toLowerCase() === "challenge") return true;
  // Words are only candidates. Require active provider markup or a separate
  // instruction on a sparse gate, never a heading/title alone. No JS executes.
  const prefix = p.body.slice(0, 16_384);
  const html = /(?:text\/html|application\/xhtml\+xml)/i.test(p.headers["content-type"] ?? "");
  if (!html && !/^\s*<(?:!doctype\s+html|html|head|body)\b/i.test(prefix)) return false;
  const quotedTags = ["svg", "pre", "code", "blockquote", "q", "template", "noscript"];
  const live = elements(prefix)
    .filter((node) => node.namespaceURI === "http://www.w3.org/1999/xhtml")
    .filter((node) => {
      let parent = node.parentNode;
      while (parent && "tagName" in parent) {
        if (quotedTags.includes(parent.tagName)) return false;
        parent = parent.parentNode;
      }
      return true;
    });
  const activeGate = live.some((node) => {
    if (!["script", "form"].includes(node.tagName)) return false;
    if (
      node.tagName === "script" &&
      !["", "module", "text/javascript", "application/javascript"].includes(
        attr(node, "type").trim().toLowerCase(),
      )
    )
      return false;
    try {
      const target = new URL(attr(node, node.tagName === "script" ? "src" : "action"), p.url);
      if (target.origin !== new URL(p.url).origin) return false;
      return node.tagName === "script"
        ? /^\/cdn-cgi\/challenge-platform\/(?:[^/]+\/){0,2}orchestrate\/chl_page\//.test(
            target.pathname,
          )
        : attr(node, "id") === "challenge-form" &&
            (target.searchParams.has("__cf_chl_f_tk") || target.searchParams.has("__cf_chl_tk"));
    } catch {
      return false;
    }
  });
  if (activeGate) return true;
  const body = live.find((node) => node.tagName === "body");
  if (!body) return false;
  const bodyText = textOfExcluding(body, quotedTags);
  // Brevity alone is not proof; it only bounds the sparse-gate fallback below.
  if (bodyText.length > 600) return false;
  const containers = ["body", "main", "section", "article", "div"];
  const chrome = ["header", "nav", "footer"];
  const blockTags = [...containers, ...chrome, "p", "h1", "h2", "h3", "h4", "h5", "h6"];
  const blocks = live
    .filter(
      (node) =>
        blockTags.includes(node.tagName) ||
        (node.tagName === "title" && node.parentNode?.nodeName === "head"),
    )
    .map((node) => ({
      node,
      text: containers.includes(node.tagName)
        ? node.childNodes
            .map((child) => textOfExcluding(child, [...quotedTags, ...blockTags]))
            .join(" ")
            .replace(/\s+/g, " ")
            .trim()
        : textOfExcluding(node, quotedTags),
    }))
    .filter(({ text }) => !!text);
  const wording =
    /^(?:just a moment\b|(?:please\s+)?verify (?:that )?you are (?:a )?human\b|checking your browser\b|access denied\b|attention required\b|(?:please\s+)?enable javascript and cookies\b|sorry,? you have been blocked\b)/i;
  const gateLabel =
    /^(?:just a moment|(?:please\s+)?verify (?:that )?you are (?:a )?human(?: to (?:continue|proceed))?|checking your browser(?: before accessing [a-z\d.-]+)?|access denied|attention required|(?:please\s+)?enable javascript and cookies(?: to (?:continue|proceed))?|sorry,? you have been blocked)[\s.!…]*$/i;
  const labels = blocks.filter(
    ({ node, text }) => !["p", ...chrome].includes(node.tagName) && wording.test(text),
  );
  const cueKey = (text: string) => {
    const cue = text
      .toLowerCase()
      .replace(/^please\s+/, "")
      .replace(/[\s.!…]+$/, "");
    // Only complete gate phrases share a key despite polite or expanded wording.
    if (!gateLabel.test(cue)) return cue;
    if (/^verify (?:that )?you are (?:a )?human\b/.test(cue)) return "human-verification";
    if (/^checking your browser\b/.test(cue)) return "browser-check";
    if (/^enable javascript and cookies\b/.test(cue)) return "browser-features";
    return cue;
  };
  const instruction =
    /^(?:please\s+)?(?:wait(?: while we (?:check|verify) your (?:browser|connection|identity))?|checking your browser(?: before accessing [a-z\d.-]+)?|verify (?:that )?you are (?:a )?human(?: to (?:continue|proceed))?|complete (?:the )?verification(?: to (?:continue|proceed))?|enable javascript and cookies(?: to (?:continue|proceed))?)[\s.!…]*$/i;
  const instructionBlocks = blocks.filter(
    ({ node, text }) => !["title", ...chrome].includes(node.tagName) && instruction.test(text),
  );
  const instructions = instructionBlocks.filter(
    ({ node, text }) =>
      !labels.some((label) => label.node === node || cueKey(label.text) === cueKey(text)),
  );
  // Even short explanatory text is real evidence. A 120-character scoring floor
  // is not permission to erase an ordinary guide's heading or supporting prose.
  const explanatory = blocks.some(
    ({ node, text }) =>
      !["title", ...chrome].includes(node.tagName) &&
      !gateLabel.test(text) &&
      !instruction.test(text),
  );
  if (!labels.length || !instructions.length || explanatory) return false;
  let content = bodyText;
  for (const { text } of labels.filter(({ node }) => node.tagName !== "title")) {
    const cue = gateLabel.test(text) ? text : text.match(wording)?.[0];
    if (cue) content = content.replace(cue, "");
  }
  for (const item of instructionBlocks) {
    if (!labels.some((label) => label.node === item.node)) content = content.replace(item.text, "");
  }
  // Do not mistake a large amount of remaining chrome text for a sparse gate.
  return content.replace(/\s+/g, " ").trim().length < 120;
}
const ok = (p?: Probe) => p?.status === 200 && !p.error && !botChallenge(p);
const hasTextMime = (p?: Probe) =>
  ok(p) && /text\/(plain|markdown)/i.test(p?.headers["content-type"] ?? "");
const isText = (p?: Probe) => hasTextMime(p) && !/<(?:!doctype|html)\b/i.test(p?.body ?? "");
export const isRobotsText = (p?: Probe) => hasTextMime(p) && !/^\s*</.test(p?.body ?? "");
const hasLlmsText = (p?: Probe): p is Probe => !!p && isText(p) && !!p.body.trim();
export const validLlms = (p?: Probe): p is Probe => {
  if (!hasLlmsText(p)) return false;
  const body = p.body.startsWith("\uFEFF") ? p.body.slice(1) : p.body;
  return (
    /^#\s+\S/m.test(body) &&
    /^>\s+\S/m.test(body) &&
    /^##\s+\S/m.test(body) &&
    llmsListLink(body, p.url)
  );
};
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
  !!p &&
  (!!p.error ||
    p.status === 0 ||
    botChallenge(p) ||
    (p.status >= 400 && ![404, 410].includes(p.status)));
const mediaType = (p: Probe) => {
  const type = p.headers["content-type"]?.split(";")[0].trim();
  if (!type) return "no Content-Type";
  return /^[\w.+-]{1,60}\/[\w.+-]{1,60}$/.test(type) ? type : "unrecognized Content-Type";
};
const evidence = (p?: Probe) =>
  !p
    ? "Not requested within the scan budget."
    : p.error
      ? p.error
      : `HTTP ${p.status} · ${mediaType(p)}`;

function check(
  id: SignalId,
  label: string,
  max: number,
  points: number,
  detail: string,
  fix: string,
  source: string,
  probes: (Probe | undefined)[],
  headersOnly = false,
): Check {
  // An HTTP denial hides a document, but its received headers can still be inspected.
  const notEvaluable = probes.filter((p) =>
    headersOnly ? !!p && (!!p.error || p.status === 0) : unreadable(p),
  );
  const status: Check["status"] =
    points === max
      ? "pass"
      : points > 0
        ? "partial"
        : notEvaluable.length || probes.every((p) => !p)
          ? "not-evaluable"
          : "fail";
  const limitedDetail = notEvaluable.some(botChallenge)
    ? status === "not-evaluable"
      ? challengeEvidence
      : `${detail} ${challengeEvidence}`
    : detail;
  return {
    id,
    label,
    max,
    points,
    status,
    evidence:
      (status === "partial" || status === "not-evaluable") && notEvaluable.length
        ? `${limitedDetail} Could not evaluate these sampled sources: ${[
            ...new Set(notEvaluable.map((p) => `${p?.url || "Requested URL"} (${evidence(p)})`)),
          ].join("; ")}.`
        : detail,
    fix:
      status === "not-evaluable"
        ? "This check could not be read reliably. Review access restrictions or retry later before changing your site."
        : fix,
    source,
    sourceLabel: sourceLabels[id] ?? "Specification / proposal",
    additionalSources: additionalSources[id],
    readers: signalReaders[id],
    unreadableUrls: notEvaluable.length
      ? [...new Set(notEvaluable.flatMap((p) => (p?.url ? [p.url] : [])))]
      : undefined,
    url:
      (status === "not-evaluable" ? notEvaluable.find((p) => p?.url) : undefined)?.url ??
      probes.find((p) => p?.url)?.url,
  };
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
  const blocked = botChallenge(root);
  const metadata = metadataFrom(p, domain);
  const robots = p.robots;
  const robotsValid = isRobotsText(robots) && /^\s*user-agent\s*:\s*\S/im.test(robots.body);
  const retrieval = robotsValid && retrievalAllowed(robots.body);
  const signals =
    robotsValid &&
    /(?:^|\n)\s*Content-Signal\s*:\s*(?:[^\n]*(?:ai-train|search|ai-input)\s*=\s*(?:yes|no))/i.test(
      robots.body,
    );
  const sitemap = [p.sitemap, p.declaredSitemap].find(validSitemap);
  const llmsProbes = [p.llms, p.declaredLlms];
  const llmsFull = llmsProbes.find(validLlms);
  const llms = llmsFull || llmsProbes.find(hasLlmsText);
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
  const markdownType =
    p.markdown?.headers["content-type"]?.split(";")[0].trim().toLowerCase() === "text/markdown";
  const markdownVary = !!p.markdown?.headers.vary
    ?.split(",")
    .some((field) => field.trim().toLowerCase() === "accept");
  const markdownNegotiated = !!markdown && markdown === p.markdown && markdownType && markdownVary;
  const markdownHeaders = p.markdown?.status
    ? `Homepage response to Accept: text/markdown (HTTP ${p.markdown.status}): Content-Type: text/markdown ${markdownType ? "present" : "missing"}; Vary: Accept ${markdownVary ? "present" : "missing"}.`
    : `Homepage Markdown response unavailable. ${evidence(p.markdown)}`;
  const skippedFullMarkdown =
    !markdown &&
    (p.fullMarkdown?.error === SCAN_BUDGET_ERROR || (!p.fullMarkdown && requests >= MAX_REQUESTS));
  const markdownCheck = check(
    "markdown",
    "Clean Markdown",
    9,
    markdownNegotiated ? 9 : markdown ? 5 : 0,
    `${markdownHeaders} ${markdown ? `Clean Markdown found at ${markdown.url}.` : "No clean Markdown found at the homepage, /index.md or /llms-full.txt."}`,
    markdownNegotiated
      ? "Keep the Markdown and HTML variants in sync."
      : "For full credit, serve clean Markdown with Content-Type: text/markdown and Vary: Accept when the homepage is requested with Accept: text/markdown. A static Markdown twin earns partial credit.",
    SOURCES.markdown,
    [markdown, p.markdown, p.indexMarkdown, p.fullMarkdown],
  );
  if (skippedFullMarkdown) {
    markdownCheck.status = "not-evaluable";
    markdownCheck.fix = "Retry the scan before changing your site.";
    markdownCheck.evidence =
      "No clean Markdown found in the responses we could evaluate. The scan limit prevented checking /llms-full.txt.";
  }
  const pricing = p.pricing;
  const pricingFull =
    isText(pricing) &&
    !!pricing.body.trim() &&
    !/<(?:head|body)\b/i.test(pricing.body) &&
    !/^(?:(?:error\s+)?(?:404|410)(?:\s*[-:]\s*|\s+))?(?:page\s+)?(?:not found|gone)[.!]?$|^(?:404|410)$/i.test(
      pricing.body.trim(),
    );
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
  const catalogs = [p.advertisedCatalog, p.aiCatalog];
  const mcpProbes = [
    p.linkedMcpCard,
    p.alternateLinkedMcpCard,
    p.mcpCard,
    p.legacyMcpCard,
    p.secondaryLinkedMcpCard,
  ];
  const mcpCatalogs = [...catalogs, p.mcpCatalog];
  const inlineMcp = mcpCatalogs.find((probe) =>
    catalogCardEntries(json(probe), "mcp").some((entry) => validServerCard(entry.data)),
  );
  const mcp = inlineMcp || mcpProbes.find((probe) => validServerCard(json(probe)));
  const legacyMcp = [p.linkedMcpCard, p.alternateLinkedMcpCard, p.secondaryLinkedMcpCard].find(
    (probe) => legacyServerCard(json(probe)),
  );
  const a2aProbes = [p.linkedA2aCard, p.alternateLinkedA2aCard, p.a2a];
  const inlineA2a = catalogs.find((probe) =>
    catalogCardEntries(json(probe), "a2a").some((entry) => validAgentCard(entry.data)),
  );
  const a2a = inlineA2a || a2aProbes.find((probe) => validAgentCard(json(probe)));
  const partialAgentCard = (card: unknown) => {
    return (
      !!card &&
      typeof card === "object" &&
      "name" in card &&
      typeof card.name === "string" &&
      !!card.name.trim() &&
      "description" in card &&
      typeof card.description === "string" &&
      !!card.description.trim() &&
      "skills" in card &&
      Array.isArray(card.skills) &&
      (("url" in card && typeof card.url === "string" && !!card.url.trim()) ||
        ("supportedInterfaces" in card &&
          Array.isArray(card.supportedInterfaces) &&
          card.supportedInterfaces.length > 0))
    );
  };
  const a2aPartial =
    [...a2aProbes, p.legacyA2a].find((probe) => partialAgentCard(json(probe))) ||
    catalogs.find((probe) =>
      catalogCardEntries(json(probe), "a2a").some((entry) => partialAgentCard(entry.data)),
    );
  const api = json(p.apiCatalog);
  const agentSkills = validAgentSkills(json(p.agentSkills));
  const apiCatalog = api && Array.isArray(api.linkset) && api.linkset.length > 0;
  const openapi = json(p.openapi);
  const hasOpenapi =
    openapi &&
    (typeof openapi.openapi === "string" || openapi.swagger === "2.0") &&
    !!openapi.paths;
  const webmcpForm = nodes.some(
    (e) =>
      e.tagName === "form" && !!attr(e, "toolname").trim() && !!attr(e, "tooldescription").trim(),
  );
  let webmcpApi: ReturnType<typeof webMcpReference> = null;
  for (const e of nodes) {
    const type = attr(e, "type").trim().toLowerCase();
    if (
      e.tagName !== "script" ||
      attr(e, "src") ||
      !["", "module", "text/javascript", "application/javascript"].includes(type)
    )
      continue;
    webmcpApi = webMcpReference(scriptText(e), type === "module" ? "module" : "script");
    if (webmcpApi) break;
  }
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
      const encoded = probe.headers["payment-required"];
      if (encoded.length > 32_768 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) continue;
      const decoded = Buffer.from(encoded, "base64");
      if (decoded.toString("base64").replace(/=+$/, "") !== encoded.replace(/=+$/, "")) continue;
      const value = jsonObject(decoded.toString("utf8"));
      if (validPaymentRequired(value)) {
        paymentHeader = true;
        paymentProbe = probe;
      }
    } catch {
      /* Not a valid x402 v2 header. */
    }
  }
  const x402 = json(p.x402);
  const blocks: Block[] = [
    {
      id: "discovery",
      label: "Discovery",
      description: "Discovery files and links",
      checks: [
        check(
          "robots",
          "Robots & content signals",
          8,
          (retrieval ? 4 : 0) + (signals ? 4 : 0),
          `${evidence(robots)}. Sampled robots rules: ${retrieval ? "User-agent line and no blanket restriction detected for OAI-SearchBot, Claude-SearchBot or PerplexityBot" : "no qualifying rules detected"}. Content-Signal preference: ${signals ? "detected" : "not detected"}. This does not establish whether a crawler can fetch a particular URL.`,
          "Publish text/plain robots.txt with explicit retrieval policy and Content-Signal preferences. Access preferences are your choice, not a security flaw.",
          SOURCES.robots,
          [robots],
        ),
        check(
          "sitemap",
          "XML sitemap",
          5,
          sitemap ? 5 : 0,
          sitemap
            ? "Sitemap-shaped XML with a urlset or sitemapindex root and a loc element detected."
            : `${evidence(p.sitemap)}. No matching sitemap shape detected.`,
          "Publish an XML sitemap following the Sitemaps protocol, or declare its location in robots.txt. This scan does not validate every entry.",
          SOURCES.sitemap,
          [sitemap, p.sitemap, p.declaredSitemap],
        ),
        check(
          "llms",
          "llms.txt",
          8,
          llmsFull ? 8 : llms ? 4 : 0,
          `${evidence(llms || p.llms)}. ${llmsFull ? "Title, summary, sections and links found." : "Recommended title, summary, sections and links not all found."}`,
          "Publish an llms.txt index at the root or link a scoped one from the homepage using rel=describedby. Links may be absolute or relative, with an optional Base URL. Only the H1 is required by the proposal; the rubric rewards recommended structure.",
          SOURCES.llms,
          [llms, ...llmsProbes],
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
      description: "Public content",
      checks: [
        markdownCheck,
        check(
          "pricing",
          "Pricing in Markdown",
          8,
          pricingFull ? 8 : pricePartial ? 4 : 0,
          pricingFull
            ? "Readable pricing.md detected. No pricing schema or commercial terms verified."
            : pricePartial
              ? "Price-like text detected on a linked pricing page. No qualifying pricing.md detected. Commercial terms not verified."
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
      description: "Protocol declarations",
      checks: [
        {
          ...check(
            "mcp",
            "MCP discovery",
            8,
            mcp ? 8 : 0,
            mcp
              ? "Remote MCP Server Card metadata detected. Connection not tested."
              : legacyMcp
                ? "A legacy MCP card was found through a catalog. It does not match the current remote Server Card shape used for scoring."
                : "No remote MCP Server Card detected at the locations checked.",
            !mcp && legacyMcp
              ? "Update the linked MCP card to the v1 remote Server Card schema ($schema, namespaced name, description, version and remotes) so it can be scored."
              : "If you operate a remote MCP server, link its card from /.well-known/ai-catalog.json using the draft AI Catalog format.",
            SOURCES.mcp,
            [mcp || legacyMcp, ...mcpCatalogs, ...mcpProbes],
          ),
          ...(!mcp && legacyMcp ? { unscoredReason: "legacy-mcp-card" as const } : {}),
        },
        check(
          "a2a",
          "A2A agent card",
          7,
          a2a ? 7 : a2aPartial ? 4 : 0,
          a2a
            ? "A2A 1.0 card shape detected. Endpoint not tested."
            : a2aPartial
              ? "Recognizable legacy or incomplete A2A metadata detected. Full-points recognition covers A2A 1.0 JSONRPC, HTTP+JSON and GRPC interfaces only; other bindings are not classified as invalid. Endpoint not tested."
              : "No recognizable A2A agent card detected at the locations checked.",
          "If you operate an A2A agent, publish its card through an AI Catalog or at /.well-known/agent-card.json. A generated template does not create an agent.",
          SOURCES.a2a,
          [a2a || a2aPartial, ...a2aProbes, p.legacyA2a, ...catalogs],
        ),
        check(
          "agentSkills",
          "Agent Skills Discovery",
          3,
          agentSkills ? 3 : 0,
          agentSkills
            ? "A nonempty skills index was found. Skill files were not fetched or verified."
            : `${evidence(p.agentSkills)}. No qualifying skills index found.`,
          "If you publish Agent Skills, serve JSON at /.well-known/agent-skills/index.json. Include a nonempty skills array with a name, description and URL for each entry, and follow the discovery draft for the full format.",
          SOURCES.agentSkills,
          [p.agentSkills],
        ),
        check(
          "api",
          "API catalog / OpenAPI",
          4,
          apiCatalog || hasOpenapi ? 4 : 0,
          apiCatalog
            ? "JSON response with a nonempty linkset detected. Full linkset not validated."
            : hasOpenapi
              ? "Linked JSON with OpenAPI markers and paths detected. Full schema not validated."
              : "No nonempty catalog linkset or linked JSON with OpenAPI markers and paths detected.",
          "Publish an RFC 9727 API catalog or Link: <schema-url>; rel=service-desc. YAML-only schemas are not parsed in v1.",
          SOURCES.api,
          [apiCatalog ? p.apiCatalog : hasOpenapi ? p.openapi : undefined, p.apiCatalog, p.openapi],
        ),
        check(
          "webmcp",
          "WebMCP",
          3,
          webmcpForm || webmcpApi ? 3 : 0,
          webmcpForm
            ? "Initial-HTML form with toolname and tooldescription detected. Tool behavior not tested."
            : webmcpApi
              ? `A ${webmcpApi} reference was found in an inline homepage script. Tool registration and behavior were not tested.`
              : "No declarative tool form or qualifying inline modelContext or toolManager reference detected in initial HTML.",
          "Expose a WebMCP tool using the browser API or a declarative form. The scanner does not run JavaScript or fetch external scripts.",
          SOURCES.webmcp,
          [root],
        ),
      ],
    },
    {
      id: "trust",
      label: "Trust / Payments",
      description: "Trust and payment signals",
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
          true,
        ),
        check(
          "oauth",
          "OAuth discovery",
          7,
          oauth ? 7 : 0,
          oauth
            ? `HTTPS resource or issuer declaration detected at ${oauth.url}. Identifier, endpoints and OAuth flow not verified.`
            : "No HTTPS resource or issuer declaration detected at the sampled OAuth paths.",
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
            ? `mailto: or HTTPS Contact and an Expires value that parses to a future date detected (${expires}). This is not full security.txt validation.`
            : `${evidence(security)}. No qualifying Contact and future Expires pair detected.`,
          "Publish /.well-known/security.txt with a real Contact and a future Expires timestamp.",
          SOURCES.security,
          [security],
        ),
        check(
          "payments",
          "Agentic payments · optional",
          6,
          paymentHeader ? 6 : 0,
          paymentHeader
            ? "x402 v2 payment requirements detected on a checked response. No payment attempted."
            : "No structurally valid x402 v2 payment-required signal detected on checked responses.",
          "Optional if your product does not charge per HTTP call. The 100-point scale stays fixed for comparison; no payment is attempted.",
          SOURCES.x402,
          [paymentProbe, ...Object.values(p)],
          true,
        ),
      ],
    },
  ];
  const score = blocks.flatMap((b) => b.checks).reduce((sum, c) => sum + c.points, 0);
  return {
    version: 1,
    rubricVersion: RUBRIC_VERSION,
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
      "Public HTTP signals only. Not-detected and not-evaluable checks earn no points; this is not a security audit or protocol certification. This rubric is not an industry standard.",
    unscoredSignals: [
      {
        label: "Experimental x402 domain discovery · unscored",
        evidence: unreadable(p.x402)
          ? `${evidence(p.x402)}. The /.well-known/x402 response could not be evaluated. No points awarded.`
          : x402
            ? "JSON metadata detected at /.well-known/x402. Not validated against the individual Internet-Draft. No points awarded."
            : `${evidence(p.x402)}. No JSON metadata detected at /.well-known/x402. No points awarded.`,
        url: p.x402?.url,
        source: SOURCES.x402Discovery,
      },
    ],
  };
}
