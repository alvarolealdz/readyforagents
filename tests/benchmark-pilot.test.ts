import { describe, expect, it, vi } from "vitest";
import {
  editionFiles,
  type Manifest,
  signalIds,
  summarizeSignals,
  unmeasuredDomains,
} from "../lib/benchmark-edition";
import { type PanelSource, selectPanel } from "../lib/benchmark-panel";
import { robotsPolicy, toDomainResult } from "../lib/benchmark-scan";
import { exampleObservations, exampleProbe, exampleReport } from "../lib/example";
import { analyze } from "../lib/scanner/analyze";
import { REQUEST_TIMEOUT_MS, safeGet } from "../lib/scanner/network";
import { type Probe, RUBRIC_VERSION } from "../lib/types";
import decemberManifest from "../public/benchmarks/2026-12/manifest.json";

const source: PanelSource = {
  name: "CrUX",
  id: "sample",
  url: "https://example.org/data",
  releaseDate: "2026-12-08",
  rankKind: "bucket upper bound",
  attribution: "Test data only",
  license: "CC BY 4.0",
  licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
  licenseEvidence: "https://example.org/terms",
  inputSha256: "test",
};
const seed = "test-seed";
const origins = [
  "https://www.alpha.org,1000",
  "http://alpha.org,1000",
  "https://alpha.org,5000",
  "https://beta.org:444,10000",
  "https://beta.org,10000",
  "https://alpha.org.,50000",
  "https://gamma.org,50000",
  "https://delta.org,100000",
  "https://epsilon.org,500000",
];
const csv = (lines: string[]) => ["origin,rank", ...lines, ""].join("\n");

describe("benchmark panel", () => {
  it("selects independently of CSV order, deduplicates hosts across origin buckets, and preserves hostnames", () => {
    const panel = selectPanel(csv(origins), source, seed, 2);
    expect(selectPanel(csv([...origins].reverse()), source, seed, 2)).toEqual(panel);
    expect(panel.strata.map(({ eligible }) => eligible)).toEqual([3, 2]);
    expect(panel.domains.filter(({ stratum }) => stratum === "10k-100k")).toEqual(
      expect.arrayContaining([
        { domain: "gamma.org", rank: 50_000, stratum: "10k-100k" },
        { domain: "delta.org", rank: 100_000, stratum: "10k-100k" },
      ]),
    );
    expect(selectPanel(csv(origins), source, seed, 1).domains).toEqual(
      panel.domains.filter((_, index) => index % 2 === 0),
    );
  });

  it("uses exact Tranco ranks at the stratum boundary", () => {
    const panel = selectPanel(
      "10000,alpha.org\n10001,beta.org\n100001,gamma.org\n",
      { ...source, name: "Tranco", rankKind: "exact" },
      seed,
      1,
    );
    expect(panel.domains).toEqual([
      { domain: "alpha.org", rank: 10_000, stratum: "top-10k" },
      { domain: "beta.org", rank: 10_001, stratum: "10k-100k" },
    ]);
  });
});

