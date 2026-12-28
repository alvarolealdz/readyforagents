export const methodologyChangelog = [
  {
    id: "2026-12-28-weekly-review",
    date: "2026-12-28",
    summary:
      "Aligned the page with all 17 Rubric v2 checks, clarified static WebMCP detection and how blocked responses are scored, and distinguished the monthly report’s 16 adoption signals from the full score. Cross-checked the Dec 28 Agentic Scout radar: AnswerDotAI’s llms-txt 0.0.8 parser release for the v2.1 proposal (Dec 21); pricing.md remains a publishing convention in the rubric; A2A Python SDK v1.5.0-rc.0 (Dec 22) and draft 1.1 discovery guidance; experimental MCP Server Card hosting in the TypeScript SDK (Dec 23), Inspector 2.21.0 (Dec 26), and Final SEP-2127; the WebMCP draft’s window.toolManager (Dec 24), Confetti’s document.modelContext (Dec 25), and Chromium’s intent targeting M162 (Dec 23); and x402 Go SDK 2.35.0 (Dec 21) and v1/v2 coexistence. No scoring changes or benchmark recalculations.",
  },
  {
    id: "2026-12-28-webmcp-toolmanager",
    date: "2026-12-28",
    summary:
      "The WebMCP check now also counts an inline homepage script that references window.toolManager and names registerTool, the API in the December 24 Community Group draft. document.modelContext and navigator.modelContext still count. Points and the request budget are unchanged. The Dec 20 reference scores were not recalculated.",
  },
  {
    id: "2026-12-28-markdown-and-agent-skills",
    date: "2026-12-28",
    summary:
      "Full Markdown credit now requires Content-Type: text/markdown and Vary: Accept on the negotiated response. Added a structural check for /.well-known/agent-skills/index.json and rebalanced Protocols to 8 points for MCP, 7 for A2A and 3 for Agent Skills, with the block still worth 25. Added dated, sourced reader labels for each signal. The Dec 20 reference scores were not recalculated.",
  },
  {
    id: "2026-12-25-robots-html-detection",
    date: "2026-12-25",
    summary:
      "Changed how robots.txt is checked for HTML: a plain-text or Markdown response is now rejected if it starts with markup, not because it mentions an HTML tag elsewhere. A qualifying file with such a mention can now earn robots points. The Dec 20 reference scores were not recalculated.",
  },
  {
    id: "2026-12-21-weekly-review",
    date: "2026-12-21",
    summary:
      "Reviewed the scanner, reports, badges, reference benchmarks and Dec 21 standards. Fixed llms.txt scoring so an otherwise qualifying file with one leading UTF-8 BOM can earn 8 instead of 4 points. The Dec 20 reference scores were not recalculated.",
  },
  {
    id: "2026-12-21-standards-update",
    date: "2026-12-21",
    summary:
      "Updated scoped llms.txt discovery and v2.1 link handling, WebMCP static signals, bounded AI Catalog discovery for MCP and A2A, and pricing.md presence scoring.",
  },
  {
    id: "2026-12-20-rubric-review",
    date: "2026-12-20",
    summary:
      "Reviewed the rubric against the scanner and clarified redirect timeouts, sitemap fallback, Markdown requirements and x402 scoring. The rubric itself did not change.",
  },
] as const;

export const lastReviewed = methodologyChangelog[0].date;
