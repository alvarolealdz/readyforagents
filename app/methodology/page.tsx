import type { Metadata } from "next";
import Link from "next/link";
import { benchmarkStats, formatBenchmarkDate, REFERENCE_BENCHMARKS } from "@/lib/benchmarks";
import { lastReviewed, methodologyChangelog } from "@/lib/methodology";
import { MAX_REQUESTS, SCAN_TIMEOUT_MS } from "@/lib/scanner";
import { analyze, SOURCES } from "@/lib/scanner/analyze";
import { MAX_BYTES, REQUEST_TIMEOUT_MS } from "@/lib/scanner/network";
import { getScoreBand, SCORE_BANDS } from "@/lib/types";

export const metadata: Metadata = {
  title: "Methodology",
  alternates: { canonical: "/methodology" },
};
const criteria: Record<string, string> = {
  robots:
    "4 points if the sampled robots.txt has a User-agent line and our rules check finds no blanket restriction for OAI-SearchBot, Claude-SearchBot or PerplexityBot. Another 4 for a detected Content-Signal preference. This does not establish whether a crawler can fetch a particular URL.",
  sitemap:
    "5 points for sitemap-shaped XML with a urlset or sitemapindex root and a loc element. If /sitemap.xml does not qualify, we try the first Sitemap URL in robots.txt only if it is on the same HTTPS host. We do not validate entries or require a nonempty loc.",
  llms: "8 for a text response with H1, blockquote summary, H2 section and Markdown list link; 4 for an existing text file lacking that recommended structure. The llms.txt v2.1 proposal requires only H1; this scoring preference is stricter, not a claim of invalidity.",
  links:
    "4 for a describedby or api-catalog relation, or a text/markdown alternate, in the homepage Link header or HTML link element. This check detects the declaration, not every linked target’s availability.",
  markdown:
    "9 points for a clean Markdown response from GET / with Accept: text/markdown, /index.md or /llms-full.txt. It must have an H1, at least 30 trimmed characters and no HTML document wrapper. HTML soft-404 pages do not pass.",
  pricing:
    "8 points for /pricing.md that meets the Clean Markdown criteria above and includes a table-like row, a detected currency amount or the word ‘free’. 4 for price-like text on a linked pricing page. This is a convention, not verification of commercial terms.",
  html: "5 points for HTTP 200 with at least 120 visible-text characters in the initial HTML. A detected bot challenge makes the response not evaluable. A heading or title alone does not establish a challenge. This is a heuristic and may misclassify some responses.",
  schema:
    "3 for parseable application/ld+json with a typed object (including arrays and @graph). We do not validate the full schema or the truth of its claims.",
  mcp: "10 points for a remote MCP Server Card with an identifier, version and a declared transport and endpoint, found through the draft AI Catalog or a compatibility probe. Compatibility URLs are scanner heuristics, not standard Server Card locations. We do not connect to servers, start packages or call tools. The recognizer requires the v1 schema URI and a description; it covers SSE/streamable-http with concrete HTTP(S) URLs, not templated endpoints. We check eligible inline cards and sample at most the first linked card in each catalog we check.",
  a2a: "8 points for an A2A 1.0 card shape declaring a supported interface, capabilities, modes and skills; 4 for recognizable legacy or incomplete metadata. We check only the listed public card paths and do not connect to the agent. Full-points recognition uses /.well-known/agent-card.json with protocol version 1.0: JSONRPC/HTTP+JSON with HTTPS URLs or GRPC with host:port. Other bindings are outside this recognizer, not classified as invalid. /.well-known/agent.json is a legacy compatibility probe, not an alternate v1 path.",
  api: "4 points for a JSON response with a nonempty linkset at the catalog path, or a linked JSON document with OpenAPI markers and paths. We do not validate the full linkset or schema. YAML-only descriptions are not parsed.",
  webmcp:
    "3 points for an initial-HTML form with toolname and tooldescription, from the separate WebMCP declarative explainer. We cannot evaluate document.modelContext or tool behavior without running JavaScript.",
  https:
    "3 for an HTTPS response with TLS validation, plus 4 for a Strict-Transport-Security max-age greater than zero. HTTP→HTTPS redirect testing is deliberately omitted because the scanner only connects over HTTPS.",
  oauth:
    "7 points when JSON fetched from either sampled OAuth metadata path declares a resource or issuer starting with https://. We do not verify the identifier or endpoints, or run an OAuth flow.",
  security:
    "5 points for a text security.txt with a mailto: or HTTPS Contact and an Expires value that parses to a future date. This is not full security.txt validation.",
  payments:
    "6 points for a structurally valid x402 v2 PAYMENT-REQUIRED header on any sampled HTTP 402 response. JSON metadata at /.well-known/x402 is a separate experimental discovery signal and earns no points. The header check requires resource.url and typed required fields on each accepts entry, including a CAIP-2-shaped network, integer amount string and positive integer timeout. We do not attempt payments or verify network support, assets, commercial terms or extensions.",
};
const rubric = analyze("example.com", {});
const stats = benchmarkStats();
const benchmarkDate = formatBenchmarkDate(REFERENCE_BENCHMARKS.scannedAt);
export default function Methodology() {
  return (
    <article className="prose methodology-page">
      <h1>What the score actually means.</h1>
      <p className="method-reviewed">
        Last reviewed <time dateTime={lastReviewed}>{formatBenchmarkDate(lastReviewed)}</time>
      </p>
      <p className="lead">
        A checklist of public website signals. Four blocks, 25 points each. Evidence you can
        inspect, not a certification to buy.
      </p>
      <div className="notice">
        Not every website needs MCP, A2A, OAuth or per-call payments. A lower score can reflect a
        deliberate product choice, not a broken site or a security issue.
      </div>
      <h2>The scale</h2>
      <p>
        These are editorial bands, not an industry standard. We use 25 as the first cutoff because
        it is one block’s worth of points. Good starts at 45, near the midpoint of the 100-point
        scale, and does not mean above the reference median. Strong starts at 65, well above two
        blocks’ worth of points. In the {benchmarkDate} reference set, {stats.bandCounts.strong} of{" "}
        {stats.sampleSize} sites reached Strong. Points can come from any block.
      </p>
      <div className="method-bands">
        {SCORE_BANDS.map((band) => (
          <div key={band.id} className="method-band-row">
            <span className={`band band-${band.id}`}>
              <span className="band-steps" aria-hidden="true">
                {[1, 2, 3, 4].map((step) => (
                  <span key={step} className={step <= band.level ? "filled" : undefined} />
                ))}
              </span>
              <span>{band.label}</span>
              <span className="band-range">{band.range}</span>
            </span>
            <p>{band.summary}</p>
          </div>
        ))}
      </div>
      <p>
        Bands describe points on this checklist, not whether an agent can complete tasks on a site.
        Optional and not-evaluable checks remain in the 100-point denominator.
      </p>
      <h2>Scoring rubric</h2>
      <p>
        Pass earns full points; Partial earns the specified subset. Not detected and Not evaluable
        earn zero. A timeout, blocked request or unsupported destination is not proof that a
        capability is absent. Expand a check to see the HTTP evidence and limitation. Partial
        results also disclose sampled alternatives that could not be evaluated. Text checks accept
        plain text or Markdown Content-Type responses. The llms.txt check uses its own structure
        test, separate from the Clean Markdown check.
      </p>
      {rubric.blocks.map((block) => (
        <section key={block.id} className="method-block">
          <h3>
            {block.label}
            <span>{block.checks.reduce((total, check) => total + check.max, 0)} points</span>
          </h3>
          {block.checks.map((check) => (
            <div key={check.id} className="method-check">
              <div>
                <h4>{check.label}</h4>
                <p>{criteria[check.id]}</p>
                <a href={check.source} target="_blank" rel="noreferrer">
                  {check.sourceLabel ?? "Specification / proposal"} ↗
                </a>
                {check.additionalSources?.map((source) => (
                  <a key={source.url} href={source.url} target="_blank" rel="noreferrer">
                    {source.label} ↗
                  </a>
                ))}
                {check.id === "payments" && (
                  <a href={SOURCES.x402Discovery} target="_blank" rel="noreferrer">
                    Unscored discovery · individual Internet-Draft ↗
                  </a>
                )}
              </div>
              <span>{check.max}</span>
            </div>
          ))}
        </section>
      ))}
      <h2 id="benchmarks" className="section-anchor">
        Reference benchmark set
      </h2>
      <p>
        We scanned a fixed list of {stats.sampleSize} public websites with Rubric v1 on{" "}
        {benchmarkDate} (median {stats.median}, range {stats.min}–{stats.max}). The list spans
        several categories, including developer tools, AI, commerce and media. It is not a random
        sample and is not representative of the web or of any industry. Bot challenges and other
        access limits can leave checks not evaluable; those checks earn zero points.
      </p>
      <p className="benchmark-table-scroll-note">
        Scroll the table horizontally to see bands, block scores and not-evaluable checks.
      </p>
      <div className="benchmark-table-wrap">
        <table className="benchmark-table">
          <thead>
            <tr>
              <th>Domain</th>
              <th>Category</th>
              <th>Score</th>
              <th>Band</th>
              <th>Blocks (D/C/P/T)</th>
              <th>Not eval.</th>
            </tr>
          </thead>
          <tbody>
            {REFERENCE_BENCHMARKS.sites.map((site) => {
              const band = getScoreBand(site.score);
              return (
                <tr key={site.domain}>
                  <td>
                    <Link href={`/report/${site.domain}`}>{site.domain}</Link>
                  </td>
                  <td>{site.category}</td>
                  <td className="mono">{site.score}/100</td>
                  <td>
                    <span className={`band-chip band-${band.id}`}>{band.label}</span>
                  </td>
                  <td className="mono">
                    {site.blocks.discovery}/{site.blocks.content}/{site.blocks.protocols}/
                    {site.blocks.trust}
                  </td>
                  <td className="mono">{site.notEvaluableChecks}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <h2>Scope and limits</h2>
      <p>
        Each on-demand scan uses at most {MAX_REQUESTS} public HTTPS GET requests including
        redirects, up to six concurrently. The initial request and its redirects share a{" "}
        {REQUEST_TIMEOUT_MS / 1000}-second timeout, within a {SCAN_TIMEOUT_MS / 1000}-second overall
        network budget. Each response is limited to {MAX_BYTES / 1_000_000} MB; redirects are capped
        at two and revalidated. We resolve and pin public IPv4 addresses and reject local, private,
        reserved and metadata destinations. IPv6-only sites are not supported in v1.
      </p>
      <p>
        We inspect the root, standard entry points, a linked pricing page, and selected declared
        discovery files. We do not deeply crawl, execute JavaScript, bypass challenges, send
        credentials, initialize MCP, call tools or attempt payments. A WAF may treat our transparent
        ReadyForAgentsBot differently from another agent. A not-detected signal means “not detected
        within this scan,” not “does not exist anywhere.”
      </p>
      <p>
        Emerging conventions such as pricing.md, MCP server cards, WebMCP and x402 discovery can
        change. Sources are linked beside each check. This is structural detection, not an
        exhaustive standards validator. Content-Signal preferences do not confer or verify a
        license. Content Signals is separate from RFC 9309; the WebMCP declarative explainer is
        separate from the Community Group draft.
      </p>
      <h2 id="generators">Generators: useful drafts, not new capabilities</h2>
      <p>
        Generators run deterministically in your browser using detected titles, descriptions and
        navigation. llms.txt drafts include a Base URL and grouped links. pricing.md preserves
        detected excerpts as unverified text and leaves plan terms as TODOs. agent-card.json uses an
        A2A 1.0-shaped JSON draft with endpoint, skill and agent release placeholders. JSONRPC and
        protocol version 1.0 are editable examples, not detected facts about your site.
      </p>
      <p>
        Review and edit every draft. Only publish if you operate an A2A agent. Replace the endpoint,
        skill and agent release placeholders. Confirm the transport, protocol version, capabilities
        and modes against your running agent. This draft does not create a server. No generator
        changes your site, deploys files or verifies prices. Downloading or copying a file does not
        change your score; publish it and re-scan.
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
      <h2>Changelog</h2>
      <ul>
        {methodologyChangelog.map(({ date, summary }) => (
          <li key={date}>
            <time dateTime={date}>{formatBenchmarkDate(date)}</time> — {summary}
          </li>
        ))}
      </ul>
      <p>
        <Link href="/privacy">Read the privacy and data notice</Link> or{" "}
        <Link href="/">check your website →</Link>
      </p>
    </article>
  );
}
