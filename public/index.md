# Ready for Agents

> Check which public discovery, content and protocol signals are detected on a website, without signing up.

Paste a public HTTPS domain at https://readyforagents.dev/. The scanner returns an independent 0–100 public signal score across Discovery, Content for agents, Protocols / Tools and Trust / Payments. Each block contributes 25 points. The bands describe points observed, not whether an agent can use the site. Optional and not-evaluable checks stay in the denominator.

## Outputs

- A public report with HTTP evidence, timestamps, sources and practical next steps.
- Editable llms.txt, pricing.md, A2A agent-card.json and experimental MCP Server Card (mcp.json) drafts, plus a deterministic coding-agent fix prompt. Neither uses an LLM.
- A public SVG score badge and copyable Markdown/HTML embeds.
- A link to MCP District when the scanner completes its MCP check without detecting a discovery signal.

## MCP server

Add `https://readyforagents.dev/mcp` (Streamable HTTP, no account) to an MCP client. Its one tool, `scan_site`, takes a public domain and returns the score, check statuses and report link, within the limits below.

## Limits

Read-only, public HTTPS GET requests only. No JavaScript, deep crawling, tool calls, credentials or payments. IPv4-only in v1. A maximum of 24 requests including redirects, 1 MB per response, four seconds per request and eight seconds overall network time.

No database is used. A shared report URL runs a public scan again when opened in a browser (or reuses a warm instance's recent result). It is not a historical snapshot. Signed badges represent that scan for up to 30 days and never start scans. Best-effort per-instance limits: ten-minute domain cooldown, ten new scans/IP/UTC hour, 100 new scans/day, 1,000/month. Counters reset on cold starts and are not global guarantees.

## Read more

- [Methodology](https://readyforagents.dev/methodology)
- [Privacy and data](https://readyforagents.dev/privacy)
- [Pricing](https://readyforagents.dev/pricing.md)
- [Source](https://github.com/alvarolealdz/readyforagents)
