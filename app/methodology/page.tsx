import type { Metadata } from "next";
import Link from "next/link";
import { analyze } from "@/lib/scanner/analyze";

export const metadata: Metadata = {
  title: "Methodology",
  alternates: { canonical: "/methodology" },
};
const criteria: Record<string, string> = {
  robots:
    "4 points for a 200 text/plain robots.txt with user-agent groups and no blanket restriction for OAI-SearchBot, Claude-SearchBot or PerplexityBot. Another 4 for an explicit Content-Signal search, ai-input or ai-train preference. Restricting access is a valid publisher choice.",
  sitemap:
    "5 for well-formed XML with a urlset or sitemapindex and at least one location, at /sitemap.xml or a same-site Sitemap URL declared in robots.txt. No deep crawl.",
  llms: "8 for a text response with H1, blockquote summary, H2 section and Markdown list link; 4 for an existing text file lacking that recommended structure. The llms.txt v2.1 proposal requires only H1; this scoring preference is stricter, not a claim of invalidity.",
  links:
    "4 for a describedby or api-catalog relation, or a text/markdown alternate, in the homepage Link header or HTML link element. This check detects the declaration, not every linked target’s availability.",
  markdown:
    "9 for a clean Markdown response with a heading from GET / with Accept: text/markdown, /index.md or /llms-full.txt. HTML soft-404 pages do not pass.",
  pricing:
    "8 for structured /pricing.md with a heading and a table, currency price or explicit free plan. 4 if a linked same-site /pricing page contains visible price text in initial HTML. Commercial accuracy is not verified.",
  html: "5 for HTTP 200 with at least 120 visible-text characters in initial HTML and no obvious challenge text. This is a heuristic; a bot challenge or unusual page may be misclassified.",
  schema:
    "3 for parseable application/ld+json with a typed object (including arrays and @graph). We do not validate the full schema or the truth of its claims.",
  mcp: "10 for an MCP server card with identity/version and nonempty connection metadata, embedded or linked from an AI catalog, or at checked draft card paths. A catalog entry alone is not enough. No connection initialization, package execution or tool call is made.",
  a2a: "8 for a v1-style card with name, description, version, supportedInterfaces, capabilities, input/output modes and skills. 4 for a legacy or incomplete recognizable card. Structural detection only, not full protocol certification.",
  api: "4 for an RFC 9727 JSON linkset or an OpenAPI JSON schema linked with service-desc. YAML-only schemas are outside v1 coverage.",
  webmcp:
    "3 for an initial-HTML form with toolname and tooldescription. WebMCP is a draft. The imperative document.modelContext API is not evaluable in this static scan; JavaScript is never executed.",
  https:
    "3 for an HTTPS response with TLS validation, plus 4 for a Strict-Transport-Security max-age greater than zero. HTTP→HTTPS redirect testing is deliberately omitted because the scanner only connects over HTTPS.",
  oauth:
    "7 for JSON with a public HTTPS resource or issuer at the protected-resource or authorization-server well-known path. We do not run an OAuth flow or assess authorization security.",
  security:
    "5 for text/plain security.txt with a Contact using mailto: or HTTPS and an Expires timestamp in the future at scan time.",
  payments:
    "6 for an observed 402 response with a parseable x402 v2 PAYMENT-REQUIRED header and nonempty accepts, or an x402 v2 declaration with resources/accepts at the draft well-known path. Discovery remains a draft. Optional if you do not charge per HTTP call; no payment is attempted.",
};
const rubric = analyze("example.com", {});
export default function Methodology() {
  return (
    <article className="prose">
      <span className="eyebrow">RUBRIC V1 · DECEMBER 2026</span>
      <h1>What the score actually means.</h1>
      <p className="lead">
        A reproducible checklist of public website signals. Four blocks, 25 points each. Evidence
        you can inspect—not a certification to buy.
      </p>
      <div className="notice">
        Not every website needs MCP, A2A, OAuth or per-call payments. A lower score can reflect a
        deliberate product choice, not a broken site or a security issue.
      </div>
      <h2>The scale</h2>
      <p>
        0–39: Not ready. 40–64: Basic. 65–84: Agent-ready. 85–100: Agent-native. These are labels
        for our independent fixed rubric, not industry-standard guarantees. All checks keep the same
        denominator, including optional capabilities.
      </p>
      <p>
        Pass earns full points; Partial earns the specified subset. Not found and Not evaluable earn
        zero. A timeout, blocked request or unsupported destination is not proof that a capability
        is absent. Expand a check to see the HTTP evidence and limitation.
      </p>
      {rubric.blocks.map((block) => (
        <section key={block.id} className="method-block">
          <h3>
            {block.label}
            <span>25 points</span>
          </h3>
          {block.checks.map((check) => (
            <div key={check.id} className="method-check">
              <div>
                <h4>{check.label}</h4>
                <p>{criteria[check.id]}</p>
                <a href={check.source} target="_blank" rel="noreferrer">
                  Specification / proposal ↗
                </a>
              </div>
              <span>{check.max}</span>
            </div>
          ))}
        </section>
      ))}
      <h2>Scope and limits</h2>
      <p>
        Each on-demand scan uses at most 24 public HTTPS GET requests including redirects, up to six
        concurrently, with a four-second per-request and eight-second overall network budget. Every
        response is limited to 1 MB; redirects are capped at two and revalidated. We resolve and pin
        public IPv4 addresses and reject local, private, reserved and metadata destinations.
        IPv6-only sites are not supported in v1.
      </p>
      <p>
        We inspect the root, standard entry points, a linked pricing page, and selected declared
        discovery files. We do not deeply crawl, execute JavaScript, bypass challenges, send
        credentials, initialize MCP, call tools or attempt payments. A WAF may treat our transparent
        ReadyForAgentsBot differently from another agent. A missing signal means “not detected
        within this scan,” not “does not exist anywhere.”
      </p>
      <p>
        Emerging conventions such as pricing.md, MCP server cards, WebMCP and x402 discovery can
        change. Sources are linked beside each check. This is structural detection, not an
        exhaustive standards validator. Content-Signal preferences do not confer or verify a
        license.
      </p>
      <h2 id="generators">Generators: useful drafts, not new capabilities</h2>
      <p>
        Generators run deterministically in your browser using detected titles, descriptions and
        navigation. llms.txt drafts include a Base URL and grouped links. pricing.md preserves
        detected excerpts as unverified text and leaves plan terms as TODOs. agent-card.json uses
        A2A v1-style interfaces but leaves an unmistakable endpoint and skill placeholder.
      </p>
      <p>
        Review and edit every draft. Only publish an A2A card when you operate the corresponding
        agent. No generator changes your site, deploys files, verifies prices or creates a working
        endpoint. Downloading or copying a file does not change your score; publish it and re-scan.
      </p>
      <h2>Freshness, fairness and free limits</h2>
      <p>
        Reports are public. A shared link runs a scan when opened in a browser, or reuses a warm
        instance’s recent result. It is not a historical snapshot. A signed badge represents that
        scan for up to 30 days and never starts a scan. Report shells and badge responses cache for
        one hour; badges can be served stale for another day. Check the report timestamp before
        relying on it.
      </p>
      <p>
        In no-database mode, a best-effort per-instance cache applies a ten-minute domain cooldown,
        ten new scans per IP per UTC hour, 100 new scans per UTC day and 1,000 per UTC month. These
        counters can reset on cold starts and are not a fleet-wide guarantee. Platform free-plan
        limits still apply. There is no database or permanent report archive.
      </p>
      <p>
        <Link href="/privacy">Read the privacy and data notice</Link> or{" "}
        <Link href="/">check your website →</Link>
      </p>
    </article>
  );
}
