export const methodologyChangelog = [
  {
    id: "2026-12-21-weekly-review",
    date: "2026-12-21",
    summary:
      "Reviewed the methodology against the scanner, report and badge behavior, reference benchmark data and the Dec 21 standards radar; fixed llms.txt scoring so a single leading UTF-8 BOM is accepted.",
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
