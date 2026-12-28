import type { Metadata } from "next";
import Link from "next/link";
import { SignalReaders } from "@/components/signal-readers";
import { benchmarkStats, formatBenchmarkDate, REFERENCE_BENCHMARKS } from "@/lib/benchmarks";
import { lastReviewed, methodologyChangelog } from "@/lib/methodology";
import { MAX_REQUESTS, SCAN_TIMEOUT_MS } from "@/lib/scanner";
import { analyze, SOURCES } from "@/lib/scanner/analyze";
import { MAX_BYTES, REQUEST_TIMEOUT_MS } from "@/lib/scanner/network";
import { publicAlternates } from "@/lib/seo";
import { getScoreBand, SCORE_BANDS } from "@/lib/types";

export const metadata: Metadata = {
  title: "Methodology",
  alternates: publicAlternates("/methodology"),
};
const criteria: Record<string, string> = {
  robots:
    "4 points if the sampled robots.txt has a User-agent line and our rules check finds no blanket restriction for OAI-SearchBot, Claude-SearchBot or PerplexityBot. Another 4 for a detected Content-Signal preference. This does not establish whether a crawler can fetch a particular URL. The file must be served as plain text or Markdown and must not start with markup (<); HTML tags inside comments or later lines do not disqualify it.",
  sitemap:
    "5 points for sitemap-shaped XML with a urlset or sitemapindex root and a loc element. If /sitemap.xml does not qualify, we try the first Sitemap entry found in robots.txt when it resolves to an HTTPS URL on the homepage’s final host. The request can follow revalidated public HTTPS redirects. We do not validate entries or require a nonempty loc.",
  llms: "8 for a text response with H1, blockquote summary, H2 section and Markdown list link; 4 for a nonempty text file lacking that recommended structure. A single leading UTF-8 BOM is accepted. If /llms.txt does not earn full points, we try one same-host scoped llms.txt advertised by a describedby link or the llms-txt compatibility relation on the homepage. Links within the index can be absolute or relative to the optional Base URL or the fetched file URL. We do not follow them. The v2.1 proposal requires only H1; the rubric rewards recommended structure.",
  links:
    "4 for a describedby or api-catalog relation, or a text/markdown alternate, in the homepage Link header or HTML link element. This check detects the declaration, not every linked target’s availability.",
  markdown:
    "9 points if GET / with Accept: text/markdown returns HTTP 200, clean Markdown, Content-Type: text/markdown and Accept listed in Vary. A clean text/plain response or clean Markdown without Vary: Accept earns 5, as does a clean fallback at /index.md or /llms-full.txt. Clean Markdown must have an H1, at least 30 trimmed characters and no HTML document wrapper. This samples the Markdown response, not how caches behave. If the homepage and /index.md do not qualify, we try /llms-full.txt only if the request and time budgets allow.",
  pricing:
    "8 points for nonempty plain text or Markdown at /pricing.md, excluding obvious HTML and bare not-found responses. No headings, tables, front matter or price syntax are required. A linked pricing page with price-like text earns 4 points when no readable file is detected. This is a publishing convention, not a schema or verification of commercial terms.",
  html: "5 points when the homepage returns HTTP 200 and the initial HTML body yields at least 120 characters of text after whitespace normalization. We skip script, style, noscript, template and SVG content, but do not calculate what is visually rendered. A detected bot challenge makes the check not evaluable. A heading or title alone does not establish a challenge.",
  schema:
    "3 points for parseable application/ld+json in the initial homepage HTML when the homepage returns HTTP 200 with no probe error or detected bot challenge. A JSON object qualifies if it contains an @type key; we also check array entries and objects in @graph. We do not validate the full schema or the truth of its claims.",
  mcp: "8 points for a remote MCP Server Card found through the draft AI Catalog or a compatibility probe. The recognizer looks for the v1 schema URI, a namespaced name, description, version and an SSE or Streamable HTTP remote with a concrete HTTP(S) URL. Legacy MCP cards found through a catalog are identified as found but earn zero points. Compatibility URLs are scanner heuristics, not required Server Card locations. We do not connect to servers, start packages or call tools.",
  a2a: "7 points for an A2A 1.0 card found through the draft AI Catalog or /.well-known/agent-card.json, with a name, description, agent version, capabilities object, nonempty default input and output modes, and at least one skill. Each skill needs an ID, name, description and tags array. For full credit, at least one interface must declare protocol version 1.0. The scanner recognizes JSONRPC and HTTP+JSON with an HTTPS URL; its current GRPC recognizer accepts only bare host:port, although the A2A 1.0 specification requires an absolute HTTPS URL in production. A spec-compliant gRPC-only card can earn partial credit; do not change its URL to match this heuristic. 4 points for metadata with a name, description, skills array and either a nonempty URL or a nonempty supportedInterfaces array. This can be inline in a catalog or fetched, including from the legacy /.well-known/agent.json compatibility probe. We do not connect to the agent or rule on unsupported bindings.",
  agentSkills:
    "3 points for HTTP 200 returning a JSON object at /.well-known/agent-skills/index.json with a nonempty skills array. Each entry needs nonempty name, description and url strings. We do not validate the full draft schema or follow skill URLs, download artifacts or run instructions.",
  api: "4 points for a JSON object with a nonempty linkset at /.well-known/api-catalog, or for JSON reached through a homepage service-desc link with an openapi string or the swagger string “2.0”, and a truthy paths value. We select the first matching HTTP Link header declaration, or the first matching HTML link when there is no header match, and only fetch an initial target on the homepage’s HTTPS host. We do not validate the full linkset or schema, and we do not parse YAML-only descriptions.",
  webmcp:
    "3 points for a form in the initial homepage HTML with nonempty toolname and tooldescription attributes after trimming, or for qualifying inline JavaScript. The homepage must return HTTP 200, with no probe error or detected bot challenge. We parse classic and module scripts whose src value is absent or empty. We look for dot notation, not bracket notation: modelContext on document or navigator, including forms such as window.document.modelContext, or toolManager directly on window, self or globalThis. For toolManager, the same script must contain the registerTool identifier; it need not call it. These are static signals: we do not run JavaScript, load external scripts or confirm tool registration or behavior.",
  https:
    "3 for an HTTPS response with TLS validation, plus 4 for a Strict-Transport-Security max-age greater than zero. HTTP→HTTPS redirect testing is deliberately omitted because the scanner only connects over HTTPS.",
  oauth:
    "7 points when JSON fetched from either sampled OAuth metadata path declares a resource or issuer starting with https://. We do not verify the identifier or endpoints, or run an OAuth flow.",
  security:
    "5 points for a text security.txt with a mailto: or HTTPS Contact and an Expires value that parses to a future date. This is not full security.txt validation.",
  payments:
    "6 points when a sampled probe ends in HTTP 402 with a base64-encoded JSON PAYMENT-REQUIRED header matching the scanner’s x402 v2 checks. It must declare x402Version: 2, an HTTP(S) resource.url and a nonempty accepts array. Each entry needs a nonempty scheme, asset and payTo, a CAIP-2-shaped network, a digits-only amount string and a positive safe integer maxTimeoutSeconds. JSON metadata at /.well-known/x402 is reported separately and never earns points, but a qualifying HTTP 402 header from that path can. We do not attempt payments or verify network support, assets, commercial terms or extensions.",
};
const rubric = analyze("example.com", {});
const checkCount = rubric.blocks.reduce((count, block) => count + block.checks.length, 0);
const stats = benchmarkStats();
const benchmarkDate = formatBenchmarkDate(REFERENCE_BENCHMARKS.scannedAt);
const referenceVersion = REFERENCE_BENCHMARKS.rubricVersion;
export default function Methodology() {
  return (
    <article className="prose methodology-page">
      <h1>How we score websites</h1>
      <p className="method-reviewed">
        Last reviewed <time dateTime={lastReviewed}>{formatBenchmarkDate(lastReviewed)}</time>
      </p>
      <p className="lead">
        Rubric v{rubric.rubricVersion} scores public website signals using {checkCount} checks
        across four 25-point blocks. A score is not a certification.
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
        earn zero. A timeout, blocked request or unsupported destination does not establish that a
        capability is absent. If a document is blocked but the response headers are available, we
        can still inspect them for HTTPS/HSTS and x402 signals. A full or partial match can earn
        points even if another sampled source was unavailable. In a scan report, expand a check to
        see its evidence summary. Partial results also list sampled sources that could not be
        evaluated. Text checks require a plain-text or Markdown response. The llms.txt check has its
        own structure test, separate from Clean Markdown.
      </p>
      <p>
        Reader labels summarize dated public evidence of adoption, separate from the score. A
        confirmed reader is a documented example, not a measure of prevalence. Early readers include
        limited rollouts or checker support; low confirmed reading means evidence of routine reading
        is limited. These labels do not measure traffic to your site.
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
                {check.readers && <SignalReaders readers={check.readers} />}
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
        We scanned a fixed list of {stats.sampleSize} public websites with Rubric v
        {referenceVersion} on {benchmarkDate} (median {stats.median}, range {stats.min}–{stats.max}
        ). The list spans several categories, including developer tools, AI, commerce and media. It
        is not a random sample and is not representative of the web or of any industry. Bot
        challenges and other access limits can leave checks not evaluable; those checks earn zero
        points.{" "}
        {referenceVersion === 1 &&
          "These scores were recorded before the Dec 21 llms.txt scoring fix and the Dec 28 rubric changes and have not been recalculated. A new scan can score differently even if the site has not changed, including for an otherwise qualifying llms.txt file with a single leading UTF-8 byte-order mark (BOM)."}
      </p>
      <p>
        We publish the <Link href="/benchmarks">Agent Readiness Report</Link> manually each month.
        The frozen Dec 28 edition used Rubric v2 on a separate, curated panel of 60 developer and AI
        domains, of which 48 were measured. The panel is not representative of the web or either
        sector. Scores use all 17 checks, while the adoption table tracks 16 selected signals and
        excludes Agent Skills.
      </p>
      <p>
        For each signal, adoption is full matches divided by evaluable checks. Partial matches count
        only in the denominator. We measure a domain only if its homepage probe returns HTTP 200
        without a detected bot challenge. The benchmark can also withhold the probe under its
        robots.txt policy. See the{" "}
        <Link href="/benchmarks/2026-12#method">December edition’s methodology</Link>. The December
        2026 Chrome UX Report pilot is archived separately from both panels.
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
        Each on-demand scan uses at most {MAX_REQUESTS} public HTTPS GET requests, including
        redirects, with up to six requests running at once. An initial request and its redirects
        share a {REQUEST_TIMEOUT_MS / 1000}-second timeout within an {SCAN_TIMEOUT_MS / 1000}-second
        overall network budget. We cap each response body at {MAX_BYTES / 1_000_000} MB and follow
        at most two redirects per probe, rechecking each destination. We resolve and pin public IPv4
        addresses. The scanner does not support IPv6-only sites.
      </p>
      <p>
        Alongside the URLs listed in the rubric, we check the homepage, /robots.txt, /llms.txt,
        /.well-known/ai-catalog.json, /.well-known/agent-skills/index.json,
        /.well-known/oauth-protected-resource and /.well-known/security.txt. Depending on the
        results, we may also check /.well-known/oauth-authorization-server,
        /.well-known/mcp/catalog.json, /.well-known/mcp/server-card.json and
        /.well-known/mcp-server-card. For MCP and A2A discovery, we check eligible inline cards and
        sample up to two linked cards per type across the well-known and homepage-advertised AI
        Catalogs, within the scan budget. The legacy MCP catalog is a separate compatibility probe.
        The <a href="https://ai-catalog.io/spec/">AI Catalog v0.9 specification</a> is a release
        candidate for v1.0. The{" "}
        <a href="https://github.com/a2aproject/A2A/pull/2240">
          A2A 1.1 development docs change merged October 21, 2026
        </a>{" "}
        makes catalogs the preferred option; released A2A 1.0 still documents the direct card. We do
        not traverse nested catalogs. We may sample a same-host homepage link with a path ending in
        /pricing or /pricing/, and selected discovery files identified by the rubric. We do not
        crawl links recursively, execute JavaScript, bypass challenges, send credentials, initialize
        MCP, call tools or attempt payments. A WAF may treat ReadyForAgentsBot differently from
        another agent. Not detected means the scan did not find the signal, not that the signal does
        not exist.
      </p>
      <p>
        pricing.md is a publishing convention. MCP Server Cards are described in{" "}
        <a href="https://github.com/modelcontextprotocol/modelcontextprotocol/blob/main/seps/2127-mcp-server-cards.md">
          Final SEP-2127
        </a>
        . The extension implementation is still experimental. WebMCP is a Community Group report,
        not a W3C Recommendation. Sources are linked beside each check. This is structural
        detection, not an exhaustive standards validator. Content-Signal preferences do not confer
        or verify a license. Content Signals is separate from RFC 9309; the WebMCP declarative
        explainer is separate from the Community Group draft.
      </p>
      <p>
        WebMCP API names are in transition. The{" "}
        <a href="https://webmachinelearning.github.io/webmcp/">
          Community Group draft of December 24, 2026
        </a>{" "}
        defines <code>window.toolManager</code>.{" "}
        <a href="https://developer.chrome.com/docs/ai/webmcp/updates">
          Chrome’s API updates page (last updated December 14, 2026)
        </a>{" "}
        documents <code>document.modelContext</code>, which{" "}
        <a href="https://github.com/joreilly/Confetti/pull/2215">
          Confetti’s implementation merged on December 25, 2026
        </a>{" "}
        also uses. A{" "}
        <a href="https://www.mail-archive.com/blink-dev@chromium.org/msg18201.html">
          Chromium intent to ship posted December 23, 2026
        </a>{" "}
        estimates milestone 162; an estimate is not a release. The scan counts{" "}
        <code>document.modelContext</code>, <code>navigator.modelContext</code> and{" "}
        <code>window.toolManager</code> under the conditions above, and does not show which one a
        browser supports. Sources checked December 28, 2026.
      </p>
      <h2 id="generators">Generators: useful drafts, not new capabilities</h2>
      <p>
        Generators run deterministically in your browser using detected titles, descriptions and
        navigation. llms.txt drafts include a Base URL and grouped links. pricing.md preserves
        detected excerpts as unverified text and leaves plan terms as TODOs. agent-card.json uses an
        A2A 1.0-shaped JSON draft with endpoint, skill and agent release placeholders. JSONRPC and
        protocol version 1.0 are editable examples, not detected facts about your site. The mcp.json
        template follows the experimental remote MCP Server Card shape and uses placeholders for the
        server name, version and endpoint. Reports with failed or partial checks offer a
        deterministic prompt to copy into your coding agent. Not-evaluable checks are listed
        separately, not assigned as fixes.
      </p>
      <p>
        Review every draft before publishing. Publish agent-card.json only for an A2A agent and
        mcp.json only for a remote MCP server. Replace placeholders and verify the details against
        your running service. The experimental MCP extension recommends adding /server-card to the
        Streamable HTTP endpoint; /.well-known/mcp.json is only an example URL. Advertise the card
        URL in /.well-known/ai-catalog.json. Ready for Agents also tries
        /.well-known/mcp/server-card.json as a compatibility check, not a standard discovery URL.
        Drafts do not create a server, deploy files or verify prices. Re-scan after publishing to
        check what the scanner detects.
      </p>
      <h2>Freshness, fairness and free limits</h2>
      <p>
        Reports are public. Shared report links, including the domain links in the benchmark table,
        request a scan when opened in a browser. A warm instance may return a recent result instead.
        These links are not snapshots; check the report timestamp before comparing it with the dated
        benchmark table. The report shell revalidates after an hour. A signed badge shows the scan’s
        score without starting a scan. Its token is valid for up to 30 days from the scan; a shared
        cache can serve the image for one hour and may serve it stale for up to another day while
        revalidating.
      </p>
      <p>
        A warm instance reuses recent results for ten minutes. Each instance limits new scan
        attempts to 10 per IP per UTC hour, 100 per UTC day and 1,000 per UTC month. A scan attempt
        can count even if the scan fails. These limits are best-effort, can reset on cold starts and
        are not fleet-wide. Platform limits still apply. There is no database or permanent report
        archive.
      </p>
      <h2>Changelog</h2>
      <ul>
        {methodologyChangelog.map(({ id, date, summary }) => (
          <li key={id}>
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
