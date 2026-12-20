export const methodologyChangelog = [
  {
    date: "2026-12-20",
    summary:
      "Reviewed the rubric against the scanner and clarified redirect timeouts, sitemap fallback, Markdown requirements and x402 scoring. The rubric itself did not change.",
  },
] as const;

export const lastReviewed = methodologyChangelog[0].date;
