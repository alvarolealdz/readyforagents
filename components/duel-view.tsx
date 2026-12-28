"use client";

import Link from "next/link";
import { compareReports, duelPath, type SignalWinner } from "@/lib/duel";
import { type Check, getScoreBand, SITE_URL } from "@/lib/types";
import { CopyButton } from "./copy-button";
import type { DuelResult } from "./duel-client";
import { DuelForm } from "./duel-form";
import { ReportTracker } from "./report-tracker";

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

export function DuelView({ result, production }: { result: DuelResult; production: boolean }) {
  const { a, b, cardPath } = result;
  const left = a.report;
  const right = b.report;
  const duel = compareReports(left, right);
  const leading = duel.winner === "a" ? left.domain : right.domain;
  const margin = `${duel.delta} ${duel.delta === 1 ? "point" : "points"}`;
  const path = duelPath(left.domain, right.domain);
  const markdown = `[![Domain Duel: ${left.domain} ${left.score}/100 vs ${right.domain} ${right.score}/100](${SITE_URL}${cardPath})](${SITE_URL}${path})`;

  return (
    <>
      <ReportTracker production={production} />
      <section className="duel-summary" aria-labelledby="duel-summary">
        <h2 id="duel-summary">
          {duel.winner === "tie" ? "Overall tie" : `${leading} wins by ${margin}`}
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
          <a className="button button-secondary" href={cardPath} target="_blank" rel="noreferrer">
            Open SVG card
          </a>
          <a className="button button-secondary" href={cardPath} download="domain-duel.svg">
            Download SVG
          </a>
        </div>
        <p className="duel-date">
          Shared duel links check both domains when opened; a recent result may be reused within an
          instance’s ten-minute cooldown. The dated card does not rescan and expires after 30 days.
        </p>
      </section>
      <section className="duel-comparison" aria-labelledby="duel-comparison">
        <h2 id="duel-comparison">Signal-by-signal comparison</h2>
        <p>More points wins. If neither scan could evaluate a signal, no winner is shown.</p>
        <div className="duel-blocks">
          {duel.blocks.map((block) => (
            <section className="duel-block" key={block.id} aria-labelledby={`duel-${block.id}`}>
              <h3 id={`duel-${block.id}`}>{block.label}</h3>
              <p className="duel-block-score">
                A: {block.scoreA}/25 · B: {block.scoreB}/25 ·{" "}
                <strong>{winnerLabel(block.winner)}</strong>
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
