import type { ReaderTier, SignalReaders } from "../types";

const labels: Record<ReaderTier, string> = {
  confirmed: "Confirmed readers",
  early: "Early readers",
  low: "Low confirmed reading",
};

function readers(
  tier: ReaderTier,
  summary: string,
  sourceLabel: string,
  sourceUrl: string,
): SignalReaders {
  return { tier, label: labels[tier], summary, sourceLabel, sourceUrl, asOf: "2026-12" };
}

const cloudflareChecker = "https://isitagentready.com/llms-full.txt";
const operaWebMcp =
  "https://blogs.opera.com/news/2026/12/opera-is-the-first-browser-company-to-let-its-built-in-ai-work-with-websites-ai-tools-through-webmcp/";

export const signalReaders = {
  robots: readers(
    "confirmed",
    "OpenAI documents robots.txt controls for its crawlers. Cloudflare’s checker also reads Content-Signal preferences; support for robots.txt does not imply that a crawler honors those preferences.",
    "OpenAI crawler documentation",
    "https://developers.openai.com/api/docs/bots",
  ),
  sitemap: readers(
    "confirmed",
    "Google Search reads XML sitemaps to discover URLs. A sitemap is a hint, not a guarantee of crawling or indexing.",
    "Google Search Central: sitemaps",
    "https://developers.google.com/search/docs/crawling-indexing/sitemaps/overview",
  ),
  llms: readers(
    "low",
    "Ahrefs found no requests in May 2026 for 97% of valid llms.txt files in its sample. Google says Search does not use the file. Neither finding rules out other readers.",
    "Ahrefs: llms.txt traffic study",
    "https://ahrefs.com/blog/what-is-llms-txt/",
  ),
  links: readers(
    "early",
    "Cloudflare’s checker looks for discovery links. This shows tooling support, not that agents routinely follow the specific relations scored here.",
    "Cloudflare checker: discovery links",
    cloudflareChecker,
  ),
  markdown: readers(
    "confirmed",
    "Cloudflare reports observing Claude Code and OpenCode requesting Markdown via Accept. That does not establish how often agents fetch Markdown or use static twins.",
    "Cloudflare: observed Markdown requests",
    "https://blog.cloudflare.com/markdown-for-agents/",
  ),
  pricing: readers(
    "low",
    "Resend publishes /pricing.md. That confirms publication, not routine automated reading; we have not confirmed broad consumption.",
    "Resend’s published pricing.md",
    "https://resend.com/pricing.md",
  ),
  html: readers(
    "confirmed",
    "Googlebot processes the initial HTML response before rendering. Other clients may not render JavaScript at all.",
    "Google Search Central: initial HTML",
    "https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics",
  ),
  schema: readers(
    "confirmed",
    "Google Search supports JSON-LD. Support for the format does not guarantee that a particular schema type produces a search feature.",
    "Google Search Central: structured data",
    "https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data",
  ),
  mcp: readers(
    "confirmed",
    "Cloudflare’s checker inspects MCP Server Cards. Support for MCP itself does not mean a client discovers servers through this draft card format.",
    "Cloudflare checker: MCP Server Cards",
    cloudflareChecker,
  ),
  a2a: readers(
    "confirmed",
    "The A2A Python SDK provides a client for resolving Agent Cards. This does not establish support for every binding or discovery through AI Catalogs.",
    "A2A Python SDK",
    "https://github.com/a2aproject/a2a-python/blob/main/src/a2a/client/card_resolver.py",
  ),
  agentSkills: readers(
    "early",
    "Cloudflare’s checker reads the draft discovery index and publishes one itself. That does not show that coding agents routinely discover or load skills from this URL.",
    "Cloudflare checker: Agent Skills",
    cloudflareChecker,
  ),
  api: readers(
    "confirmed",
    "Swagger UI reads OpenAPI descriptions, and Cloudflare’s checker inspects API catalogs. An OpenAPI reader does not necessarily discover it through an RFC 9727 catalog.",
    "Swagger UI",
    "https://swagger.io/open-source/swagger-ui/",
  ),
  webmcp: readers(
    "early",
    "Opera AI shipped WebMCP support on Dec 10; the ChatGPT desktop browser documents access for eligible users. Chrome offers an origin trial from version 149. This is early support, not evidence of broad use.",
    "Opera’s Dec 10 WebMCP announcement",
    operaWebMcp,
  ),
  https: readers(
    "confirmed",
    "Browsers use HTTPS and enforce HSTS on subsequent requests. Not all HTTP clients implement HSTS.",
    "MDN: Strict-Transport-Security",
    "https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Strict-Transport-Security",
  ),
  oauth: readers(
    "confirmed",
    "MCP clients use OAuth resource and authorization server metadata when connecting to protected servers. This is discovery, not proof of a working login.",
    "MCP authorization specification",
    "https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization",
  ),
  security: readers(
    "confirmed",
    "The Dutch Digital Trust Center’s sectxt tools parse and validate security.txt. It is intended for vulnerability reporting, not required by general-purpose agents.",
    "Digital Trust Center: sectxt validator",
    "https://github.com/DigitalTrustCenter/sectxt",
  ),
  payments: readers(
    "early",
    "Coinbase’s x402 buyer SDK reads payment requirements and can retry with payment. That does not imply broad agent adoption or a working checkout on this site.",
    "Coinbase x402 buyer documentation",
    "https://docs.cdp.coinbase.com/x402/buyer/quickstart",
  ),
};

export type SignalId = keyof typeof signalReaders;
