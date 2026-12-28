/** biome-ignore-all lint/a11y/useSemanticElements: Explicit table roles preserve semantics when the mobile layout changes display. */
/** biome-ignore-all lint/a11y/noRedundantRoles: Explicit table roles preserve semantics when the mobile layout changes display. */
"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { REASONS } from "@/lib/benchmark-edition";
import type { MonthlyCategory, MonthlyDomainEntry } from "@/lib/monthly-report";
import type { CheckStatus } from "@/lib/types";

const categories: Record<MonthlyCategory, string> = { ai: "AI", devtools: "Developer tools" };
const keySignals = [
  ["llms", "llms.txt"],
  ["a2a", "A2A card"],
  ["pricing", "pricing.md"],
  ["mcp", "MCP card"],
] as const;
const states: Record<CheckStatus, string> = {
  pass: "Valid",
  partial: "Partial",
  fail: "Not detected",
  "not-evaluable": "Not evaluable",
};

export function MonthlyDomainsTable({ domains }: { domains: MonthlyDomainEntry[] }) {
  const searchId = useId();
  const categoryId = useId();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const filtered = domains.filter(
    (entry) =>
      (category === "all" || entry.category === category) &&
      entry.domain.includes(search.trim().toLowerCase()),
  );

  return (
    <>
      <div className="monthly-filters">
        <div>
          <label htmlFor={searchId}>Search by domain</label>
          <input
            id={searchId}
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <div>
          <label htmlFor={categoryId}>Category</label>
          <select
            id={categoryId}
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            <option value="all">All categories</option>
            <option value="ai">{categories.ai}</option>
            <option value="devtools">{categories.devtools}</option>
          </select>
        </div>
      </div>
      <output className="rankings-summary">
        {filtered.length
          ? `Showing ${filtered.length} of ${domains.length} domains`
          : "No domains match your filters."}
      </output>
      {filtered.length > 0 && (
        <table className="rankings-table monthly-domains" aria-label="Domain results" role="table">
          <thead role="rowgroup">
            <tr role="row">
              <th scope="col" role="columnheader">
                Domain
              </th>
              <th scope="col" role="columnheader">
                Category
              </th>
              <th scope="col" role="columnheader">
                Score
              </th>
              <th scope="col" role="columnheader">
                Key signals
              </th>
              <th scope="col" role="columnheader">
                New scan
              </th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {filtered.map(({ domain, category, score, band, reason, signals }) => (
              <tr key={domain} role="row">
                <th scope="row" className="rankings-domain" role="rowheader">
                  {domain}
                </th>
                <td className="rankings-sector" role="cell">
                  {categories[category]}
                </td>
                <td className="rankings-score" role="cell">
                  {score === null ? (
                    "Not measured"
                  ) : (
                    <>
                      {score}
                      <span>/100</span>
                    </>
                  )}
                  {band && <small className="rankings-band">{band}</small>}
                </td>
                <td className="monthly-key-signals" role="cell">
                  {reason ? (
                    REASONS[reason]
                  ) : (
                    <ul>
                      {keySignals.map(([id, label]) => {
                        const { status, reason } = signals[id];
                        return (
                          <li key={id} data-status={status}>
                            {label}: {reason === "legacy-card" ? "Legacy" : states[status]}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </td>
                <td className="rankings-report" role="cell">
                  <Link
                    href={`/report/${domain}`}
                    prefetch={false}
                    aria-label={`Run a new scan for ${domain}`}
                  >
                    Run scan
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
