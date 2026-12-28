import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { setTimeout } from "node:timers/promises";
import { createServer } from "vite";

const [panelPath, edition, destination, mode] = process.argv.slice(2);
if (
  !panelPath ||
  !/^\d{4}-(0[1-9]|1[0-2])$/.test(edition ?? "") ||
  !destination ||
  (mode !== undefined && mode !== "--trial")
) {
  throw new Error(
    "Usage: node scripts/run-benchmark-edition.mjs PANEL.json YYYY-MM OUTPUT_DIR [--trial]",
  );
}
const output = path.resolve(destination);
if (mode === "--trial" && output.startsWith(`${path.resolve("public")}${path.sep}`)) {
  throw new Error("Trial outputs must not be placed in public.");
}
const panel = JSON.parse(await readFile(panelPath, "utf8"));
const { domains, ...panelInfo } = panel;
const planned = new Map([
  ["top-10k", 100],
  ["10k-100k", 100],
]);
if (
  panel.schemaVersion !== 1 ||
  !Array.isArray(domains) ||
  domains.length !== 200 ||
  new Set(domains.map(({ domain }) => domain)).size !== 200 ||
  [...planned].some(
    ([id, count]) => domains.filter(({ stratum }) => stratum === id).length !== count,
  )
) {
  throw new Error("Expected a frozen 200-host panel with 100 unique hosts per stratum.");
}
await mkdir(output, { recursive: true });
if ((await readdir(output)).length) throw new Error("The output directory is not empty.");

const scannerHash = createHash("sha256");
for (const dir of ["lib", "lib/scanner"]) {
  for (const name of (await readdir(dir)).sort()) {
    if (dir === "lib" && !/^(benchmark-scan|domain|types)\.ts$/.test(name)) continue;
    if (!name.endsWith(".ts")) continue;
    scannerHash
      .update(`${dir}/${name}\0`)
      .update(await readFile(`${dir}/${name}`))
      .update("\0");
  }
}
scannerHash.update(await readFile("package-lock.json"));
const scannerVersion = `sha256:${scannerHash.digest("hex")}`;
const repoRevision = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
const paceMs = 1_000;
const vite = await createServer({
  server: { middlewareMode: true, ws: false, watch: null },
  appType: "custom",
  logLevel: "error",
});
try {
  const { editionFiles } = await vite.ssrLoadModule("/lib/benchmark-edition.ts");
  const { measureDomain } = await vite.ssrLoadModule("/lib/benchmark-scan.ts");
  const scanner = await vite.ssrLoadModule("/lib/scanner/index.ts");
  const network = await vite.ssrLoadModule("/lib/scanner/network.ts");
  const { RUBRIC_VERSION } = await vite.ssrLoadModule("/lib/types.ts");
  const selected =
    mode === "--trial"
      ? [...planned.keys()].flatMap((id) =>
          domains.filter(({ stratum }) => stratum === id).slice(0, 4),
        )
      : domains;
  const started = new Date();
  if (!started.toISOString().startsWith(edition))
    throw new Error("Edition must match the current UTC month.");
  const rows = [];
  let wireRequests = 0;
  const domainResults = Object.fromEntries(
    [...planned.keys()].map((id) => [id, { measured: 0, notMeasured: 0 }]),
  );
  const errors = {};
  const notEvaluableSignals = {};
  for (const [index, entry] of selected.entries()) {
    const result = await measureDomain(entry);
    rows.push(...result.rows);
    wireRequests += result.wireRequests;
    domainResults[entry.stratum][result.reason ? "notMeasured" : "measured"]++;
    if (result.reason) errors[result.reason] = (errors[result.reason] ?? 0) + 1;
    for (const row of result.rows) {
      if (row.status === "not-evaluable") {
        notEvaluableSignals[row.reason] = (notEvaluableSignals[row.reason] ?? 0) + 1;
      }
    }
    console.log(
      `${index + 1}/${selected.length} ${entry.domain} ${result.reason ?? "measured"}; ${result.wireRequests} HTTPS attempts`,
    );
    if (index + 1 < selected.length) await setTimeout(paceMs);
  }
  const finished = new Date();
  const files = editionFiles(
    {
      schemaVersion: 1,
      edition,
      startedAt: started.toISOString(),
      finishedAt: finished.toISOString(),
      durationMs: +finished - +started,
      scannerVersion,
      rubricVersion: RUBRIC_VERSION,
      config: {
        mode: mode === "--trial" ? "trial" : "edition",
        repoBaseRevision: repoRevision,
        runtime: process.version,
        maxRequestsPerDomain: scanner.MAX_REQUESTS,
        maxConcurrentRequests: scanner.MAX_CONCURRENT_REQUESTS,
        maxConcurrentDomains: 1,
        maxResponseBytes: network.MAX_BYTES,
        requestTimeoutMs: network.REQUEST_TIMEOUT_MS,
        networkBudgetMs: scanner.SCAN_TIMEOUT_MS,
        redirectLimit: 2,
        betweenDomainDelayMs: paceMs,
        userAgent: network.SCANNER_USER_AGENT,
        robots:
          "Before content, check robots.txt per HTTPS origin, including redirect targets; reuse the response for the robots signal. Treat 404/410 as no policy. Withhold on robots denial, positive crawl delay, challenge or unavailable policy. All requests share the scanner's existing limits.",
        network: "Direct public DNS-pinned IPv4, HTTPS port 443, no proxy fallback, no retry",
      },
      panel: panelInfo,
      wireRequests,
      domainResults,
      errors,
      notEvaluableSignals,
    },
    rows,
    panel,
  );
  for (const [name, content] of Object.entries(files)) {
    await writeFile(path.join(output, name), content, { flag: "wx" });
  }
  console.log(
    JSON.stringify({ domainResults, errors, wireRequests, durationMs: +finished - +started }),
  );
} finally {
  await vite.close();
}
