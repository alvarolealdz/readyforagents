/** biome-ignore-all lint/a11y/useSemanticElements: Explicit table roles preserve semantics when the mobile layout changes display. */
/** biome-ignore-all lint/a11y/noRedundantRoles: Explicit table roles preserve semantics when the mobile layout changes display. */
"use client";

import Link from "next/link";
import { useState } from "react";
import { duelPath } from "@/lib/duel";
import {
  type RankingEntry,
  rankingStats,
  rankSites,
  SECTORS,
  type SectorFilter,
} from "@/lib/rankings";
import { getScoreBand } from "@/lib/types";

const blocks = [
  ["discovery", "Discovery"],
  ["content", "Content"],
  ["protocols", "Protocols"],
  ["trust", "Trust"],
] as const;

const scoreFormat = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });

export function RankingsTable({ sites }: { sites: readonly RankingEntry[] }) {
  const [sector, setSector] = useState<SectorFilter>("all");
  const ranked = rankSites(sites, sector);
  const { count, median, average, topScore } = rankingStats(ranked);

  return (
    <section className="rankings-results" aria-label="Ranking results">
      <fieldset className="rankings-filters">
        <legend className="sr-only">Filter by sector</legend>
        {SECTORS.map(({ id, label }) => {
          const count =
            id === "all" ? sites.length : sites.filter((site) => site.sector === id).length;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={sector === id}
              onClick={() => setSector(id)}
            >
              {label} <span>{count}</span>
            </button>
          );
        })}
      </fieldset>
      <output className="rankings-summary">
        {median === null || average === null || topScore === null
          ? "No scored sites in this sector."
          : `${count} sites · Median ${scoreFormat.format(median)} · Average ${scoreFormat.format(average)} · Top score ${topScore} / 100`}
      </output>
      {ranked.length > 0 && (
        <table className="rankings-table" role="table">
          <caption className="sr-only">Websites ordered by agent readiness score</caption>
          <thead role="rowgroup">
            <tr role="row">
              <th scope="col" role="columnheader">
                Rank
              </th>
              <th scope="col" role="columnheader">
                Domain
              </th>
              <th scope="col" role="columnheader">
                Sector
              </th>
              <th scope="col" role="columnheader">
                Score
              </th>
              <th scope="col" role="columnheader">
                Block scores <span>(out of 25)</span>
              </th>
              <th scope="col" role="columnheader">
                Scan
              </th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {ranked.map((entry, index) => {
              const band = getScoreBand(entry.score);
              const opponent = ranked.find(
                (site) => site.sector === entry.sector && site.domain !== entry.domain,
              );
              return (
                <tr key={entry.domain} role="row">
                  <td className="rankings-rank" role="cell">
                    {index + 1}
                  </td>
                  <th className="rankings-domain" scope="row" role="rowheader">
                    {entry.domain}
                  </th>
                  <td className="rankings-sector" role="cell">
                    {SECTORS.find(({ id }) => id === entry.sector)?.label}
                  </td>
                  <td className="rankings-score" role="cell">
                    <strong>{entry.score}</strong>
                    <span> / 100</span>
                    <small className={`rankings-band band-text-${band.id}`}>{band.label}</small>
                  </td>
                  <td className="rankings-blocks" role="cell">
                    <dl>
                      {blocks.map(([id, label]) => (
                        <div key={id}>
                          <dt>{label}</dt>
                          <dd>
                            {entry.blocks[id]}
                            <span className="sr-only"> out of 25</span>
                          </dd>
                        </div>
                      ))}
                    </dl>
                    {entry.notEvaluableChecks > 0 && (
                      <small>{entry.notEvaluableChecks} not evaluable</small>
                    )}
                  </td>
                  <td className="rankings-report" role="cell">
                    <div className="rankings-actions">
                      <Link href={`/report/${entry.domain}`} prefetch={false}>
                        Run a scan<span className="sr-only"> for {entry.domain}</span>
                        <span aria-hidden="true"> →</span>
                      </Link>
                      {opponent && (
                        <Link
                          className="rankings-duel"
                          href={duelPath(entry.domain, opponent.domain)}
                          prefetch={false}
                        >
                          Duel
                          <span className="sr-only">
                            {" "}
                            {entry.domain} vs {opponent.domain}
                          </span>
                        </Link>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}
