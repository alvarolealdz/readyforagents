export type CheckStatus = "pass" | "partial" | "fail" | "not-evaluable";
export type Check = {
  id: string;
  label: string;
  points: number;
  max: number;
  status: CheckStatus;
  evidence: string;
  fix: string;
  source: string;
  url?: string;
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
};
export type Probe = {
  url: string;
  status: number;
  headers: Record<string, string>;
  body: string;
  error?: string;
};
export type Requester = (url: string, accept?: string) => Promise<Probe>;

export const COOLDOWN_MS = 10 * 60 * 1000;
export const SITE_URL = "https://readyforagents.dev";
export const CACHE_HEADERS = {
  "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
};
export const blockScore = (block: Block) =>
  block.checks.reduce((sum, check) => sum + check.points, 0);
export const scoreBand = (score: number) =>
  score >= 85 ? "Agent-native" : score >= 65 ? "Agent-ready" : score >= 40 ? "Basic" : "Not ready";
