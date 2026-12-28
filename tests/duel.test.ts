import { SaxesParser } from "saxes";
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "../app/api/duel/route";
import { GET } from "../app/api/duel-card.svg/route";
import { compareReports } from "../lib/duel";
import { exampleReport } from "../lib/example";
import { scanDomain } from "../lib/scanner";
import { badgeToken } from "../lib/signed-badge";
import { duelCardSvg, duelCardToken, readDuelCardToken } from "../lib/signed-duel";
import { blockScore, type Report } from "../lib/types";

vi.mock("../lib/scanner", () => ({ scanDomain: vi.fn() }));
const scanner = vi.mocked(scanDomain);
afterEach(() => scanner.mockReset());

function report(domain: string, scannedAt = new Date().toISOString()): Report {
  const value = structuredClone(exampleReport);
  return { ...value, domain, origin: `https://${domain}`, scannedAt };
}

function comparisonFixture() {
  const a = report("alpha.com");
  const b = report("bravo.com");
  for (const report of [a, b]) {
    for (const check of report.blocks.flatMap((block) => block.checks)) {
      check.status = "fail";
      check.points = 0;
    }
  }
  Object.assign(a.blocks[0].checks[0], { status: "pass", points: 8 });
  Object.assign(b.blocks[0].checks[1], { status: "pass", points: 5 });
  for (const report of [a, b]) report.blocks[0].checks[2].status = "not-evaluable";
  a.blocks[0].checks[3].status = "not-evaluable";
  a.score = 8;
  b.score = 5;
  return { a, b };
}

describe("compareReports", () => {
  it("compares overall, block and signal points while excluding one- or two-sided non-evaluation", () => {
    const { a, b } = comparisonFixture();
    const duel = compareReports(a, b);
    expect(duel).toMatchObject({
      winner: "a",
      delta: 3,
      signalCounts: { a: 1, b: 1, tie: 13, notEvaluable: 2 },
    });
    expect(compareReports(b, a)).toMatchObject({ winner: "b", delta: 3 });
    expect(duel.blocks).toHaveLength(4);
    expect(duel.blocks[0]).toMatchObject({
      id: "discovery",
      scoreA: 8,
      scoreB: 5,
      winner: "a",
      signals: [
        {
          id: "robots",
          max: 8,
          a: { status: "pass", points: 8 },
          b: { status: "fail" },
          winner: "a",
        },
        { id: "sitemap", winner: "b" },
        { id: "llms", winner: "not-evaluable" },
        { id: "links", winner: "not-evaluable" },
      ],
    });
  });

  it("keeps positive points in the score without awarding a signal against a non-evaluable side", () => {
    const { a, b } = comparisonFixture();
    b.blocks[0].checks[0].status = "not-evaluable";
    const duel = compareReports(a, b);
    expect(duel).toMatchObject({
      winner: "a",
      signalCounts: { a: 0, b: 1, tie: 13, notEvaluable: 3 },
    });
    expect(duel.blocks[0]).toMatchObject({ scoreA: 8, scoreB: 5 });
    expect(duel.blocks[0].signals[0]).toMatchObject({
      id: "robots",
      a: { points: 8, status: "pass" },
      b: { points: 0, status: "not-evaluable" },
      winner: "not-evaluable",
    });
  });

  it("returns a tie and no signal outcomes for two empty rubrics", () => {
    const a = { ...report("alpha.com"), blocks: [], score: 0 };
    const b = { ...a, domain: "bravo.com" };
    expect(compareReports(a, b)).toEqual({
      winner: "tie",
      delta: 0,
      blocks: [],
      signalCounts: { a: 0, b: 0, tie: 0, notEvaluable: 0 },
    });
  });

  it("rejects reports that use different rubrics", () => {
    const { a, b } = comparisonFixture();
    b.blocks[0].checks.pop();
    expect(() => compareReports(a, b)).toThrow("different scoring rubrics");
  });
});

