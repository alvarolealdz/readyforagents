import Link from "next/link";
import type { Ref } from "react";
import { badgeSvg } from "@/lib/badge";
import { compareToBenchmarks, formatBenchmarkDate, REFERENCE_BENCHMARKS } from "@/lib/benchmarks";
import { buildAgentFixPrompt, summarizeFixes } from "@/lib/fix-prompt";
import {
  blockScore,
  getScoreBand,
  type Report,
  RUBRIC_VERSION,
  SCORE_BANDS,
  SITE_URL,
} from "@/lib/types";
import { CopyButton } from "./copy-button";
import { EvidenceLink } from "./evidence-link";
import { FixPrompt } from "./fix-prompt-control";
import { Generator } from "./generator";
import { ReportTracker } from "./report-tracker";
import { ScanForm } from "./scan-form";
import { SignalReaders } from "./signal-readers";

const statuses = {
  pass: "Pass",
  partial: "Partial",
  fail: "Not detected",
  "not-evaluable": "Not evaluable",
};
const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;
function describeFixes(report: Report) {
  const { core, optional, unreadable, corePoints, optionalPoints } = summarizeFixes(report);
  const found = [
    core.length && `${count(core.length, "check")} to fix (+${count(corePoints, "point")})`,
    optional.length &&
      `${count(optional.length, "capability check")} if ${optional.length === 1 ? "it applies" : "they apply"} (+${count(optionalPoints, "point")})`,
    unreadable.length && `${count(unreadable.length, "check")} to verify`,
  ].filter(Boolean);
  return `One prompt for ${report.domain}: ${found.join(", ")}. It includes pass criteria, steps and ways to verify.`;
}
export function ReportView({
  report,
  demo = false,
  links,
  production = false,
  trackingKey,
  headingRef,
}: {
  report: Report;
  demo?: boolean;
  links?: { reportPath: string; badgePath: string };
  production?: boolean;
  trackingKey?: string;
  headingRef?: Ref<HTMLHeadingElement>;
}) {
  const checks = report.blocks.flatMap((b) => b.checks);
  const mcp = checks.find((c) => c.id === "mcp");
  const legacyMcp = mcp?.unscoredReason === "legacy-mcp-card";
  const reportUrl = `${SITE_URL}${links?.reportPath ?? `/report/${report.domain}`}`;
  const badgeUrl = `${SITE_URL}${links?.badgePath ?? `/api/badge/${report.domain}.svg`}`;
  const missing = checks.filter((c) => c.points < c.max);
  const topFixes = missing
    .filter((c) => c.status !== "not-evaluable")
    .sort((a, b) => b.max - b.points - (a.max - a.points))
    .slice(0, 3);
  const timestamp = `${new Date(report.scannedAt).toISOString().replace("T", " · ").slice(0, 22)} UTC`;
  const band = getScoreBand(report.score);
  const benchmark = compareToBenchmarks(report.score, report.domain);
  const benchmarkDate = formatBenchmarkDate(REFERENCE_BENCHMARKS.scannedAt);
  const referenceVersion = REFERENCE_BENCHMARKS.rubricVersion;
  const rubricVersion = report.rubricVersion ?? RUBRIC_VERSION;
  const rubricsDiffer = referenceVersion !== rubricVersion;
  const clampedScore = Math.max(0, Math.min(100, Math.round(report.score)));
  const fixPrompt = buildAgentFixPrompt(report);
  const fixSummary = describeFixes(report);
  return (
    <>
      {!demo && <ReportTracker key={trackingKey} production={production} />}
      {demo && (
        <div className="notice demo-notice">
          <strong>Illustrative example, not a live scan.</strong> This fixture demonstrates the
          report and editor. <Link href="/">Check your own domain →</Link>
        </div>
      )}
      <div className="report-top">
        <div>
          <Link href="/" className="back-link">
            ← Check another site
          </Link>
          <h1
            ref={headingRef}
            tabIndex={headingRef ? -1 : undefined}
            aria-describedby={headingRef ? "report-availability" : undefined}
          >
            {report.domain}
          </h1>
          <p className="report-date">
            {demo ? "Example data" : `Checked ${timestamp}`} <span>·</span> Rubric v{rubricVersion}
          </p>
        </div>
        <div className="button-row">
          {!demo && (
            <>
              <CopyButton text={reportUrl}>Share report</CopyButton>
              <ScanForm domain={report.domain} nextScanAt={report.nextScanAt} />
            </>
          )}
        </div>
      </div>
      {fixPrompt ? (
        <FixPrompt prompt={fixPrompt} summary={fixSummary} />
      ) : (
        <p className="fix-prompt fix-prompt-clear">All checks pass. There is nothing to fix.</p>
      )}
      <section className="score-panel" aria-labelledby="score-title">
        <div className={`score-summary score-summary-${band.id}`}>
          <h2 className="score-title" id="score-title">
            Public signal score
          </h2>
          <div className={`score-number band-text-${band.id}`}>
            {report.score}
            <span>/100</span>
          </div>
          <span className={`band band-${band.id}`}>
            <span className="band-steps" aria-hidden="true">
              {[1, 2, 3, 4].map((step) => (
                <span key={step} className={step <= band.level ? "filled" : undefined} />
              ))}
            </span>
            <span>{band.label}</span>
            <span className="band-range">{band.range}</span>
          </span>
          <p className="band-summary">{band.summary}</p>
          <p className="score-caveat">
            Observed public signals only. Not a test of whether an agent can use this site.
          </p>
        </div>
        <div className="score-breakdown">
          {report.blocks.map((block, i) => (
            <a href={`#${block.id}`} key={block.id}>
              <span className="block-index">0{i + 1}</span>
              <span>{block.label}</span>
              <strong>
                {blockScore(block)}
                <small>/25</small>
              </strong>
              <span className="meter">
                <span style={{ width: `${blockScore(block) * 4}%` }} />
              </span>
            </a>
          ))}
          <div
            className="band-scale"
            role="img"
            aria-label={`Score ${clampedScore} out of 100 in the ${band.label} band (${band.range}). Reference median is ${benchmark.stats.median}.`}
          >
            <div className="band-scale-track">
              {SCORE_BANDS.map((item) => (
                <span
                  key={item.id}
                  className={`band-scale-seg band-scale-seg-${item.id}${item.id === band.id ? " active" : ""}`}
                  style={{ width: `${item.max - item.min + 1}%` }}
                />
              ))}
              <span
                className="band-scale-median"
                style={{ left: `${benchmark.stats.median}%` }}
                title={`Reference median: ${benchmark.stats.median}/100`}
              />
              <span
                className={`band-scale-marker band-fill-${band.id}`}
                style={{ left: `${clampedScore}%` }}
              />
            </div>
            <div className="band-scale-labels" aria-hidden="true">
              {SCORE_BANDS.map((item) => (
                <span
                  key={item.id}
                  className={item.id === band.id ? `active band-text-${item.id}` : undefined}
                >
                  <strong>{item.label}</strong> {item.range}
                </span>
              ))}
            </div>
          </div>
          <p className="score-note">
            Four equal blocks. Optional features and checks we couldn’t evaluate stay in the
            denominator.
          </p>
        </div>
      </section>
      <p className="coverage-note">{report.coverage}</p>
      {topFixes.length > 0 && (
        <section className="next-steps">
          <h2>Checks with the most available points</h2>
          <div className="priority-list">
            {topFixes.map((check, i) => (
              <EvidenceLink id={`check-${check.id}`} key={check.id}>
                <span className="priority-index">{i + 1}</span>
                <span>
                  {check.label}
                  <small>{check.max - check.points} points available</small>
                </span>
                <span aria-hidden="true">↗</span>
              </EvidenceLink>
            ))}
          </div>
        </section>
      )}
      <section className="benchmark-panel" aria-labelledby="benchmark-title">
        <div className="benchmark-header">
          <div>
            <h2 id="benchmark-title">Comparison with the reference set</h2>
            <p className="benchmark-summary">
              {rubricsDiffer
                ? "The reference set uses a different rubric, so these scores aren’t directly comparable."
                : benchmark.summary}
            </p>
          </div>
          <span className="benchmark-meta">
            Median {benchmark.stats.median}/100 · {benchmark.stats.sampleSize} sites
          </span>
        </div>
        <div className="benchmark-list">
          {benchmark.peers.map((peer) => (
            <div
              key={`${peer.domain}-${peer.isCurrent ? "current" : "ref"}`}
              className={`benchmark-row${peer.isCurrent ? " benchmark-row-current" : ""}`}
            >
              <div className="benchmark-site">
                <strong>{peer.domain}</strong>
                <span>
                  {peer.isCurrent
                    ? demo
                      ? "Illustrative score"
                      : peer.referenceScore !== undefined
                        ? `This scan · reference score ${peer.referenceScore}/100`
                        : "This scan"
                    : peer.category}
                </span>
              </div>
              <div className="benchmark-bar" aria-hidden="true">
                <span className={`band-fill-${peer.band.id}`} style={{ width: `${peer.score}%` }} />
              </div>
              <span className="benchmark-score">
                {peer.score}
                <small>/100</small>
              </span>
              <span className={`band-chip band-${peer.band.id}`}>{peer.band.label}</span>
            </div>
          ))}
        </div>
        <p className="benchmark-footnote">
          The reference bars show selected examples from a fixed list of{" "}
          {benchmark.stats.sampleSize} sites scanned on {benchmarkDate} (Rubric v{referenceVersion}
          ). This is not a representative sample or a site-quality ranking. Checks that could not be
          evaluated earned zero points.{" "}
          {rubricsDiffer &&
            "The reference scores use a different rubric and were not recalculated. "}
          <Link href="/methodology#benchmarks">
            See all {benchmark.stats.sampleSize} reference sites and limitations →
          </Link>{" "}
          · <Link href="/benchmarks">Monthly signal benchmark →</Link>
        </p>
      </section>
      <div className="checks-heading">
        <h2>Checks in this scan</h2>
        <span>
          {checks.filter((c) => c.status === "pass").length} of {checks.length} checks pass
        </span>
      </div>
      <div className="check-blocks">
        {report.blocks.map((block, i) => (
          <section
            id={block.id}
            key={block.id}
            className="check-block section-anchor"
            aria-labelledby={`${block.id}-title`}
          >
            <div className="block-heading">
              <span className="block-index">0{i + 1}</span>
              <div>
                <h3 id={`${block.id}-title`}>{block.label}</h3>
                <p>{block.description}</p>
              </div>
              <strong>
                {blockScore(block)}
                <span>/25</span>
              </strong>
            </div>
            <div>
              {block.checks.map((check) => (
                <details
                  key={check.id}
                  id={`check-${check.id}`}
                  className="check-row section-anchor"
                >
                  <summary>
                    <span className={`status-icon status-${check.status}`} aria-hidden="true">
                      {check.status === "pass"
                        ? "✓"
                        : check.status === "partial"
                          ? "−"
                          : check.status === "not-evaluable"
                            ? "?"
                            : "×"}
                    </span>
                    <span className="check-label">{check.label}</span>
                    <span className={`status-text status-${check.status}`}>
                      {check.unscoredReason === "legacy-mcp-card"
                        ? "Legacy card"
                        : statuses[check.status]}
                    </span>
                    <span className="check-points">
                      {check.points}/{check.max}
                    </span>
                    <span className="disclosure" aria-hidden="true">
                      +
                    </span>
                  </summary>
                  <div className="check-detail">
                    <p>
                      <strong>Evidence</strong> {check.evidence}
                    </p>
                    <p>
                      <strong>What to do</strong> {check.fix}
                    </p>
                    <div className="check-source-links">
                      {check.url && (
                        <a href={check.url} rel="noreferrer" target="_blank">
                          Checked URL ↗
                        </a>
                      )}
                      <a href={check.source} rel="noreferrer" target="_blank">
                        {check.sourceLabel ?? "Specification / proposal"} ↗
                      </a>
                      {check.additionalSources?.map((source) => (
                        <a key={source.url} href={source.url} rel="noreferrer" target="_blank">
                          {source.label} ↗
                        </a>
                      ))}
                    </div>
                    {check.readers && <SignalReaders readers={check.readers} />}
                    {check.id === "payments" &&
                      report.unscoredSignals.map((signal) => (
                        <div className="unscored-note" key={signal.source}>
                          <strong>{signal.label}</strong>
                          <p>{signal.evidence}</p>
                          <div className="check-source-links">
                            {signal.url && (
                              <a href={signal.url} rel="noreferrer" target="_blank">
                                Checked discovery URL ↗
                              </a>
                            )}
                            <a href={signal.source} rel="noreferrer" target="_blank">
                              Individual Internet-Draft ↗
                            </a>
                          </div>
                        </div>
                      ))}
                  </div>
                </details>
              ))}
            </div>
            {block.id === "protocols" && (legacyMcp || mcp?.status === "fail") && (
              <aside className="mcp-note">
                <div>
                  <strong>
                    {legacyMcp
                      ? "Legacy MCP card found, not scored."
                      : "No MCP discovery signal detected in this scan."}
                  </strong>
                  <p>Browse public MCP servers on MCP District.</p>
                </div>
                <a href="https://mcpdistrict.com" target="_blank" rel="noreferrer">
                  Explore MCP District ↗
                </a>
              </aside>
            )}
          </section>
        ))}
      </div>
      <p className="scan-footnote">
        {demo ? "Illustrative fixture, no live requests" : "Read-only scan"} · {report.requests}{" "}
        {demo ? "example" : "bounded"} GET requests · {(report.durationMs / 1000).toFixed(1)} s{" "}
        {demo ? "example duration" : "elapsed"} · No tools invoked or payments attempted.{" "}
        <Link href="/methodology">See limitations →</Link>
      </p>
      <Generator report={report} />
      {!demo && (
        <section className="share-section" aria-labelledby="share-title">
          <div>
            <h2 id="share-title">Share what you’ve checked.</h2>
            <p>
              The link checks the public domain again when opened, or reuses a recent result. The
              signed badge shows that scan's score for up to 30 days; cached copies may remain
              visible briefly.
            </p>
            <a
              className="badge-link"
              href={reportUrl}
              aria-label={`Public signal score ${report.score} out of 100, view report`}
            >
              {/* The SVG is generated from bounded integers only, not remote markup. */}
              <span
                role="img"
                aria-label={`Public signal score ${report.score}/100`}
                // biome-ignore lint/security/noDangerouslySetInnerHtml: badgeSvg accepts a bounded integer, never remote markup.
                dangerouslySetInnerHTML={{ __html: badgeSvg(report.score) }}
              />
            </a>
          </div>
          <div className="embed-options">
            <label htmlFor="badge-markdown">Markdown badge</label>
            <div className="embed-code">
              <input
                id="badge-markdown"
                readOnly
                value={`[![Public signal score ${report.score}/100 · ${band.label}](${badgeUrl})](${reportUrl})`}
                onFocus={undefined}
              />
              <CopyButton
                text={`[![Public signal score ${report.score}/100 · ${band.label}](${badgeUrl})](${reportUrl})`}
              >
                Copy
              </CopyButton>
            </div>
            <label htmlFor="badge-html">HTML badge</label>
            <div className="embed-code">
              <input
                id="badge-html"
                readOnly
                value={`<a href="${reportUrl}"><img src="${badgeUrl}" alt="Public signal score ${report.score}/100 · ${band.label}" width="246" height="28"></a>`}
              />
              <CopyButton
                text={`<a href="${reportUrl}"><img src="${badgeUrl}" alt="Public signal score ${report.score}/100 · ${band.label}" width="246" height="28"></a>`}
              >
                Copy
              </CopyButton>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