describe("edition artifacts", () => {
  it("records a detected legacy MCP card even when a current source cannot be evaluated", () => {
    const probes = exampleObservations();
    probes.linkedMcpCard = exampleProbe(
      "/legacy.json",
      JSON.stringify({
        kind: "product",
        name: "Example",
        description: "Legacy card",
        version: "1.0",
        transport: "streamable-http",
        url: "https://example.com/mcp",
      }),
      "application/json",
    );
    probes.mcpCard = { ...exampleProbe("/.well-known/mcp/server-card.json", ""), status: 403 };
    const entry = { domain: "example.com", rank: 1000, stratum: "top-10k" } as const;
    const { rows } = toDomainResult(entry, analyze(entry.domain, probes), probes, 2);
    expect(rows.find(({ signal }) => signal === "mcp")).toMatchObject({
      status: "not-evaluable",
      presence: true,
      structuralValidity: null,
      reason: "legacy-card",
    });
  });

  it("counts a static Markdown twin as evaluable but not valid under rubric 2", () => {
    const entry = { domain: "example.com", rank: 1000, stratum: "top-10k" } as const;
    const probes = exampleObservations();
    const negotiated = toDomainResult(entry, exampleReport, probes, 15);
    expect(negotiated.rows.find(({ signal }) => signal === "markdown")).toMatchObject({
      status: "pass",
      structuralValidity: true,
    });
    probes.indexMarkdown = { ...probes.markdown, url: "https://example.com/index.md" };
    probes.markdown = { ...probes.home };
    const report = analyze(entry.domain, probes);
    expect(report).toMatchObject({ version: 1, rubricVersion: 2 });
    const { rows } = toDomainResult(entry, report, probes, 15);
    expect(rows.find(({ signal }) => signal === "markdown")).toMatchObject({
      status: "partial",
      reason: "partial-match",
      presence: true,
      structuralValidity: false,
    });
    expect(rows).toHaveLength(16);
    expect(decemberManifest.rubricVersion).toBe(1);
  });

  it("records redirects as origins only and preserves non-measurement without emitting evidence bodies", () => {
    const panel = selectPanel(csv(origins), source, seed, 1);
    const probes = exampleObservations();
    probes.home.url = "https://www.alpha.org/home?name=do-not-persist";
    const first = toDomainResult(panel.domains[0], exampleReport, probes, 15);
    const second = toDomainResult(
      panel.domains[1],
      undefined,
      {
        home: { ...probes.home, status: 0, error: "Request timed out (4 s limit)." },
      },
      2,
    );
    const rows = [...first.rows, ...second.rows];
    expect(rows).toHaveLength(2 * signalIds.length);
    expect(first.rows.find(({ signal }) => signal === "sitemap")).toMatchObject({
      effectiveOrigin: "https://www.alpha.org",
      presence: true,
      structuralValidity: true,
      status: "pass",
    });
    expect(
      second.rows.every(
        (row) =>
          row.status === "not-evaluable" &&
          row.presence === null &&
          row.structuralValidity === null &&
          row.effectiveOrigin === null &&
          row.reason === "timeout",
      ),
    ).toBe(true);
    expect(unmeasuredDomains(rows)).toEqual([
      { domain: panel.domains[1].domain, stratum: "10k-100k", reason: "timeout" },
    ]);
    expect(summarizeSignals(rows).find(({ signal }) => signal === "sitemap")?.strata).toEqual([
      { stratum: "top-10k", planned: 1, evaluable: 1, valid: 1 },
      { stratum: "10k-100k", planned: 1, evaluable: 0, valid: 0 },
    ]);
    const { domains: _, ...panelInfo } = panel;
    const manifest: Omit<Manifest, "files"> = {
      schemaVersion: 1,
      edition: "2026-12",
      startedAt: "2026-12-21T12:00:00Z",
      finishedAt: "2026-12-21T12:00:01Z",
      durationMs: 1000,
      scannerVersion: "test",
      rubricVersion: RUBRIC_VERSION,
      config: {},
      panel: panelInfo,
      wireRequests: 17,
      domainResults: {
        "top-10k": { measured: 1, notMeasured: 0 },
        "10k-100k": { measured: 0, notMeasured: 1 },
      },
      errors: { timeout: 1 },
      notEvaluableSignals: { timeout: signalIds.length },
    };
    const files = editionFiles(manifest, rows, panel);
    expect(JSON.parse(files["signals.json"])).toEqual(rows);
    expect(files["signals.json"]).not.toContain("do-not-persist");
    expect(files["signals.csv"].split("\n")[0]).toBe(
      "domain,stratum,rank,effectiveOrigin,signal,presence,structuralValidity,status,reason",
    );
    expect(JSON.parse(files["manifest.json"]).files).toEqual(
      Object.entries(files).map(([name, body]) => ({ name, bytes: Buffer.byteLength(body) })),
    );
    expect(JSON.parse(files["manifest.json"]).rubricVersion).toBe(2);
  });
});

