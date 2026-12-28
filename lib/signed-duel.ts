import { createHmac, timingSafeEqual } from "node:crypto";
import { BAND_COLORS } from "./badge";
import { compareReports, normalizeDuel, pointWinner } from "./duel";
import { getScoreBand, type Report } from "./types";

const rubric = [
  {
    id: "discovery",
    label: "Discovery",
    signals: [
      ["robots", "Robots & content signals"],
      ["sitemap", "XML sitemap"],
      ["llms", "llms.txt"],
      ["links", "Agent link discovery"],
    ],
  },
  {
    id: "content",
    label: "Content for agents",
    signals: [
      ["markdown", "Clean Markdown"],
      ["pricing", "Pricing in Markdown"],
      ["html", "Readable server HTML"],
      ["schema", "Structured data"],
    ],
  },
  {
    id: "protocols",
    label: "Protocols / Tools",
    signals: [
      ["mcp", "MCP discovery"],
      ["a2a", "A2A agent card"],
      ["api", "API catalog / OpenAPI"],
      ["webmcp", "WebMCP"],
    ],
  },
  {
    id: "trust",
    label: "Trust / Payments",
    signals: [
      ["https", "HTTPS & HSTS"],
      ["oauth", "OAuth discovery"],
      ["security", "Security contact"],
      ["payments", "Agentic payments · optional"],
    ],
  },
] as const;
const encodedWinner = { a: "a", b: "b", tie: "t", "not-evaluable": "n" };

type DuelCard = {
  a: string;
  b: string;
  sa: number;
  sb: number;
  t: string;
  ba: number[];
  bb: number[];
  w: string;
};

function signature(value: string) {
  const secret =
    process.env.REPORT_SIGNING_KEY ||
    (!process.env.VERCEL && ["development", "test"].includes(process.env.NODE_ENV ?? "")
      ? "local-development-only-not-a-production-key"
      : "");
  if (secret.length < 32) throw new Error("Duel card signing is not configured.");
  return createHmac("sha256", secret).update(`duel-v1:${value}`).digest("base64url");
}

