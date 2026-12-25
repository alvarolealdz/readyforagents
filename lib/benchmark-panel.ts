import { createHash } from "node:crypto";
import { normalizeDomain } from "./domain";

export const STRATA = [
  { id: "top-10k", label: "Top 10,000", min: 1, max: 10_000, size: 100 },
  { id: "10k-100k", label: "10,001–100,000", min: 10_001, max: 100_000, size: 100 },
] as const;

export type Stratum = (typeof STRATA)[number]["id"];
export type PanelRow = { domain: string; stratum: Stratum; rank: number };
export type PanelSource = {
  name: "CrUX" | "Tranco";
  id: string;
  url: string;
  rankKind: "bucket upper bound" | "exact";
  attribution: string;
  license: string;
  licenseUrl: string;
  licenseEvidence: string;
  inputSha256: string;
  inputUrl?: string;
  releaseDate: string;
};
export type Panel = ReturnType<typeof selectPanel>;
type Candidate = { domain: string; rank: number };

const hostname = (raw: string, origin: boolean) => {
  try {
    const url = new URL(origin ? raw : `https://${raw}`);
    if (url.pathname !== "/" || url.search || url.hash) return null;
    const domain = normalizeDomain(url.href);
    return !origin && raw !== domain ? null : domain;
  } catch {
    return null;
  }
};

export const sourceAdapters = {
  Tranco: {
    parse: (line: string): Candidate | null => {
      const [rawRank, rawHost, extra] = line.split(",");
      const domain = rawHost && hostname(rawHost, false);
      const rank = Number(rawRank);
      return !extra && domain && /^\d+$/.test(rawRank) ? { rank, domain } : null;
    },
    frame: "Tranco list ranks 1–100,000. Each listed domain has an exact rank.",
  },
  CrUX: {
    parse: (line: string): Candidate | null => {
      const [rawOrigin, rawRank, extra] = line.split(",");
      const domain = rawOrigin && hostname(rawOrigin, true);
      const rank = Number(rawRank);
      return !extra && domain && [1_000, 5_000, 10_000, 50_000, 100_000].includes(rank)
        ? { rank, domain }
        : null;
    },
    frame:
      "Global Chrome UX Report origin buckets 1,000, 5,000 and 10,000 versus 50,000 and 100,000, before HTTPS hostname filtering. The rank is the original origin bucket ceiling, not an exact rank or recalculated hostname rank.",
  },
};

export function selectPanel(csv: string, source: PanelSource, seed: string, size?: number) {
  if (!seed) throw new Error("A published selection seed is required.");
  const adapter = sourceAdapters[source.name];
  if (
    source.name === "CrUX" &&
    !csv.startsWith("origin,rank\n") &&
    !csv.startsWith("origin,rank\r\n")
  )
    throw new Error("Expected CrUX CSV columns: origin,rank.");

  const candidates = new Map<string, number>();
  for (const line of csv.split(/\r?\n/)) {
    const candidate = adapter.parse(line);
    if (!candidate || candidate.rank < 1 || candidate.rank > 100_000) continue;
    const { domain, rank } = candidate;
    candidates.set(domain, Math.min(rank, candidates.get(domain) ?? rank));
  }

  const ordered = [...candidates].map(([domain, rank]) => ({
    domain,
    rank,
    hash: createHash("sha256").update(`${seed}\n${domain}`).digest("hex"),
  }));
  ordered.sort(
    (a, b) => a.hash.localeCompare(b.hash, "en") || a.domain.localeCompare(b.domain, "en"),
  );

  const strata = STRATA.map(({ id, label, min, max, size: defaultSize }) => {
    const eligible = ordered.filter(({ rank }) => rank >= min && rank <= max);
    const planned = size ?? defaultSize;
    if (eligible.length < planned) throw new Error(`Too few eligible hosts in ${id}.`);
    return { id, label, min, max, eligible: eligible.length, planned };
  });
  const domains: PanelRow[] = strata.flatMap(({ id, min, max, planned }) =>
    ordered
      .filter(({ rank }) => rank >= min && rank <= max)
      .slice(0, planned)
      .map(({ domain, rank }) => ({ domain, rank, stratum: id })),
  );
  return {
    schemaVersion: 1,
    source,
    seed,
    samplingMethod:
      "Ascending SHA-256 hex of UTF-8 seed + newline + hostname within each stratum; hostname breaks ties.",
    frame: adapter.frame,
    exclusions:
      "Only public-looking HTTPS hostnames on port 443, no user submissions. CrUX origins are normalized to hostnames with subdomains (including www) retained; duplicate hostnames keep the lowest eligible rank bucket. No substitutions after selection.",
    strata,
    domains,
  };
}
