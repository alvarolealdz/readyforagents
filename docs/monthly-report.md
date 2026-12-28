# Monthly Agent Readiness Report

From the repo root on Node 22, run this once in the current UTC month, outside Vercel:

```sh
node scripts/run-monthly-report.mjs YYYY-MM
```

The runner uses the curated panel in `data/monthly-report-panel.json` and writes `public/benchmarks/YYYY-MM/report.json`. It refuses to overwrite an edition. Check the observed coverage and the request budget, then commit the new snapshot through a PR. A build publishes the static edition and links it from the archive; it never scans. There is no scheduled job. Keep the same panel for comparisons and document any changes in a new edition; do not retry or replace inaccessible sites to improve coverage.

Use the edition URL and scan dates to cite results. A full match counts as valid; partial matches are evaluable but not valid. Do not compare rates across changed rubrics without accounting for the change, and note shifts in evaluable coverage. Scores use the full scanner rubric; the snapshot's 16 named signal outcomes are the reporting subset. The panel is not representative.

The [CrUX benchmark pilot](benchmark-pilot.md) and the methodology's 20-site reference set are separate datasets.
