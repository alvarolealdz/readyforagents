import type { Panel, PanelRow, Stratum } from "./benchmark-panel";
import type { CheckStatus } from "./types";

export const SIGNALS = {
  robots: "Robots & content signals",
  sitemap: "XML sitemap",
  llms: "llms.txt",
  links: "Agent link discovery",
  markdown: "Clean Markdown",
  pricing: "Pricing in Markdown",
  html: "Readable server HTML",
  schema: "Structured data",
  mcp: "MCP discovery",
  a2a: "A2A agent card",
  api: "API catalog / OpenAPI",
  webmcp: "WebMCP",
  https: "HTTPS & HSTS",
  oauth: "OAuth discovery",
  security: "Security contact",
  payments: "Agentic payments (optional)",
} as const;

export type Signal = keyof typeof SIGNALS;
export const signalIds = Object.keys(SIGNALS) as Signal[];
export const REASONS = {
  "criteria-met": "Rubric criterion met",
  "partial-match": "Some, not all, rubric criteria met",
  "not-detected": "Rubric did not detect the signal",
  "legacy-card": "Legacy MCP card found, current shape not detected",
  "bot-challenge": "Bot challenge",
  "robots-policy": "Robots policy disallows access, sets a crawl delay or could not be read",
  timeout: "Network timeout",
  "access-denied": "HTTP access denied or rate limited",
  "http-error": "Other HTTP error",
  "network-error": "Network, TLS, DNS or unsupported destination",
  "scan-budget": "Scan budget exhausted or probe not made",
  "unreadable-response": "Response unavailable or unreadable",
} as const;
export type Reason = keyof typeof REASONS;

export type SignalRow = PanelRow & {
  effectiveOrigin: string | null;
  signal: Signal;
  presence: boolean | null;
  structuralValidity: boolean | null;
  status: CheckStatus;
  reason: Reason;
};

export type DomainResult = {
  rows: SignalRow[];
  wireRequests: number;
  reason: Reason | null;
};

export type Manifest = {
  schemaVersion: 1;
  edition: string;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  scannerVersion: string;
  rubricVersion: number;
  config: Record<string, number | string>;
  panel: Omit<Panel, "domains">;
  wireRequests: number;
  domainResults: Record<Stratum, { measured: number; notMeasured: number }>;
  errors: Partial<Record<Reason, number>>;
  notEvaluableSignals: Partial<Record<Reason, number>>;
  files: { name: string; bytes: number }[];
};

const columns = [
  "domain",
  "stratum",
  "rank",
  "effectiveOrigin",
  "signal",
  "presence",
  "structuralValidity",
  "status",
  "reason",
] as const satisfies readonly (keyof SignalRow)[];

export function signalCsv(rows: readonly SignalRow[]) {
  return `${columns.join(",")}\n${rows
    .map((row) =>
      columns
        .map((field) => {
          const value = String(row[field] ?? "");
          return /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
        })
        .join(","),
    )
    .join("\n")}\n`;
}

export function summarizeSignals(rows: readonly SignalRow[]) {
  return signalIds.map((signal) => ({
    signal,
    strata: (["top-10k", "10k-100k"] as const).map((stratum) => {
      const selected = rows.filter((row) => row.signal === signal && row.stratum === stratum);
      return {
        stratum,
        valid: selected.filter((row) => row.structuralValidity === true).length,
        evaluable: selected.filter((row) => row.status !== "not-evaluable").length,
        planned: selected.length,
      };
    }),
  }));
}

export function unmeasuredDomains(rows: readonly SignalRow[]) {
  const groups = new Map<string, SignalRow[]>();
  for (const row of rows) {
    const group = groups.get(row.domain) ?? [];
    group.push(row);
    groups.set(row.domain, group);
  }
  return [...groups.values()]
    .filter((group) => group.every((row) => row.status === "not-evaluable"))
    .map(([row]) => ({ domain: row.domain, stratum: row.stratum, reason: row.reason }));
}

export function editionFiles(manifest: Omit<Manifest, "files">, rows: SignalRow[], panel: Panel) {
  const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;
  const files = {
    "signals.json": json(rows),
    "signals.csv": signalCsv(rows),
    "panel.json": json(panel),
  };
  const sizes = Object.entries(files).map(([name, content]) => ({
    name,
    bytes: Buffer.byteLength(content),
  }));
  let manifestText = json({ ...manifest, files: [...sizes, { name: "manifest.json", bytes: 0 }] });
  for (;;) {
    const bytes = Buffer.byteLength(manifestText);
    const next = json({ ...manifest, files: [...sizes, { name: "manifest.json", bytes }] });
    if (Buffer.byteLength(next) === bytes) return { ...files, "manifest.json": next };
    manifestText = next;
  }
}
