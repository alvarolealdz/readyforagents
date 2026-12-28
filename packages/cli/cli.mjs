#!/usr/bin/env node
import { appendFileSync } from "node:fs";
import { parseArgs } from "node:util";

const usage = `Usage: readyforagents <domain> [--min-score <0-100>] [--json]

Scans a public HTTPS domain with readyforagents.dev.
Exit codes: 0 success, 1 score below --min-score, 2 error.`;

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      "min-score": { type: "string" },
      json: { type: "boolean" },
      help: { type: "boolean", short: "h" },
    },
  });
  if (values.help) return console.log(usage);
  const min = values["min-score"];
  if (positionals.length !== 1 || (min !== undefined && !/^(100|[1-9]?\d)$/.test(min)))
    throw new Error(usage);
  const base = process.env.READYFORAGENTS_URL || "https://readyforagents.dev";
  const response = await fetch(new URL("/api/scan", base), {
    method: "POST",
    headers: { "Content-Type": "application/json", "User-Agent": "readyforagents-cli" },
    body: JSON.stringify({ domain: positionals[0] }),
    signal: AbortSignal.timeout(30_000),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const message = data?.error;
    throw new Error(
      typeof message === "string" && message
        ? message
        : `Scan unavailable (HTTP ${response.status}).`,
    );
  }
  const { domain, score, band, scannedAt } = data?.report ?? {};
  const badgePath = data?.badgePath;
  if (
    typeof domain !== "string" ||
    !domain ||
    !Number.isInteger(score) ||
    score < 0 ||
    score > 100 ||
    typeof band !== "string" ||
    !band ||
    typeof scannedAt !== "string" ||
    !scannedAt ||
    typeof badgePath !== "string" ||
    !badgePath
  ) {
    throw new Error("Scan unavailable: the server returned an invalid report.");
  }
  const reportUrl = new URL(`/report/${domain}`, base).href;
  const badgeUrl = new URL(badgePath, base).href;
  if (values.json)
    console.log(JSON.stringify({ domain, score, band, scannedAt, reportUrl, badgeUrl }));
  else
    console.log(
      `${domain}: ${score}/100 (${band}) public signal score\nReport: ${reportUrl}\nBadge: ${badgeUrl}`,
    );
  if (process.env.GITHUB_OUTPUT)
    appendFileSync(process.env.GITHUB_OUTPUT, `score=${score}\nreport-url=${reportUrl}\n`);
  if (min !== undefined && score < Number(min)) {
    console.error(`Score ${score} is below the minimum of ${min}.`);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 2;
});
