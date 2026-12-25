# Monthly benchmark pilot

The scanner remains the homepage. The monthly benchmark is built from committed files in `public/benchmarks/YYYY-MM/`. Nothing scans during a build or as a Vercel runtime job. The [20-site reference set](../data/reference-benchmarks.json) remains separate.

## Freeze the panel once

The pilot uses the global **November 2026 Chrome UX Report (CrUX)** data, released December 8, 2026. Its rank is an **origin bucket upper bound**, not an exact rank. The two strata use 1,000/5,000/10,000 and 50,000/100,000 respectively. Keep only scan-compatible HTTPS origins, drop the scheme and port to get the canonical hostname, retain subdomains (including `www`), and keep the best source bucket when several rows normalize to the same host. Do not replace unavailable hosts or mix in user submissions. The normalized host frame is not ranked again.

The exact monthly export is the pinned CSV cache in [the source record](../data/benchmark-crux-202611-source.json), not the moving `current.csv.gz`. The cache describes itself as a copy of Google's public CrUX data and does not state a separate dataset license; Google's [CrUX dataset license notice](https://github.com/GoogleChrome/developer.chrome.com/blob/main/site/en/docs/crux/methodology/index.md#license) says CC BY 4.0. Credit Google and the cache, link the license, note the panel filtering/selection and do not imply endorsement.

To re-create the panel with Node 22 from the repository root (use a new output filename to avoid overwriting the committed file):

```sh
source_url=$(node -p 'require("./data/benchmark-crux-202611-source.json").inputUrl')
curl --fail --location "$source_url" --output /path/to/crux-202611.csv.gz
node scripts/select-benchmark-panel.mjs data/benchmark-crux-202611-source.json /path/to/crux-202611.csv.gz readyforagents-benchmark-pilot-v1 /path/to/panel.json
```

The same selector can parse an unheaded Tranco `rank,domain` CSV, provided the input has a permanent list ID and separate, verified reuse terms. Do not re-publish Tranco data on the strength of attribution alone.

## Measure an edition

```sh
node scripts/run-benchmark-edition.mjs data/benchmark-panel.json YYYY-MM /path/to/trial --trial
node scripts/run-benchmark-edition.mjs data/benchmark-panel.json YYYY-MM public/benchmarks/YYYY-MM
```

Use an empty output directory and the current UTC month. Run the trial off Vercel and outside `public`; check time, errors, request count and output size before the full run. Do not retry denied hosts or work around limited connectivity. The runner processes one host at a time, pauses one second between hosts, and checks robots.txt before network probes per origin (including redirects). It skips disallowed paths, origins with a positive crawl delay, and origins with unavailable robots policy except 404/410. These policy checks share the scanner's existing request and time limits; the homepage scanner does not use the benchmark-only policy gate.

The manifest describes source, scan configuration, run time, wire attempts (including redirects and policy requests, not DNS-only attempts), result counts and file sizes. The per-signal rows persist only typed outcomes and effective origins, never source URL paths, bodies or IP addresses. A domain counts as not measured if its homepage is not readable (HTTP 200 without a detected challenge); every signal then has null presence and structural validity. Otherwise, a full rubric match is valid, partial matches count as evaluable but not valid, and a recognized legacy MCP card counts as present but not valid. See `reason` and `status` for the distinction between an inaccessible result and no observed match.

Publish both denominators by stratum. There is no representativeness claim or pooled rate. If later comparing editions in time, show the subset evaluable in both and mark breaks from scanner, rubric or network-policy changes.
