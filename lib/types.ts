export type CheckStatus = "pass" | "partial" | "fail" | "not-evaluable";
export type ReaderTier = "confirmed" | "early" | "low";
export type SignalReaders = {
  tier: ReaderTier;
  label: string;
  summary: string;
  sourceLabel: string;
  sourceUrl: string;
  asOf: string;
};
export type Check = {
  id: string;
  label: string;
  points: number;
  max: number;
  status: CheckStatus;
  unscoredReason?: "legacy-mcp-card";
  evidence: string;
  fix: string;
  source: string;
  sourceLabel?: string;
  additionalSources?: { label: string; url: string }[];
  readers?: SignalReaders;
  url?: string;
  unreadableUrls?: string[];
};
export type Block = { id: string; label: string; description: string; checks: Check[] };
export type SiteMetadata = {
  name: string;
  description: string;
  links: { title: string; url: string }[];
  pricingExcerpt: string;
};
export type Report = {
  version: 1;
  rubricVersion?: number;
  domain: string;
  origin: string;
  scannedAt: string;
  nextScanAt: string;
  score: number;
  band: string;
  blocks: Block[];
  metadata: SiteMetadata;
  requests: number;
  durationMs: number;
  coverage: string;
  unscoredSignals: { label: string; evidence: string; url?: string; source: string }[];
};
export type Probe = {
  url: string;
  status: number;
  headers: Record<string, string>;
  body: string;
  error?: string;
  policyDeniedAt?: string;
};
export type Requester = (url: string, accept?: string) => Promise<Probe>;

export const RUBRIC_VERSION = 2;
export const COOLDOWN_MS = 10 * 60 * 1000;
export const SITE_URL = "https://readyforagents.dev";
export const CACHE_HEADERS = {
  "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
};
export type ScoreBandId = "low" | "fair" | "good" | "strong";
export type ScoreBandInfo = {
  id: ScoreBandId;
  label: string;
  min: number;
  max: number;
  range: string;
  level: 1 | 2 | 3 | 4;
  summary: string;
};

export const SCORE_BANDS: readonly ScoreBandInfo[] = [
  {
    id: "low",
    label: "Low",
    min: 0,
    max: 24,
    range: "0–24",
    level: 1,
    summary: "Less than one block’s worth of rubric points.",
  },
  {
    id: "fair",
    label: "Fair",
    min: 25,
    max: 44,
    range: "25–44",
    level: 2,
    summary: "At least one block’s worth of rubric points.",
  },
  {
    id: "good",
    label: "Good",
    min: 45,
    max: 64,
    range: "45–64",
    level: 3,
    summary: "Near the middle of the scale or higher, short of the Strong band.",
  },
  {
    id: "strong",
    label: "Strong",
    min: 65,
    max: 100,
    range: "65–100",
    level: 4,
    summary: "More than two blocks’ worth of rubric points.",
  },
] as const;

export function getScoreBand(score: number): ScoreBandInfo {
  const bounded = Math.max(0, Math.min(100, Math.round(score)));
  if (bounded >= 65) return SCORE_BANDS[3];
  if (bounded >= 45) return SCORE_BANDS[2];
  if (bounded >= 25) return SCORE_BANDS[1];
  return SCORE_BANDS[0];
}

export const blockScore = (block: Block) =>
  block.checks.reduce((sum, check) => sum + check.points, 0);
export const scoreBand = (score: number) => getScoreBand(score).label;
