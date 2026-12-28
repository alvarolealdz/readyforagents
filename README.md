# Ready for Agents

A free, no-signup public website scanner. Paste a domain, inspect a transparent 0–100 public signal score in four equal blocks, and generate editable file drafts. Bands describe points observed, not whether an agent can use a site.

## Run

Node 22, npm. `npm ci`, then `npm run dev`; open http://localhost:3000. Checks: `npm run lint`, `npm test`, `npm run typecheck`, `npm run build`.

## MCP server, CLI and GitHub Action

`https://readyforagents.dev/mcp` is a stateless Streamable HTTP MCP server with one tool, `scan_site` (`{"domain": "example.com"}`). It returns the score, check statuses and report link. It needs no account and shares the scanner's bounds and best-effort rate limits. The CLI and reusable action are documented in [packages/cli](packages/cli/README.md).

No database or paid service is required. In production (Vercel or self-hosted, including `npm run start`) set a securely generated `REPORT_SIGNING_KEY` (>=32 random characters, stable across deploys) for signed dated badges. Only development/test mode has a clearly non-production fallback. For local production-mode acceptance use a throwaway locally generated key. Never commit the value.

## Routes

- `/`: domain form.
- `/report/<domain>`: shareable link; opens a new on-demand scan in the browser (or reuses a warm instance’s ten-minute result). Not a permanent historical snapshot.
- `/api/badge/<domain>.svg?s=<signed-score>`: cached, dated score badge. It survives memory-cache loss, never starts a scan, and expires after 30 days. It is not an auto-updating latest score.
- `/example`: clearly labeled offline fixture, not a live domain result.
- `/methodology`: complete rubric, sources and limitations.
- `/benchmarks`: static monthly CrUX panel observations, separate from the reference set. See [benchmark operations](docs/benchmark-pilot.md).
- `/webmcp-route-tests`: setup for the [local/CI Playwright reporter](packages/webmcp-route-tests/README.md), separate from the public scanner.
- `/privacy`: temporary data and free usage measurement.

Public files: `/llms.txt`, `/index.md`, `/pricing.md`, `/robots.txt`, `/sitemap.xml`, `/.well-known/security.txt`.

## Boundaries

Public HTTPS/443, DNS-pinned public IPv4 only. No JavaScript execution, deep crawl, auth, MCP initialization, code execution, tool calls or payments. Hard network limits: <=24 GETs including redirects, <=6 concurrent, 1 MB/response, 4 seconds/request and 8 seconds total network time. Structural detection, not certification. Optional capabilities retain fixed weights; a lower score is not proof of a bad website.

MCP points require declared remote metadata (packages alone never qualify); full A2A points require a recognized 1.0 interface shape; x402 points require structural v2 requirements on an actual HTTP 402 header. Experimental `/.well-known/x402` JSON is unscored. See the methodology for exact shape checks and sources; endpoints, tools, agents and payments are never exercised.

Recent reports and cooldowns use bounded process memory. Per-instance rate budgets reset on cold starts and are not a fleet-wide guarantee. Free Vercel platform limits still apply. Never promise durable storage or silently switch to a paid service.

File drafts are deterministic and editable in-browser. Unknown facts remain TODOs; publishing an agent card does not implement an agent. See [AGENTS.md](AGENTS.md) for commands, weekly analytics and hosting notes.
