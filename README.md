# Ready for Agents

A free, no-signup public website scanner. Paste a domain, inspect a transparent 0–100 public signal score in four equal blocks, and generate editable file drafts. Bands describe points observed, not whether an agent can use a site.

## Run

Node 22, npm. `npm ci`, then `npm run dev`; open http://localhost:3000. Checks: `npm run lint`, `npm test`, `npm run typecheck`, `npm run build`.

## MCP server, CLI and GitHub Action

### MCP server

The server uses Streamable HTTP at `https://readyforagents.dev/mcp`. Ready for Agents requires no account or API key.

**Claude Code:** Run this from your project, then use `/mcp` in Claude Code to check the connection.

```sh
claude mcp add --transport http readyforagents https://readyforagents.dev/mcp
```

**Cursor and other clients that support remote URLs in `mcpServers`:** Add the following to your client’s MCP configuration (`.cursor/mcp.json` in a Cursor project). If the file already has an `mcpServers` object, add `readyforagents` to that object.

```json
{
  "mcpServers": {
    "readyforagents": {
      "url": "https://readyforagents.dev/mcp"
    }
  }
}
```

**Claude Desktop:** Add the endpoint URL as a [custom connector](https://support.claude.com/en/articles/11175166-getting-started-with-custom-connectors-using-remote-mcp) rather than adding the JSON above to the desktop config file.

Once connected, ask your client to call `scan_site` with `{"domain":"example.com"}`. The tool returns a 0–100 public signal score, individual check statuses and a report link. The scanner’s best-effort rate limits apply.

### CLI and GitHub Action

The CLI and reusable action are documented in [packages/cli](packages/cli/README.md).

No database or paid service is required. In production (Vercel or self-hosted, including `npm run start`) set a securely generated `REPORT_SIGNING_KEY` (>=32 random characters, stable across deploys) for signed dated badges. Only development/test mode has a clearly non-production fallback. For local production-mode acceptance use a throwaway locally generated key. Never commit the value.

## Routes

- `/`: domain form.
- `/report/<domain>`: shareable link; opens a new on-demand scan in the browser (or reuses a warm instance’s ten-minute result). Not a permanent historical snapshot.
- `/api/badge/<domain>.svg?s=<signed-score>`: cached, dated score badge. It survives memory-cache loss, never starts a scan, and expires after 30 days. It is not an auto-updating latest score.
- `/example`: clearly labeled offline fixture, not a live domain result.
- `/methodology`: complete rubric, sources and limitations.
- `/benchmarks`: latest Agent Readiness Report and archive; `/benchmarks/<YYYY-MM>` cites a fixed edition. See [monthly report operations](docs/monthly-report.md).
- `/webmcp-route-tests`: setup for the [local/CI Playwright reporter](packages/webmcp-route-tests/README.md), separate from the public scanner.
- `/privacy`: temporary data and free usage measurement.

Public files: `/llms.txt`, `/index.md`, `/pricing.md`, `/robots.txt`, `/sitemap.xml`, `/.well-known/security.txt`.

## Boundaries

Public HTTPS/443, DNS-pinned public IPv4 only. No JavaScript execution, deep crawl, auth, MCP initialization, code execution, tool calls or payments. Hard network limits: <=24 GETs including redirects, <=6 concurrent, 1 MB/response, 4 seconds/request and 8 seconds total network time. Structural detection, not certification. Optional capabilities retain fixed weights; a lower score is not proof of a bad website.

MCP points require declared remote metadata (packages alone never qualify); full A2A points require a recognized 1.0 interface shape; x402 points require structural v2 requirements on an actual HTTP 402 header. Experimental `/.well-known/x402` JSON is unscored. See the methodology for exact shape checks and sources; endpoints, tools, agents and payments are never exercised.

Recent reports and cooldowns use bounded process memory. Per-instance rate budgets reset on cold starts and are not a fleet-wide guarantee. Free Vercel platform limits still apply. Never promise durable storage or silently switch to a paid service.

File drafts are deterministic and editable in-browser. Unknown facts remain TODOs; publishing an agent card does not implement an agent. See [AGENTS.md](AGENTS.md) for commands, weekly analytics and hosting notes.