describe("offline robots policy", () => {
  it("uses the denied redirect origin's policy instead of a referring origin's 404", async () => {
    const referring = "https://alpha.org";
    const target = "https://beta.org";
    const policy = robotsPolicy();
    const fetchRobots = async (url: string) => ({
      url,
      status: url.startsWith(referring) ? 404 : 200,
      headers: { "content-type": "text/plain" },
      body: "User-agent: *\nDisallow: /",
    });
    await expect(policy.allow(new URL(referring), fetchRobots)).resolves.toBe(true);
    const blocked = await safeGet(target, "*/*", undefined, undefined, {
      allow: (url) => policy.allow(url, fetchRobots),
    });
    expect(blocked).toMatchObject({ status: 0, policyDeniedAt: target });
    const result = toDomainResult(
      { domain: "alpha.org", rank: 1000, stratum: "top-10k" },
      undefined,
      { home: { ...blocked, url: referring } },
      3,
      policy.observed,
    );
    expect(result.reason).toBe("robots-policy");
    expect(result.rows[0]).toMatchObject({ effectiveOrigin: null, reason: "robots-policy" });
  });

  it("bounds a pending policy lookup by the request timeout and never opens the timed-out request", async () => {
    vi.useFakeTimers();
    try {
      const consume = vi.fn();
      const pending = safeGet("https://alpha.org/", "*/*", undefined, consume, {
        allow: async () => {
          await new Promise((resolve) => setTimeout(resolve, REQUEST_TIMEOUT_MS + 1000));
          return true;
        },
      });
      await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS);
      await expect(pending).resolves.toMatchObject({
        status: 0,
        error: "Request timed out (4 s limit).",
      });
      await vi.runAllTimersAsync();
      expect(consume).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("shares one fetch per origin and honors applicable path restrictions and crawl delays", async () => {
    const fetchRobots = vi.fn(
      async (url: string): Promise<Probe> => ({
        url,
        status: 200,
        headers: { "content-type": "text/plain" },
        body: url.includes("beta.org")
          ? "User-agent: *\nCrawl-delay: 3"
          : "User-agent: ReadyForAgentsBot\nDisallow: /private\nAllow: /private/public",
      }),
    );
    const policy = robotsPolicy();
    await expect(
      Promise.all([
        policy.allow(new URL("https://alpha.org/private"), fetchRobots),
        policy.allow(new URL("https://alpha.org/private/public"), fetchRobots),
        policy.allow(new URL("https://beta.org/"), fetchRobots),
      ]),
    ).resolves.toEqual([false, true, false]);
    expect(fetchRobots.mock.calls).toEqual([
      ["https://alpha.org/robots.txt", "text/plain"],
      ["https://beta.org/robots.txt", "text/plain"],
    ]);
  });

  it.each([
    "text/html",
    "text/plain",
  ])("withholds access for a 200 HTML soft 404 served as %s", async (mime) => {
    const url = new URL("https://alpha.org/");
    const policy = robotsPolicy();
    await expect(
      policy.allow(url, async (address) => ({
        url: address,
        status: 200,
        headers: { "content-type": mime },
        body: "<!doctype html><html><title>Page not found</title></html>",
      })),
    ).resolves.toBe(false);
  });

  it("honors robots rules when a comment contains an HTML tag", async () => {
    const policy = robotsPolicy();
    const fetchRobots = async (url: string): Promise<Probe> => ({
      url,
      status: 200,
      headers: { "content-type": "text/plain" },
      body: "# Not an <html> document\nUser-agent: *\nDisallow: /private",
    });
    await expect(policy.allow(new URL("https://alpha.org/"), fetchRobots)).resolves.toBe(true);
    await expect(policy.allow(new URL("https://alpha.org/private"), fetchRobots)).resolves.toBe(
      false,
    );
    const observations = {
      ...exampleObservations(),
      robots: await fetchRobots("https://alpha.org/robots.txt"),
    };
    const report = analyze("alpha.org", observations);
    expect(
      report.blocks.flatMap((block) => block.checks).find(({ id }) => id === "robots"),
    ).toMatchObject({ status: "partial" });
  });
});
