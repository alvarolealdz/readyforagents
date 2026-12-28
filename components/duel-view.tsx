"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { compareReports, duelCardSize, duelPath, type SignalWinner } from "@/lib/duel";
import { type Check, getScoreBand, SITE_URL } from "@/lib/types";
import { CopyButton } from "./copy-button";
import type { DuelResult } from "./duel-client";
import { DuelForm } from "./duel-form";

const blockLabels = { a: "A scored higher", b: "B scored higher", tie: "Equal scores" };

const statuses = {
  pass: "Pass",
  partial: "Partial",
  fail: "Not detected",
  "not-evaluable": "Not evaluable",
};

function winnerLabel(winner: SignalWinner) {
  if (winner === "not-evaluable") return "Not evaluable";
  if (winner === "tie") return "Tie";
  return winner === "a" ? "A wins" : "B wins";
}

function CheckCell({ check }: { check: Check }) {
  return (
    <td>
      <strong>
        {check.points}/{check.max}
      </strong>
      <small>{statuses[check.status]}</small>
    </td>
  );
}

export function DuelView({ result }: { result: DuelResult }) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const { a, b, cardPath } = result;
  const left = a.report;
  const right = b.report;
  const duel = compareReports(left, right);
  const leading = duel.winner === "a" ? left.domain : right.domain;
  const margin = `${duel.delta} ${duel.delta === 1 ? "point" : "points"}`;
  const path = duelPath(left.domain, right.domain);
  const rubricVersion = left.rubricVersion ?? 1;
  const markdown = `[![Domain Duel: ${left.domain} ${left.score}/100 vs ${right.domain} ${right.score}/100 · Rubric v${rubricVersion}](${SITE_URL}${cardPath})](${SITE_URL}${path})`;

  return (
    <>
      <section className="duel-summary" aria-labelledby="duel-summary">
        <h2 id="duel-summary">
          {duel.winner === "tie" ? "Overall score tie" : `${leading} scored ${margin} more`}
        </h2>
        <div className="duel-scores">
          {[a, b].map(({ report, cached }, index) => {
            const band = getScoreBand(report.score);
            return (
              <div className="duel-score" key={report.domain}>
                <Link href={`/report/${report.domain}`} className="text-link">
                  {index === 0 ? "A" : "B"} · {report.domain}
                </Link>
                <p className="duel-score-value">
                  <strong>
                    {report.score}
                    <small>/100</small>
                  </strong>
                  <span className={`band band-${band.id}`}>{band.label}</span>
                </p>
                <p className="duel-date">
                  <time dateTime={report.scannedAt}>{report.scannedAt.slice(0, 10)} UTC</time>
                  {cached && " · Recent result reused"}
                </p>
              </div>
            );
          })}
        </div>
        <ul className="duel-tally" aria-label="Signal outcomes">
          <li>
            <strong>{duel.signalCounts.a}</strong> A wins
          </li>
          <li>
            <strong>{duel.signalCounts.b}</strong> B wins
          </li>
          <li>
            <strong>{duel.signalCounts.tie}</strong> tied
          </li>
          <li>
            <strong>{duel.signalCounts.notEvaluable}</strong> not evaluable
          </li>
        </ul>
        <div className="duel-actions">
          <CopyButton>Copy duel link</CopyButton>
          <CopyButton text={markdown}>Copy card Markdown</CopyButton>
          <button
            type="button"
            className="button button-secondary"
            aria-expanded={previewOpen}
            aria-controls="duel-card-preview"
            onClick={() => setPreviewOpen((open) => !open)}
          >
            Preview card
          </button>
          <a className="button button-secondary" href={cardPath} download="domain-duel.svg">
            Download SVG
          </a>
        </div>
        <div id="duel-card-preview" hidden={!previewOpen}>
          {previewOpen && (
            <Image
              className="duel-card-preview"
              src={cardPath}
              alt={`Domain Duel card for ${left.domain} and ${right.domain} · Rubric v${rubricVersion}`}
              {...duelCardSize(rubricVersion)}
              unoptimized
            />
          )}
        </div>
        <p className="duel-date">
          Shared duel links check both domains when opened. A recent result may be reused for up to
          ten minutes on the same instance. The card does not rescan. It expires at the origin after
          30 days; a cached copy may remain available briefly.
        </p>
      </section>
      <section className="duel-comparison" aria-labelledby="duel-comparison">
        <h2 id="duel-comparison">Signal-by-signal comparison</h2>
        <p>
          Both domains were scored with rubric v{rubricVersion} using public HTTPS checks. If either
          scan could not evaluate a signal, no winner is shown for that signal. Unevaluable checks
          earn no points in the overall score.
        </p>
        <div className="duel-blocks">
          {duel.blocks.map((block) => (
            <section className="duel-block" key={block.id} aria-labelledby={`duel-${block.id}`}>
              <h3 id={`duel-${block.id}`}>{block.label}</h3>
              <p className="duel-block-score">
                A: {block.scoreA}/25 · B: {block.scoreB}/25 ·{" "}
                <strong>{blockLabels[block.winner]}</strong>
              </p>
              <table aria-labelledby={`duel-${block.id}`}>
                <thead>
                  <tr>
                    <th scope="col">Signal</th>
                    <th scope="col">A</th>
                    <th scope="col">B</th>
                    <th scope="col">Winner</th>
                  </tr>
                </thead>
                <tbody>
                  {block.signals.map((signal) => (
                    <tr key={signal.id}>
                      <th scope="row">{signal.label}</th>
                      <CheckCell check={signal.a} />
                      <CheckCell check={signal.b} />
                      <td>{winnerLabel(signal.winner)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ))}
        </div>
      </section>
      <section className="duel-new">
        <h2>Start a new duel</h2>
        <DuelForm />
      </section>
    </>
  );
}
