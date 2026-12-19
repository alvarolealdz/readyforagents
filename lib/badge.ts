export function badgeSvg(score: number | null): string {
  const value =
    score === null ? "not scanned" : `${Math.max(0, Math.min(100, Math.round(score)))}/100`;
  // Only controlled text and bounded integers are interpolated into XML.
  return `<svg xmlns="http://www.w3.org/2000/svg" width="210" height="28" role="img" aria-label="Public signal score: ${value}"><title>Public signal score: ${value}</title><rect width="210" height="28" rx="4" fill="#0b0b0c"/><path d="M145 0h61a4 4 0 014 4v20a4 4 0 01-4 4h-61z" fill="#1d4ed8"/><g fill="#fff" font-family="Arial,sans-serif" font-size="11" text-anchor="middle"><text x="73" y="18">Public signal score</text><text x="177" y="18">${value}</text></g></svg>`;
}