export function duelCardToken(a: Report, b: Report) {
  const { blocks } = compareReports(a, b);
  const ba: number[] = [];
  const bb: number[] = [];
  let w = "";
  for (const { id, signals } of rubric) {
    const block = blocks.find((entry) => entry.id === id);
    if (!block) throw new Error("Missing duel card block.");
    ba.push(block.scoreA);
    bb.push(block.scoreB);
    for (const [signalId] of signals) {
      const signal = block.signals.find((entry) => entry.id === signalId);
      if (!signal) throw new Error("Missing duel card signal.");
      w += encodedWinner[signal.winner];
    }
  }
  const payload: DuelCard = {
    a: a.domain,
    b: b.domain,
    sa: a.score,
    sb: b.score,
    t: a.scannedAt,
    ba,
    bb,
    w,
  };
  const value = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${value}.${signature(value)}`;
}

function validScore(value: unknown, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= max;
}

function validBlockScores(value: unknown): value is number[] {
  return (
    Array.isArray(value) &&
    value.length === rubric.length &&
    value.every((score) => validScore(score, 25))
  );
}

export function readDuelCardToken(token: string, now = Date.now()): DuelCard {
  if (token.length > 1024 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{43}$/.test(token))
    throw new Error("Invalid duel card.");
  const [value, mac] = token.split(".");
  if (!timingSafeEqual(Buffer.from(mac), Buffer.from(signature(value))))
    throw new Error("Invalid duel card.");
  const data = JSON.parse(Buffer.from(value, "base64url").toString());
  if (
    !data ||
    typeof data.a !== "string" ||
    typeof data.b !== "string" ||
    !validScore(data.sa, 100) ||
    !validScore(data.sb, 100) ||
    !validBlockScores(data.ba) ||
    !validBlockScores(data.bb) ||
    typeof data.w !== "string" ||
    !/^[abtn]{16}$/.test(data.w) ||
    typeof data.t !== "string"
  )
    throw new Error("Invalid duel card.");
  const [a, b] = normalizeDuel(data.a, data.b);
  if (a !== data.a || b !== data.b) throw new Error("Invalid duel card.");
  const age = now - Date.parse(data.t);
  if (!Number.isFinite(age) || age < -60000 || age > 30 * 86400000)
    throw new Error("Expired duel card.");
  return data;
}

function xml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function shortDomain(domain: string) {
  return domain.length > 21 ? `${domain.slice(0, 11)}…${domain.slice(-9)}` : domain;
}

export function duelCardSvg(data: DuelCard): string {
  const { a, b, sa, sb, ba, bb, w, t } = data;
  const winner = pointWinner(sa, sb);
  const title = `Domain duel: ${a} ${sa}/100 vs ${b} ${sb}/100`;
  const sides = [
    [a, sa],
    [b, sb],
  ] as const;
  const scores = sides
    .map(([domain, score], index) => {
      const x = 32 + index * 396;
      const band = getScoreBand(score);
      return `<rect x="${x}" y="80" width="380" height="94" rx="8" fill="#f7f8f9"/>
<text x="${x + 16}" y="112" font-size="17" font-weight="bold">${index ? "B" : "A"} · ${xml(shortDomain(domain))}</text>
<text x="${x + 16}" y="151" font-size="24" font-weight="bold">${score}/100</text>
<text x="${x + 126}" y="151" font-size="16" fill="${BAND_COLORS[band.id]}">${band.label}</text>`;
    })
    .join("");
  let signalIndex = 0;
  const labels: Record<string, string> = { a: "A wins", b: "B wins", t: "Tie", n: "Not evaluable" };
  const grid = rubric
    .map(({ label, signals }, index) => {
      const x = 32 + (index % 2) * 396;
      const y = 230 + Math.floor(index / 2) * 158;
      const rows = signals
        .map(([, signal], row) => {
          const baseline = y + 57 + row * 22;
          const outcome = labels[w[signalIndex++]];
          return `<text x="${x + 16}" y="${baseline}">${xml(signal)}</text><text x="${x + 364}" y="${baseline}" text-anchor="end" fill="#5b6470">${outcome}</text>`;
        })
        .join("");
      return `<rect x="${x}" y="${y}" width="380" height="144" rx="8" fill="#fff" stroke="#e7e9ec"/>
<text x="${x + 16}" y="${y + 27}" font-size="15" font-weight="bold">${xml(label)}</text>
<text x="${x + 364}" y="${y + 27}" text-anchor="end" font-weight="bold">A ${ba[index]}/25 · B ${bb[index]}/25</text>
${rows}`;
    })
    .join("");
  const outcome =
    winner === "tie"
      ? "Overall tie"
      : `Domain ${winner.toUpperCase()} wins by ${Math.abs(sa - sb)} ${Math.abs(sa - sb) === 1 ? "point" : "points"}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="840" height="594" viewBox="0 0 840 594" role="img" aria-labelledby="duel-title">
<title id="duel-title">${xml(title)}</title>
<rect width="840" height="594" fill="#fff"/>
<rect x="0.5" y="0.5" width="839" height="593" fill="none" stroke="#e7e9ec"/>
<g font-family="DM Sans, Arial, sans-serif" font-size="14" fill="#0b0b0c">
<text x="32" y="53" font-size="27" font-weight="bold">Domain duel</text>
<text x="808" y="53" text-anchor="end" fill="#1d4ed8">readyforagents.dev</text>
${scores}
<text x="32" y="208" font-size="17" font-weight="bold">${outcome}</text>
${grid}
<text x="32" y="566" fill="#5b6470">Scan date · ${xml(t.slice(0, 10))} UTC</text>
<text x="808" y="566" text-anchor="end" fill="#5b6470">Public agent signals</text>
</g>
</svg>`;
}
