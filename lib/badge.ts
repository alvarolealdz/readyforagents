import { getScoreBand, type ScoreBandId } from "./types";

export function checkedBadgeSvg(): string {
  return '<svg xmlns="http://www.w3.org/2000/svg" width="176" height="28" role="img" aria-label="Checked by Ready for Agents"><title>Checked by Ready for Agents</title><rect width="176" height="28" rx="4" fill="#0b0b0c"/><path d="M73 0h99a4 4 0 014 4v20a4 4 0 01-4 4H73z" fill="#1d4ed8"/><g fill="#fff" font-family="Arial,sans-serif" font-size="11" text-anchor="middle"><text x="36" y="18">Checked by</text><text x="124" y="18">Ready for Agents</text></g></svg>';
}

export const BAND_COLORS: Record<ScoreBandId, string> = {
  low: "#8c3630",
  fair: "#855408",
  good: "#236344",
  strong: "#14532d",
};

export function badgeSvg(score: number | null): string {
  if (score === null) {
    return '<svg xmlns="http://www.w3.org/2000/svg" width="246" height="28" role="img" aria-label="Public signal score: not scanned"><title>Public signal score: not scanned</title><rect width="246" height="28" rx="4" fill="#0b0b0c"/><path d="M135 0h107a4 4 0 014 4v20a4 4 0 01-4 4H135z" fill="#1d4ed8"/><g fill="#fff" font-family="Arial,sans-serif" font-size="11" text-anchor="middle"><text x="68" y="18">Public signal score</text><text x="190" y="18">not scanned</text></g></svg>';
  }
  const bounded = Math.max(0, Math.min(100, Math.round(score)));
  const band = getScoreBand(bounded);
  const value = `${bounded}/100 · ${band.label}`;
  const fill = BAND_COLORS[band.id];
  // Only controlled text and bounded integers are interpolated into XML.
  return `<svg xmlns="http://www.w3.org/2000/svg" width="246" height="28" role="img" aria-label="Public signal score: ${value}"><title>Public signal score: ${value}</title><rect width="246" height="28" rx="4" fill="#0b0b0c"/><path d="M135 0h107a4 4 0 014 4v20a4 4 0 01-4 4H135z" fill="${fill}"/><g fill="#fff" font-family="Arial,sans-serif" font-size="11" text-anchor="middle"><text x="68" y="18">Public signal score</text><text x="190" y="18">${value}</text></g></svg>`;
}
