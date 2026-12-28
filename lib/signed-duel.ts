import { createHmac, timingSafeEqual } from "node:crypto";
import { BAND_COLORS } from "./badge";
import {
  compareReports,
  DUEL_CARD_ROW_HEIGHT,
  duelCardSize,
  normalizeDuel,
  pointWinner,
} from "./duel";
import { type CheckStatus, getScoreBand, type Report, RUBRIC_VERSION } from "./types";

const legacyRubric = [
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
const protocols = legacyRubric[2];
const currentRubric = [
  legacyRubric[0],
  legacyRubric[1],
  {
    ...protocols,
    signals: [
      protocols.signals[0],
      protocols.signals[1],
      ["agentSkills", "Agent Skills Discovery"],
      protocols.signals[2],
      protocols.signals[3],
    ],
  },
  legacyRubric[3],
] as const;
const encodedWinner = { a: "a", b: "b", tie: "t", "not-evaluable": "n" };
const encodedStatus: Record<CheckStatus, string> = {
  pass: "p",
  partial: "r",
  fail: "f",
  "not-evaluable": "n",
};
const statusLabels: Record<string, string> = {
  p: "Pass",
  r: "Partial",
  f: "Not detected",
  n: "Not evaluable",
};

type DuelCard = {
  rv?: typeof RUBRIC_VERSION;
  a: string;
  b: string;
  sa: number;
  sb: number;
  ta: string;
  tb: string;
  ba: number[];
  bb: number[];
  w: string;
  ca: string;
  cb: string;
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
  const version = a.rubricVersion ?? 1;
  if (version !== (b.rubricVersion ?? 1) || (version !== 1 && version !== RUBRIC_VERSION))
    throw new Error("Reports use different scoring rubrics.");
  const rubric = version === RUBRIC_VERSION ? currentRubric : legacyRubric;
  const ba: number[] = [];
  const bb: number[] = [];
  let w = "";
  let ca = "";
  let cb = "";
  for (const { id, signals } of rubric) {
    const block = blocks.find((entry) => entry.id === id);
    if (!block) throw new Error("Missing duel card block.");
    ba.push(block.scoreA);
    bb.push(block.scoreB);
    for (const [signalId] of signals) {
      const signal = block.signals.find((entry) => entry.id === signalId);
      if (!signal) throw new Error("Missing duel card signal.");
      w += encodedWinner[signal.winner];
      ca += encodedStatus[signal.a.status];
      cb += encodedStatus[signal.b.status];
    }
  }
  const payload: DuelCard = {
    ...(version === RUBRIC_VERSION ? { rv: version } : {}),
    a: a.domain,
    b: b.domain,
    sa: a.score,
    sb: b.score,
    ta: a.scannedAt,
    tb: b.scannedAt,
    ba,
    bb,
    w,
    ca,
    cb,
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
    value.length === legacyRubric.length &&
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
  const rubric = data?.rv === RUBRIC_VERSION ? currentRubric : legacyRubric;
  const signalCount = rubric.reduce((total, block) => total + block.signals.length, 0);
  if (
    !data ||
    (data.rv !== undefined && data.rv !== RUBRIC_VERSION) ||
    typeof data.a !== "string" ||
    typeof data.b !== "string" ||
    !validScore(data.sa, 100) ||
    !validScore(data.sb, 100) ||
    !validBlockScores(data.ba) ||
    !validBlockScores(data.bb) ||
    typeof data.w !== "string" ||
    data.w.length !== signalCount ||
    /[^abtn]/.test(data.w) ||
    typeof data.ca !== "string" ||
    data.ca.length !== signalCount ||
    /[^prfn]/.test(data.ca) ||
    typeof data.cb !== "string" ||
    data.cb.length !== signalCount ||
    /[^prfn]/.test(data.cb) ||
    typeof data.ta !== "string" ||
    typeof data.tb !== "string"
  )
    throw new Error("Invalid duel card.");
  const [a, b] = normalizeDuel(data.a, data.b);
  if (a !== data.a || b !== data.b) throw new Error("Invalid duel card.");
  const ta = Date.parse(data.ta);
  const tb = Date.parse(data.tb);
  const age = now - Math.min(ta, tb);
  if (!Number.isFinite(age) || Math.max(ta, tb) > now + 60000 || age > 30 * 86400000)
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
  const { a, b, sa, sb, ba, bb, w, ca, cb, ta, tb } = data;
  const rubric = data.rv === RUBRIC_VERSION ? currentRubric : legacyRubric;
  const { width, height } = duelCardSize(data.rv ?? 1);
  const winner = pointWinner(sa, sb);
  const title = `Domain duel: ${a} ${sa}/100 vs ${b} ${sb}/100 · Rubric v${data.rv ?? 1}`;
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
      const y = 230 + Math.floor(index / 2) * 202;
      const boxHeight = 188 + (signals.length - 4) * DUEL_CARD_ROW_HEIGHT;
      const rows = signals
        .map(([, signal], row) => {
          const baseline = y + 54 + row * DUEL_CARD_ROW_HEIGHT;
          const i = signalIndex++;
          return `<text x="${x + 16}" y="${baseline}">${xml(signal)}</text>
<text x="${x + 364}" y="${baseline}" text-anchor="end" fill="#5b6470">${labels[w[i]]}</text>
<text x="${x + 16}" y="${baseline + 14}" font-size="11" fill="#5b6470">A: ${statusLabels[ca[i]]} · B: ${statusLabels[cb[i]]}</text>`;
        })
        .join("");
      return `<rect x="${x}" y="${y}" width="380" height="${boxHeight}" rx="8" fill="#fff" stroke="#e7e9ec"/>
<text x="${x + 16}" y="${y + 27}" font-size="15" font-weight="bold">${xml(label)}</text>
<text x="${x + 364}" y="${y + 27}" text-anchor="end" font-weight="bold">A ${ba[index]}/25 · B ${bb[index]}/25</text>
${rows}`;
    })
    .join("");
  const outcome =
    winner === "tie"
      ? "Overall score tie"
      : `Domain ${winner.toUpperCase()} scored ${Math.abs(sa - sb)} more ${Math.abs(sa - sb) === 1 ? "point" : "points"}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="duel-title">
<title id="duel-title">${xml(title)}</title>
<rect width="${width}" height="${height}" fill="#fff"/>
<rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" fill="none" stroke="#e7e9ec"/>
<g font-family="DM Sans, Arial, sans-serif" font-size="14" fill="#0b0b0c">
<text x="32" y="53" font-size="32" font-weight="bold">Domain duel · Rubric v${data.rv ?? 1}</text>
<text x="808" y="53" text-anchor="end" fill="#1d4ed8">readyforagents.dev</text>
${scores}
<text x="32" y="208" font-size="17" font-weight="bold">${outcome}</text>
${grid}
<text x="32" y="${height - 52}" fill="#5b6470">A scanned ${xml(ta.slice(0, 10))} UTC</text>
<text x="428" y="${height - 52}" fill="#5b6470">B scanned ${xml(tb.slice(0, 10))} UTC</text>
<text x="32" y="${height - 27}" fill="#5b6470">Public signals only. Unevaluable checks earn no points.</text>
</g>
</svg>`;
}
