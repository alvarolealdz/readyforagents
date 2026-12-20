import rawDataset from "../data/reference-benchmarks.json";
import { getScoreBand, type ScoreBandId, type ScoreBandInfo } from "./types";

export type BenchmarkEntry = {
  domain: string;
  category: string;
  score: number;
  blocks: {
    discovery: number;
    content: number;
    protocols: number;
    trust: number;
  };
  notEvaluableChecks: number;
  scannedAt: string;
};

export type BenchmarkDataset = {
  rubricVersion: number;
  scannedAt: string;
  sampleSize: number;
  note: string;
  sites: BenchmarkEntry[];
};

export type BenchmarkStats = {
  sampleSize: number;
  median: number;
  average: number;
  min: number;
  max: number;
  bandCounts: Record<ScoreBandId, number>;
};

export type BenchmarkPeer = {
  domain: string;
  category: string;
  score: number;
  band: ScoreBandInfo;
  isCurrent: boolean;
  referenceScore?: number;
};

export type BenchmarkComparison = {
  band: ScoreBandInfo;
  stats: BenchmarkStats;
  higherThanCount: number;
  equalCount: number;
  deltaFromMedian: number;
  summary: string;
  peers: BenchmarkPeer[];
};

const ANCHOR_DOMAINS = [
  "resend.com",
  "vercel.com",
  "github.com",
  "stripe.com",
  "openai.com",
  "nytimes.com",
] as const;

export const REFERENCE_BENCHMARKS: BenchmarkDataset = rawDataset;

export function benchmarkStats(
  sites: readonly BenchmarkEntry[] = REFERENCE_BENCHMARKS.sites,
): BenchmarkStats {
  const scores = sites.map((site) => site.score).sort((a, b) => a - b);
  const sampleSize = scores.length;
  const bandCounts: Record<ScoreBandId, number> = { low: 0, fair: 0, good: 0, strong: 0 };

  for (const score of scores) {
    bandCounts[getScoreBand(score).id] += 1;
  }

  if (sampleSize === 0) {
    return { sampleSize: 0, median: 0, average: 0, min: 0, max: 0, bandCounts };
  }

  const mid = Math.floor(sampleSize / 2);
  const median =
    sampleSize % 2 === 1 ? scores[mid] : Math.round((scores[mid - 1] + scores[mid]) / 2);
  const average = Math.round(scores.reduce((sum, score) => sum + score, 0) / sampleSize);

  return {
    sampleSize,
    median,
    average,
    min: scores[0],
    max: scores[sampleSize - 1],
    bandCounts,
  };
}

export function compareToBenchmarks(
  score: number,
  domain: string,
  dataset: BenchmarkDataset = REFERENCE_BENCHMARKS,
): BenchmarkComparison {
  const bounded = Math.max(0, Math.min(100, Math.round(score)));
  const band = getScoreBand(bounded);
  const stats = benchmarkStats(dataset.sites);
  const higherThanCount = dataset.sites.filter((site) => site.score < bounded).length;
  const equalCount = dataset.sites.filter((site) => site.score === bounded).length;
  const deltaFromMedian = bounded - stats.median;

  let summary: string;
  if (stats.sampleSize === 0) {
    summary = "No reference benchmark sites loaded.";
  } else if (higherThanCount === stats.sampleSize) {
    summary = `Higher than all ${stats.sampleSize} reference sites (median ${stats.median}, max ${stats.max}).`;
  } else if (higherThanCount === 0 && equalCount === 0) {
    summary = `Below all ${stats.sampleSize} reference sites (median ${stats.median}, range ${stats.min}–${stats.max}).`;
  } else if (higherThanCount === 0) {
    summary = `Tied with the lowest score in our ${stats.sampleSize}-site reference set (median ${stats.median}, range ${stats.min}–${stats.max}).`;
  } else {
    summary = `Higher than ${higherThanCount} of ${stats.sampleSize} reference sites (median ${stats.median}, range ${stats.min}–${stats.max}).`;
  }

  const normalized = domain.toLowerCase();
  const matched = dataset.sites.find((site) => site.domain.toLowerCase() === normalized);
  const anchors = ANCHOR_DOMAINS.map((anchor) =>
    dataset.sites.find((site) => site.domain === anchor),
  ).filter((site): site is BenchmarkEntry => Boolean(site));

  const peers: BenchmarkPeer[] = anchors
    .filter((site) => site.domain.toLowerCase() !== normalized)
    .map((site) => ({
      domain: site.domain,
      category: site.category,
      score: site.score,
      band: getScoreBand(site.score),
      isCurrent: false,
    }));

  peers.push({
    domain,
    category: matched?.category ?? "This scan",
    score: bounded,
    band,
    isCurrent: true,
    referenceScore: matched && matched.score !== bounded ? matched.score : undefined,
  });

  peers.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
    return a.domain.localeCompare(b.domain);
  });

  return {
    band,
    stats,
    higherThanCount,
    equalCount,
    deltaFromMedian,
    summary,
    peers,
  };
}

export function formatBenchmarkDate(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}
