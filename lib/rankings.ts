import rawDataset from "../data/sector-rankings.json";
import { getScoreBand, type ScoreBandId } from "./types";

export const SECTORS = [
  { id: "all", label: "All" },
  { id: "ai", label: "AI" },
  { id: "devtools", label: "Developer tools" },
  { id: "saas", label: "SaaS" },
] as const;

export type SectorFilter = (typeof SECTORS)[number]["id"];
export type Sector = Exclude<SectorFilter, "all">;
export type RankingEntry = {
  domain: string;
  sector: Sector;
  score: number;
  blocks: Record<"discovery" | "content" | "protocols" | "trust", number>;
  notEvaluableChecks: number;
  scannedAt: string;
};

export type RankingsDataset = {
  rubricVersion: number;
  scannedAt: string;
  sites: RankingEntry[];
};

export const SECTOR_RANKINGS = rawDataset as RankingsDataset;

export function rankSites(sites: readonly RankingEntry[], sector: SectorFilter) {
  return sites
    .filter((site) => sector === "all" || site.sector === sector)
    .sort((a, b) => b.score - a.score || a.domain.localeCompare(b.domain));
}

export function rankingStats(sites: readonly RankingEntry[]) {
  const bandCounts: Record<ScoreBandId, number> = { low: 0, fair: 0, good: 0, strong: 0 };
  const scores = sites.map(({ score }) => {
    bandCounts[getScoreBand(score).id]++;
    return score;
  });
  const count = scores.length;
  if (!count) return { count, median: null, average: null, topScore: null, bandCounts };

  scores.sort((a, b) => a - b);
  const midpoint = Math.floor(count / 2);
  return {
    count,
    median: count % 2 ? scores[midpoint] : (scores[midpoint - 1] + scores[midpoint]) / 2,
    average: scores.reduce((sum, score) => sum + score, 0) / count,
    topScore: scores[count - 1],
    bandCounts,
  };
}
