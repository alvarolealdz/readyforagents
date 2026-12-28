import Link from "next/link";
import { CopyButton } from "@/components/copy-button";
import { MonthlyDomainsTable } from "@/components/monthly-domains-table";
import { SIGNALS } from "@/lib/benchmark-edition";
import {
  formatEdition,
  type MonthlyReportSnapshot,
  monthlyCitation,
  scanDateFormat,
} from "@/lib/monthly-report";
import { SITE_URL } from "@/lib/types";

const signalNames = {
  ...SIGNALS,
  pricing: "Pricing Markdown (pricing.md)",
  a2a: "A2A card (agent-card.json)",
  mcp: "MCP Server Card",
};
const percent = new Intl.NumberFormat("en", { style: "percent", maximumFractionDigits: 1 });
const badgePath = "/badges/checked-by-readyforagents.svg";
const badgeLabel = "Checked by Ready for Agents";
const badgeDestination = `${SITE_URL}/benchmarks#badge`;
const badgeMarkdown = `[![${badgeLabel}](${SITE_URL}${badgePath})](${badgeDestination})`;
const badgeHtml = `<a href="${badgeDestination}"><img src="${SITE_URL}${badgePath}" alt="${badgeLabel}" width="176" height="28"></a>`;

export function MonthlyReportView({
  snapshot,
  bytes,
}: {
  snapshot: MonthlyReportSnapshot;
  bytes: number;
}) {
  const { edition, startedAt, finishedAt, rubricVersion, domains, signals, config } = snapshot;
  const month = formatEdition(edition);
  const started = scanDateFormat.format(new Date(startedAt));
  const finished = scanDateFormat.format(new Date(finishedAt));
  const measured = domains.filter(({ reason }) => reason === null).length;
  const editionPath = `/benchmarks/${edition}`;
  const downloadPath = `${editionPath}/report.json`;
  const citation = monthlyCitation(snapshot);
  const title = `Agent Readiness Report: ${month}`;
  const description = `Frozen observations of ${signals.length} public agent-readiness signals from a curated panel of ${domains.length} developer and AI domains: ${measured} measured, ${domains.length - measured} not measured. The panel does not represent the web or either sector.`;
  const dataset = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    "@id": `${SITE_URL}${editionPath}#dataset`,
    name: title,
    description,
    url: `${SITE_URL}${editionPath}`,
    creator: { "@type": "Organization", name: "Ready for Agents", url: SITE_URL },
    temporalCoverage: `${startedAt}/${finishedAt}`,
    version: edition,
    measurementTechnique: `Ready for Agents rubric v${rubricVersion}; public HTTPS structural checks`,
    distribution: {
      "@type": "DataDownload",
      contentUrl: `${SITE_URL}${downloadPath}`,
      encodingFormat: "application/json",
      contentSize: `${bytes} bytes`,
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: First-party JSON-LD with HTML delimiters escaped.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(dataset).replace(/</g, "\\u003c") }}
      />
      <h1>{title}</h1>
      <p className="lead">
        A monthly snapshot of public agent-readiness signals on {domains.length} well-known
        developer and AI domains. The panel is hand-picked and does not represent the web or either
        sector.
      </p>
      <p>
        Scanned <time dateTime={startedAt}>{started}</time>
        {finished !== started && (
          <>
            {" "}
            to <time dateTime={finishedAt}>{finished}</time>
          </>
        )}{" "}
        (UTC)
        {" · Rubric v"}
        {rubricVersion}
        {" · "}
        {measured} measured, {domains.length - measured} not measured
      </p>
      <p>
        <a href={downloadPath} download>
          Download frozen JSON
        </a>{" "}
        · {(bytes / 1024).toFixed(1)} KiB
      </p>
      <nav aria-label="On this report">
        <ul className="benchmark-downloads">
          <li>
            <a href="#adoption">Signal adoption</a>
          </li>
          <li>
            <a href="#domains">Domain results</a>
          </li>
          <li>
            <a href="#method">Methodology</a>
          </li>
          <li>
            <a href="#cite">Cite this report</a>
          </li>
          <li>
            <a href="#badge">Embed a badge</a>
          </li>
        </ul>
      </nav>

      <section className="benchmark-edition" id="adoption" aria-labelledby="adoption-heading">
        <h2 id="adoption-heading">Signal adoption</h2>
        <p>
          Adoption is the share of evaluable domains with a full rubric match. Partial matches count
          as evaluable, but not as valid. A dash means no checks were evaluable.
        </p>
        <div className="benchmark-table-wrap">
          <table className="benchmark-table monthly-adoption" aria-label="Signal adoption">
            <thead>
              <tr>
                <th scope="col">Signal</th>
                <th scope="col">Valid / evaluable</th>
                <th scope="col">Adoption</th>
                <th scope="col">Evaluable / planned</th>
              </tr>
            </thead>
            <tbody>
              {signals.map(({ signal, valid, evaluable, planned, adoption }) => (
                <tr key={signal}>
                  <th scope="row">{signalNames[signal]}</th>
                  <td>
                    {valid} / {evaluable}
                  </td>
                  <td>{adoption === null ? "—" : percent.format(adoption)}</td>
                  <td>
                    {evaluable} / {planned}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="benchmark-edition" id="domains" aria-labelledby="domains-heading">
        <h2 id="domains-heading">Domain results</h2>
        <p>
          Scores are frozen as of the scan. “Run scan” opens a fresh public signal check and may
          produce a different result.
        </p>
        <MonthlyDomainsTable domains={domains} />
      </section>

      <section className="benchmark-edition" id="method" aria-labelledby="method-heading">
        <h2 id="method-heading">Methodology and scope</h2>
        <p>
          We selected recognizable AI and developer sites and scanned one at a time, with a{" "}
          {config.betweenDomainDelayMs / 1000}s pause between domains. We did not replace
          unavailable domains. The scanner checked robots.txt before probing each origin, including
          redirect targets. It skipped denied paths, positive crawl delays and unreadable policies;
          a 404 or 410 meant no policy was published.
        </p>
        <p>
          Scans used direct HTTPS on port 443 with DNS-pinned public IPv4, at most{" "}
          {config.maxRequestsPerDomain} requests including redirects and robots checks,{" "}
          {config.maxConcurrentRequests} concurrent requests, {config.maxResponseBytes / 1_000_000}{" "}
          MB per response, two redirect hops, {config.requestTimeoutMs / 1_000} seconds per request
          including its redirects, and {config.networkBudgetMs / 1_000} seconds of network time per
          domain.
        </p>
        <p>
          A domain is not measured if its homepage request does not return HTTP 200 or the scanner
          detects a bot challenge. On measured domains, individual unavailable checks still earn no
          points in the 100-point score but are excluded from adoption rates. The table tracks{" "}
          {signals.length} selected signals; scores use the full Rubric v{rubricVersion}. Card and
          pricing labels name the signal, not necessarily a particular URL: the rubric can recognize
          linked or cataloged cards and partial pricing matches. A legacy MCP card is recorded but
          never counts as valid. Draft conventions and protocol declarations are checked for
          structure only. We did not execute JavaScript, connect to MCP or A2A services, or make
          payments. See the <Link href="/methodology">scanner methodology</Link> for the rubric and
          its sources.
        </p>
      </section>

      <section className="benchmark-edition" id="cite" aria-labelledby="cite-heading">
        <h2 id="cite-heading">Cite this report</h2>
        <p className="monthly-citation">{citation}</p>
        <p>
          <Link href={editionPath}>Permanent edition link</Link>
        </p>
        <CopyButton text={citation}>Copy citation</CopyButton>
      </section>

      <section className="benchmark-edition" id="badge" aria-labelledby="badge-heading">
        <h2 id="badge-heading">Embed the checked badge</h2>
        <p>
          If you ran a scan, you can display this badge to say you used Ready for Agents. The badge
          is self-reported: it does not verify that a scan took place, display a score, or certify
          your site.
        </p>
        {/* biome-ignore lint/performance/noImgElement: Preview the exact static embed asset. */}
        <img src={badgePath} alt={badgeLabel} width={176} height={28} />
        <div className="monthly-badge-actions">
          <CopyButton text={badgeMarkdown}>Copy Markdown</CopyButton>
          <CopyButton text={badgeHtml}>Copy HTML</CopyButton>
        </div>
        <details className="monthly-embed-code">
          <summary>View embed code</summary>
          <h3>Markdown</h3>
          <pre>
            <code>{badgeMarkdown}</code>
          </pre>
          <h3>HTML</h3>
          <pre>
            <code>{badgeHtml}</code>
          </pre>
        </details>
      </section>
    </>
  );
}
