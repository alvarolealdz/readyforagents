import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import { setTimeout } from "node:timers/promises";
import { createServer } from "vite";

const [edition, ...extra] = process.argv.slice(2);
const started = new Date();
if (edition !== started.toISOString().slice(0, 7) || extra.length)
  throw new Error("Usage: node scripts/run-monthly-report.mjs YYYY-MM (current UTC month)");

const directory = `public/benchmarks/${edition}`;
const output = `${directory}/report.json`;
if (
  await access(output).then(
    () => true,
    (error) => {
      if (error.code === "ENOENT") return false;
      throw error;
    },
  )
)
  throw new Error(`The frozen snapshot already exists: ${output}`);

const panel = JSON.parse(await readFile("data/monthly-report-panel.json", "utf8"));
const paceMs = 1_000;
const vite = await createServer({
  server: { middlewareMode: true, ws: false, watch: null },
  appType: "custom",
  logLevel: "error",
});

try {
  const { normalizeDomain } = await vite.ssrLoadModule("/lib/domain.ts");
  const { measureDomainWithReport } = await vite.ssrLoadModule("/lib/benchmark-scan.ts");
  const { summarizeMonthlySignals } = await vite.ssrLoadModule("/lib/monthly-report.ts");
  const scanner = await vite.ssrLoadModule("/lib/scanner/index.ts");
  const network = await vite.ssrLoadModule("/lib/scanner/network.ts");
  const { getScoreBand, RUBRIC_VERSION } = await vite.ssrLoadModule("/lib/types.ts");

  if (
    !Array.isArray(panel) ||
    panel.length < 50 ||
    panel.length > 100 ||
    new Set(panel.map(({ domain }) => domain)).size !== panel.length ||
    panel.some(
      ({ domain, category }) =>
        !["ai", "devtools"].includes(category) || normalizeDomain(domain) !== domain,
    )
  ) {
    throw new Error(
      "Expected 50–100 unique, canonical public hostnames with AI or developer tools categories.",
    );
  }

  const domains = [];
  for (const [index, { domain, category }] of panel.entries()) {
    const { result, report } = await measureDomainWithReport({ domain });
    const { rows, reason, wireRequests } = result;
    domains.push({
      domain,
      category,
      effectiveOrigin: rows[0].effectiveOrigin,
      score: report?.score ?? null,
      band: report ? getScoreBand(report.score).id : null,
      reason,
      wireRequests,
      signals: Object.fromEntries(
        rows.map(({ signal, status, reason, presence, structuralValidity }) => [
          signal,
          { status, reason, presence, structuralValidity },
        ]),
      ),
    });
    console.log(
      `${index + 1}/${panel.length} ${domain}: ${reason ?? "measured"}; ${wireRequests} HTTPS attempts`,
    );
    if (index + 1 < panel.length) await setTimeout(paceMs);
  }

  const snapshot = {
    schemaVersion: 1,
    edition,
    startedAt: started.toISOString(),
    finishedAt: new Date().toISOString(),
    rubricVersion: RUBRIC_VERSION,
    config: {
      maxRequestsPerDomain: scanner.MAX_REQUESTS,
      maxConcurrentRequests: scanner.MAX_CONCURRENT_REQUESTS,
      requestTimeoutMs: network.REQUEST_TIMEOUT_MS,
      networkBudgetMs: scanner.SCAN_TIMEOUT_MS,
      maxResponseBytes: network.MAX_BYTES,
      betweenDomainDelayMs: paceMs,
    },
    domains,
    signals: summarizeMonthlySignals(domains),
  };
  await mkdir(directory, { recursive: true });
  await writeFile(output, `${JSON.stringify(snapshot, null, 2)}\n`, { flag: "wx" });
  console.log(
    `Wrote ${output}; ${domains.filter(({ reason }) => reason === null).length}/${domains.length} measured.`,
  );
} finally {
  await vite.close();
}
