import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import RankingsPage from "../app/rankings/page";
import { type RankingEntry, rankingStats, rankSites, SECTOR_RANKINGS } from "../lib/rankings";
import { elements, textOf } from "../lib/scanner/parse";
import { RUBRIC_VERSION } from "../lib/types";

const { sites, scannedAt } = SECTOR_RANKINGS;

describe("sector rankings", () => {
  it("distinguishes Rubric v1 snapshot scores from current scan and duel scores", () => {
    const paragraphs = elements(renderToStaticMarkup(createElement(RankingsPage)))
      .filter((node) => node.tagName === "p")
      .map(textOf);
    const unevaluable = sites.filter((site) => site.notEvaluableChecks > 0).length;
    expect(paragraphs).toContain(
      `The table shows snapshot scores. Running a scan or opening a duel uses the current scanner (Rubric v${RUBRIC_VERSION}), so scores may differ even if a site hasn’t changed. ${unevaluable} of ${sites.length} sites had at least one check the scanner couldn’t evaluate.`,
    );
  });

  it("contains 50 unique public domains across the three sectors, with scored observations", () => {
    expect(sites).toHaveLength(50);
    expect(new Set(sites.map(({ domain }) => domain)).size).toBe(50);
    expect(rankSites(sites, "ai")).toHaveLength(17);
    expect(rankSites(sites, "devtools")).toHaveLength(17);
    expect(rankSites(sites, "saas")).toHaveLength(16);
    expect(SECTOR_RANKINGS.rubricVersion).toBe(1);

    for (const site of sites) {
      expect(new Date(site.scannedAt).toISOString()).toBe(site.scannedAt);
      expect(site.scannedAt.slice(0, 10) >= scannedAt).toBe(true);
      expect(site.blocks).toEqual({
        discovery: expect.any(Number),
        content: expect.any(Number),
        protocols: expect.any(Number),
        trust: expect.any(Number),
      });
      const scores = Object.values(site.blocks);
      expect(scores.every((score) => Number.isInteger(score) && score >= 0 && score <= 25)).toBe(
        true,
      );
      expect(site.score).toBe(scores.reduce((total, score) => total + score, 0));
      expect(Number.isInteger(site.notEvaluableChecks)).toBe(true);
      expect(site.notEvaluableChecks).toBeGreaterThanOrEqual(0);
    }
  });

  it("orders score descending, breaks ties by domain, and leaves the input alone", () => {
    const inputs: RankingEntry[] = [
      { ...sites[0], domain: "z.example", score: 45, sector: "ai" },
      { ...sites[0], domain: "a.example", score: 45, sector: "ai" },
      { ...sites[0], domain: "b.example", score: 61, sector: "saas" },
    ];
    expect(rankSites(inputs, "all").map(({ domain }) => domain)).toEqual([
      "b.example",
      "a.example",
      "z.example",
    ]);
    expect(rankSites(inputs, "ai").map(({ domain }) => domain)).toEqual(["a.example", "z.example"]);
    expect(rankSites(inputs, "devtools")).toEqual([]);
    expect(inputs[0].domain).toBe("z.example");
  });

  it("summarizes the full score scale, including odd and even medians", () => {
    const inputs = [24, 25, 45, 65].map((score) => ({ ...sites[0], score }));
    expect(rankingStats(inputs)).toEqual({
      count: 4,
      median: 35,
      average: 39.75,
      topScore: 65,
      bandCounts: { low: 1, fair: 1, good: 1, strong: 1 },
    });
    expect(rankingStats(inputs.slice(1)).median).toBe(45);
  });

  it("does not imply a zero score when there are no observations", () => {
    expect(rankingStats([])).toEqual({
      count: 0,
      median: null,
      average: null,
      topScore: null,
      bandCounts: { low: 0, fair: 0, good: 0, strong: 0 },
    });
  });
});