describe("signed duel cards", () => {
  it("round-trips both scores, scan timestamps, block scores, statuses and seventeen rubric outcomes", () => {
    const { a, b } = comparisonFixture();
    a.scannedAt = "2026-12-28T23:58:00.000Z";
    b.scannedAt = "2026-12-29T00:02:00.000Z";
    const token = duelCardToken(a, b);
    expect(readDuelCardToken(token, Date.parse(b.scannedAt))).toEqual({
      rv: 2,
      a: a.domain,
      b: b.domain,
      sa: 8,
      sb: 5,
      ta: a.scannedAt,
      tb: b.scannedAt,
      ba: a.blocks.map(blockScore),
      bb: b.blocks.map(blockScore),
      w: `abnn${"t".repeat(13)}`,
      ca: `pfnn${"f".repeat(13)}`,
      cb: `fpnf${"f".repeat(13)}`,
    });
  });

  it.each([1, undefined])("keeps cards from rubric %s readable without Agent Skills", (version) => {
    const { a, b } = comparisonFixture();
    for (const legacy of [a, b]) {
      legacy.rubricVersion = version;
      const protocols = legacy.blocks.find((block) => block.id === "protocols");
      if (!protocols) throw new Error("Missing fixture protocols block");
      protocols.checks = protocols.checks.filter((check) => check.id !== "agentSkills");
    }
    const payload = readDuelCardToken(duelCardToken(a, b));
    expect(payload.rv).toBeUndefined();
    expect(payload.w).toBe(`abnn${"t".repeat(12)}`);
    const svg = duelCardSvg(payload);
    expect(svg).toContain('viewBox="0 0 840 704"');
    expect(svg).toContain(">Domain duel · Rubric v1</text>");
    expect(svg).toContain(
      '<title id="duel-title">Domain duel: alpha.com 8/100 vs bravo.com 5/100 · Rubric v1</title>',
    );
    expect(svg).toContain(
      'y="677" fill="#5b6470">Public signals only. Unevaluable checks earn no points.</text>',
    );
    expect(svg).toContain("WebMCP");
    expect(svg).not.toContain("Agent Skills Discovery");
  });

  it("does not issue a duel card for reports with mismatched rubric versions", () => {
    const { a, b } = comparisonFixture();
    b.rubricVersion = 1;
    expect(() => duelCardToken(a, b)).toThrow("Reports use different scoring rubrics.");
  });

  it("expires 30 days after the older scan regardless of domain order", () => {
    const newer = report("alpha.com", "2026-12-29T00:02:00.000Z");
    const older = report("bravo.com", "2026-12-28T23:58:00.000Z");
    const cutoff = Date.parse(older.scannedAt) + 30 * 86400000;
    for (const pair of [
      [newer, older],
      [older, newer],
    ] as const) {
      const token = duelCardToken(...pair);
      expect(readDuelCardToken(token, cutoff)).toMatchObject({
        ta: pair[0].scannedAt,
        tb: pair[1].scannedAt,
      });
      expect(() => readDuelCardToken(token, cutoff + 1)).toThrow("Expired duel card");
    }
  });

  it("rejects a future timestamp on either side even when the other scan is current", () => {
    const now = new Date("2026-12-29T00:02:00.000Z");
    const a = report("alpha.com", now.toISOString());
    const b = report("bravo.com", "2026-12-29T00:04:00.000Z");
    expect(() => readDuelCardToken(duelCardToken(a, b), +now)).toThrow("Expired duel card");
    expect(() => readDuelCardToken(duelCardToken(b, a), +now)).toThrow("Expired duel card");
  });

  it("accepts the longest canonical domains without exceeding token bounds", () => {
    const a = report(`${"a".repeat(63)}.${"a".repeat(63)}.${"a".repeat(63)}.${"a".repeat(61)}`);
    const b = report(`b${a.domain.slice(1)}`);
    expect(a.domain).toHaveLength(253);
    expect(readDuelCardToken(duelCardToken(a, b))).toMatchObject({ a: a.domain, b: b.domain });
  });

  it("rejects empty, tampered, expired and badge tokens", () => {
    const { a, b } = comparisonFixture();
    const token = duelCardToken(a, b);
    const last = token.at(-1);
    expect(() => readDuelCardToken("")).toThrow("Invalid duel card");
    expect(() => readDuelCardToken(token.slice(0, -1) + (last === "a" ? "b" : "a"))).toThrow(
      "Invalid duel card",
    );
    expect(() => readDuelCardToken(badgeToken(a))).toThrow("Invalid duel card");
    expect(() => readDuelCardToken(token, Date.parse(a.scannedAt) + 31 * 86400000)).toThrow(
      "Expired duel card",
    );
  });

  it("renders well-formed XML with escaped text and all rubric signal labels", () => {
    const { a, b } = comparisonFixture();
    a.scannedAt = "2026-12-28T23:58:00.000Z";
    b.scannedAt = "2026-12-29T00:02:00.000Z";
    const payload = readDuelCardToken(duelCardToken(a, b), Date.parse(b.scannedAt));
    const svg = duelCardSvg({ ...payload, a: "alpha<&>\"'.com" });
    expect(() => new SaxesParser({ xmlns: true }).write(svg).close()).not.toThrow();
    expect(svg).toContain("alpha&lt;&amp;&gt;&quot;&apos;.com");
    expect(svg).toContain(b.domain);
    expect(svg).toContain("8/100");
    expect(svg).toContain("5/100");
    expect(svg).toContain("Domain A scored 3 more points");
    expect(svg).toContain("Not evaluable");
    expect(svg).toContain("A: Pass · B: Not detected");
    expect(svg).toContain("A: Not evaluable · B: Not detected");
    expect(svg).toContain("A scanned 2026-12-28 UTC");
    expect(svg).toContain("B scanned 2026-12-29 UTC");
    expect(svg).toContain('viewBox="0 0 840 739"');
    expect(svg).toContain('font-size="32" font-weight="bold">Domain duel · Rubric v2</text>');
    expect(svg).toContain(
      '<title id="duel-title">Domain duel: alpha&lt;&amp;&gt;&quot;&apos;.com 8/100 vs bravo.com 5/100 · Rubric v2</title>',
    );
    expect(svg).toContain(
      'y="712" fill="#5b6470">Public signals only. Unevaluable checks earn no points.</text>',
    );
    expect(svg).toContain('<rect x="32" y="432" width="380" height="223"');
    expect(svg).toContain('<text x="48" y="591">API catalog / OpenAPI</text>');
    expect(svg).toContain('<text x="48" y="626">WebMCP</text>');
    expect(svg).toContain("readyforagents.dev");
    for (const block of a.blocks) {
      expect(svg).toContain(block.label);
      for (const signal of block.checks) {
        expect(svg).toContain(signal.label.replaceAll("&", "&amp;"));
      }
    }
  });
});

