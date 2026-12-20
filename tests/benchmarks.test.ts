import { describe, expect, it } from "vitest";
import { badgeSvg } from "../lib/badge";
import {
  benchmarkStats,
  compareToBenchmarks,
  formatBenchmarkDate,
  REFERENCE_BENCHMARKS,
} from "../lib/benchmarks";
import { getScoreBand, SCORE_BANDS, scoreBand } from "../lib/types";

describe("score bands", () => {
  it("covers 0-100 continuously across four calibrated bands", () => {
    expect(SCORE_BANDS).toHaveLength(4);
    expect(SCORE_BANDS[0].min).toBe(0);
    expect(SCORE_BANDS[3].max).toBe(100);
    for (let i = 1; i < SCORE_BANDS.length; i++) {
      expect(SCORE_BANDS[i].min).toBe(SCORE_BANDS[i - 1].max + 1);
    }
  });

  it.each([
    [0, "low", "Low"],
    [24, "low", "Low"],
    [25, "fair", "Fair"],
    [44, "fair", "Fair"],
    [45, "good", "Good"],
    [64, "good", "Good"],
    [65, "strong", "Strong"],
    [100, "strong", "Strong"],
  ])("maps %i to %s (%s)", (score, id, label) => {
    expect(getScoreBand(score).id).toBe(id);
    expect(scoreBand(score)).toBe(label);
  });

  it("clamps out-of-range scores safely", () => {
    expect(getScoreBand(-10).id).toBe("low");
    expect(getScoreBand(140).id).toBe("strong");
  });
});

describe("reference benchmarks", () => {
  it("contains 20 internally consistent real-scan records", () => {
    expect(REFERENCE_BENCHMARKS.rubricVersion).toBe(1);
    expect(REFERENCE_BENCHMARKS.sampleSize).toBe(20);
    expect(REFERENCE_BENCHMARKS.sites).toHaveLength(20);
    expect(REFERENCE_BENCHMARKS.scannedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    const seen = new Set<string>();
    for (const site of REFERENCE_BENCHMARKS.sites) {
      expect(seen.has(site.domain)).toBe(false);
      seen.add(site.domain);
      const blockSum =
        site.blocks.discovery + site.blocks.content + site.blocks.protocols + site.blocks.trust;
      expect(site.score).toBe(blockSum);
      expect(site.score).toBeGreaterThanOrEqual(0);
      expect(site.score).toBeLessThanOrEqual(100);
    }
  });

  it("computes accurate distribution statistics", () => {
    const stats = benchmarkStats();
    expect(stats.sampleSize).toBe(20);
    expect(stats.min).toBeGreaterThanOrEqual(0);
    expect(stats.max).toBeLessThanOrEqual(100);
    expect(stats.median).toBeGreaterThanOrEqual(stats.min);
    expect(stats.median).toBeLessThanOrEqual(stats.max);
    const totalBands =
      stats.bandCounts.low +
      stats.bandCounts.fair +
      stats.bandCounts.good +
      stats.bandCounts.strong;
    expect(totalBands).toBe(20);
  });

  it("compares an arbitrary domain against reference anchors without duplicates", () => {
    const comparison = compareToBenchmarks(50, "example.com");
    expect(comparison.band.id).toBe("good");
    expect(comparison.summary).toBe("Above 12 of 20 reference scores (median 47, range 7–78).");
    expect(comparison.peers.some((peer) => peer.domain === "example.com" && peer.isCurrent)).toBe(
      true,
    );
    expect(comparison.peers.length).toBe(7);
    for (let i = 1; i < comparison.peers.length; i++) {
      expect(comparison.peers[i - 1].score).toBeGreaterThanOrEqual(comparison.peers[i].score);
    }
  });

  it("deduplicates when scanning a domain already in the anchor set", () => {
    const comparison = compareToBenchmarks(48, "stripe.com");
    const matches = comparison.peers.filter((peer) => peer.domain === "stripe.com");
    expect(matches).toHaveLength(1);
    expect(matches[0].isCurrent).toBe(true);
    expect(matches[0].score).toBe(48);
    expect(matches[0].referenceScore).toBe(41);
  });

  it("formats ISO benchmark dates cleanly in UTC", () => {
    expect(formatBenchmarkDate("2026-12-20")).toBe("Dec 20, 2026");
  });
});

describe("badgeSvg with score bands", () => {
  it("renders score and text band label together for every band", () => {
    expect(badgeSvg(12)).toContain("12/100 · Low");
    expect(badgeSvg(35)).toContain("35/100 · Fair");
    expect(badgeSvg(50)).toContain("50/100 · Good");
    expect(badgeSvg(78)).toContain("78/100 · Strong");
    expect(badgeSvg(null)).toContain("not scanned");
  });
});
