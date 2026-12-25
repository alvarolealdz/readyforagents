export const methodologyChangelog = [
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