function request(body: unknown, headers?: Record<string, string>) {
  return new Request("https://readyforagents.dev/api/duel", {
    method: "POST",
    body: JSON.stringify(body),
    headers: {
      "content-type": "application/json",
      origin: "https://readyforagents.dev",
      ...headers,
    },
  });
}

describe("POST /api/duel", () => {
  it("rejects cross-origin requests without running a scan", async () => {
    const response = await POST(request({}, { origin: "https://other.com" }));
    expect(response.status).toBe(403);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(scanner).not.toHaveBeenCalled();
  });

  it("rejects oversized and non-JSON requests", async () => {
    expect((await POST(request({ a: "a".repeat(1024) }))).status).toBe(413);
    expect((await POST(request({}, { "content-type": "text/plain" }))).status).toBe(415);
    expect(scanner).not.toHaveBeenCalled();
  });

  it("rejects missing, invalid and equivalent domains", async () => {
    expect((await POST(request({}))).status).toBe(400);
    expect((await POST(request({ a: "localhost", b: "public.com" }))).status).toBe(400);
    const response = await POST(request({ a: "https://Example.com/path", b: "example.com." }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Enter two different domains to compare." });
    expect(scanner).not.toHaveBeenCalled();
  });

  it("returns two normalized reports and a signed card that never rescans", async () => {
    scanner.mockImplementation(async (domain) => report(domain));
    const response = await POST(request({ a: "https://EXAMPLE.com/path", b: "Example.org." }));
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const data = await response.json();
    expect(data).toMatchObject({
      a: { report: { domain: "example.com" }, cached: false },
      b: { report: { domain: "example.org" }, cached: false },
      cardPath: expect.stringMatching(/^\/api\/duel-card\.svg\?s=/),
    });
    const card = await GET(new Request(new URL(data.cardPath, "https://readyforagents.dev")));
    expect(card.status).toBe(200);
    expect(card.headers.get("Content-Type")).toBe("image/svg+xml; charset=utf-8");
    expect(card.headers.get("Cache-Control")).toBe(
      "public, s-maxage=3600, stale-while-revalidate=86400",
    );
    expect(card.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(await card.text()).toContain("example.org");
    expect(scanner).toHaveBeenCalledTimes(2);
  });

  it("returns the failing domain and does not sign a partial duel", async () => {
    scanner.mockImplementation(async (domain) => {
      if (domain === "fails.com") throw new Error("Scan did not complete.");
      return report(domain);
    });
    const response = await POST(request({ a: "works.com", b: "fails.com" }));
    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: "fails.com: Scan did not complete." });
  });

  it("forwards the scan service retry interval when a domain is busy", async () => {
    let finish!: (value: Report) => void;
    scanner.mockImplementation((domain) =>
      domain === "running.com"
        ? new Promise((resolve) => {
            finish = resolve;
          })
        : Promise.resolve(report(domain)),
    );
    const first = POST(request({ a: "running.com", b: "other.com" }));
    await vi.waitFor(() => expect(scanner).toHaveBeenCalledWith("running.com"));
    try {
      const response = await POST(request({ a: "running.com", b: "another.com" }));
      expect(response.status).toBe(409);
      expect(response.headers.get("Retry-After")).toBe("10");
      expect(await response.json()).toMatchObject({
        error: expect.stringContaining("running.com:"),
      });
    } finally {
      finish(report("running.com"));
      await first;
    }
  });
});

describe("GET /api/duel-card.svg", () => {
  it.each(["", "?s=garbage"])("rejects missing and invalid tokens (%s)", async (query) => {
    const response = await GET(new Request(`https://readyforagents.dev/api/duel-card.svg${query}`));
    expect(response.status).toBe(400);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.text()).toBe("Invalid or expired duel card.");
    expect(scanner).not.toHaveBeenCalled();
  });
});
