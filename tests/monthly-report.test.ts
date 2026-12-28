import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import MonthlyEditionPage, {
  generateMetadata,
  generateStaticParams,
} from "../app/benchmarks/[edition]/page";
import BenchmarksPage from "../app/benchmarks/page";
import panel from "../data/monthly-report-panel.json";
import { checkedBadgeSvg } from "../lib/badge";
import { REASONS, signalIds } from "../lib/benchmark-edition";
import { normalizeDomain } from "../lib/domain";
import {
  type MonthlyReportSnapshot,
  monthlyCitation,
  readMonthlyEditions,
  summarizeMonthlySignals,
} from "../lib/monthly-report";
import { elements, textOf } from "../lib/scanner/parse";
import { getScoreBand } from "../lib/types";

const december = "2026-12";
const origin = "https://readyforagents.dev";
const editionPath = `/benchmarks/${december}`;
const editionProps = (edition: string) => ({ params: Promise.resolve({ edition }) });

describe("monthly snapshot", () => {
  it("freezes valid outcomes and denominator counts for the entire curated panel", async () => {
    const file = await readFile(`public${editionPath}/report.json`, "utf8");
    const snapshot: MonthlyReportSnapshot = JSON.parse(file);
    const { domains, startedAt, finishedAt } = snapshot;
    expect(snapshot).toMatchObject({
      schemaVersion: 1,
      edition: december,
      rubricVersion: 2,
      config: {
        maxRequestsPerDomain: 24,
        maxConcurrentRequests: 6,
        requestTimeoutMs: 4000,
        networkBudgetMs: 8000,
        maxResponseBytes: 1_000_000,
        betweenDomainDelayMs: 1000,
      },
    });
    expect(new Date(startedAt).toISOString()).toBe(startedAt);
    expect(startedAt.slice(0, 7)).toBe(december);
    expect(new Date(finishedAt).toISOString()).toBe(finishedAt);
    expect(Date.parse(finishedAt) - Date.parse(startedAt)).toBeGreaterThanOrEqual(
      (domains.length - 1) * snapshot.config.betweenDomainDelayMs,
    );
    expect(domains.length).toBeGreaterThanOrEqual(50);
    expect(domains.length).toBeLessThanOrEqual(100);
    expect(domains.map(({ domain, category }) => ({ domain, category }))).toEqual(panel);
    expect(new Set(domains.map(({ domain }) => domain)).size).toBe(domains.length);
    expect(new Set(domains.map(({ category }) => category))).toEqual(new Set(["ai", "devtools"]));
    expect(domains.some(({ reason }) => reason === null)).toBe(true);
    expect(signalIds).toHaveLength(16);

    for (const entry of domains) {
      expect(normalizeDomain(entry.domain)).toBe(entry.domain);
      expect(Number.isInteger(entry.wireRequests)).toBe(true);
      expect(entry.wireRequests).toBeGreaterThanOrEqual(0);
      expect(entry.wireRequests).toBeLessThanOrEqual(24);
      expect(Object.keys(entry.signals)).toEqual(signalIds);
      if (entry.reason === null) {
        if (entry.score === null) throw new Error(`Missing score for ${entry.domain}`);
        expect(Number.isInteger(entry.score)).toBe(true);
        expect(entry.score).toBeGreaterThanOrEqual(0);
        expect(entry.score).toBeLessThanOrEqual(100);
        expect(entry.band).toBe(getScoreBand(entry.score).id);
        expect(entry.effectiveOrigin).toMatch(/^https:\/\//);
      } else {
        expect(Object.keys(REASONS)).toContain(entry.reason);
        expect(entry.score).toBeNull();
        expect(entry.band).toBeNull();
        expect(
          Object.values(entry.signals).every(
            ({ status, reason }) => status === "not-evaluable" && reason === entry.reason,
          ),
        ).toBe(true);
      }
      for (const { status, reason, presence, structuralValidity } of Object.values(entry.signals)) {
        expect(["pass", "partial", "fail", "not-evaluable"]).toContain(status);
        expect(Object.keys(REASONS)).toContain(reason);
        expect(structuralValidity).toBe(status === "not-evaluable" ? null : status === "pass");
        expect(presence).toBe(
          reason === "legacy-card" ? true : status === "not-evaluable" ? null : status !== "fail",
        );
      }
    }
    expect(snapshot.signals).toEqual(summarizeMonthlySignals(domains));
  });

  it("keeps partials in the denominator, excludes unavailable results and leaves empty rates null", async () => {
    const [{ snapshot }] = (await readMonthlyEditions()).filter(
      ({ snapshot }) => snapshot.edition === december,
    );
    const base = snapshot.domains[0];
    const domains = (["pass", "partial", "fail", "not-evaluable"] as const).map((status) => ({
      ...base,
      signals: { ...base.signals, llms: { ...base.signals.llms, status } },
    }));
    expect(summarizeMonthlySignals(domains)).toContainEqual({
      signal: "llms",
      valid: 1,
      evaluable: 3,
      planned: 4,
      adoption: 1 / 3,
    });
    expect(summarizeMonthlySignals([])).toHaveLength(16);
    expect(summarizeMonthlySignals([])).toContainEqual({
      signal: "llms",
      valid: 0,
      evaluable: 0,
      planned: 0,
      adoption: null,
    });
    expect(summarizeMonthlySignals(domains.slice(-1))).toContainEqual({
      signal: "llms",
      valid: 0,
      evaluable: 0,
      planned: 1,
      adoption: null,
    });
    expect(monthlyCitation({ ...snapshot, startedAt: "2026-12-28T23:00:00.000Z" })).toBe(
      `Ready for Agents. Agent Readiness Report: December 2026. Scan started December 28, 2026 UTC. Rubric v${snapshot.rubricVersion}. ${origin}${editionPath}`,
    );
  });

  it("loads newest first, skips unpublished pilot files, and rejects invalid editions", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "monthly-report-test-"));
    try {
      expect(await readMonthlyEditions(path.join(root, "missing"))).toEqual([]);
      const [{ snapshot }] = (await readMonthlyEditions()).filter(
        ({ snapshot }) => snapshot.edition === december,
      );
      for (const edition of ["2026-12", "2027-01", "2026-11", "2026-13"]) {
        const dir = path.join(root, edition);
        await mkdir(dir);
        await writeFile(
          path.join(dir, edition === "2026-11" ? "manifest.json" : "report.json"),
          JSON.stringify({ ...snapshot, edition }),
        );
      }
      expect((await readMonthlyEditions(root)).map(({ snapshot }) => snapshot.edition)).toEqual([
        "2027-01",
        "2026-12",
      ]);
      expect((await readMonthlyEditions(root))[0].bytes).toBe(
        Buffer.byteLength(await readFile(path.join(root, "2027-01", "report.json"), "utf8")),
      );
      await writeFile(path.join(root, "2027-01", "report.json"), JSON.stringify(snapshot));
      await expect(readMonthlyEditions(root)).rejects.toThrow(
        "Invalid monthly report edition: 2027-01",
      );
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});

describe("monthly report pages and badge", () => {
  it("serves the same accessible badge SVG as a static asset", async () => {
    const asset = await readFile("public/badges/checked-by-readyforagents.svg", "utf8");
    expect(asset.trimEnd()).toBe(checkedBadgeSvg());
    expect(asset).toContain("<title>Checked by Ready for Agents</title>");
    expect(asset).toContain('aria-label="Checked by Ready for Agents"');
    expect(asset).toContain('height="28"');
  });

  it("pre-renders the edition with a dataset, citation, download and links", async () => {
    expect(await generateStaticParams()).toContainEqual({ edition: december });
    expect(await generateMetadata(editionProps(december))).toMatchObject({
      title: "Agent Readiness Report: December 2026",
      alternates: { canonical: editionPath },
    });
    const page = renderToStaticMarkup(await MonthlyEditionPage(editionProps(december)));
    expect(page).toContain("<h1>Agent Readiness Report: December 2026</h1>");
    expect(page).toContain(`href="${editionPath}/report.json" download`);
    expect(page).toContain("https://readyforagents.dev/badges/checked-by-readyforagents.svg");
    expect(page).toContain("Copy citation");
    expect(page).toContain("Copy Markdown");
    expect(page).toContain("Copy HTML");
    expect(page).toContain('aria-label="Domain results"');
    expect(page).toContain('href="/report/github.com"');
    expect(page).toContain(
      "A domain is not measured if its homepage request does not return HTTP 200 or the scanner detects a bot challenge.",
    );
    const data = page.match(/<script type="application\/ld\+json">(.*?)<\/script>/)?.[1];
    expect(JSON.parse(data ?? "")).toMatchObject({
      "@type": "Dataset",
      description:
        "Frozen observations of 16 public agent-readiness signals from a curated panel of 60 developer and AI domains: 48 measured, 12 not measured. The panel does not represent the web or either sector.",
      url: `${origin}${editionPath}`,
      distribution: { "@type": "DataDownload", contentUrl: `${origin}${editionPath}/report.json` },
    });
  });

  it("discloses that the badge is self-reported and points both embeds to the disclosure", async () => {
    const page = renderToStaticMarkup(await BenchmarksPage());
    expect(page).toContain('id="badge"');
    expect(page).toContain(
      "If you ran a scan, you can display this badge to say you used Ready for Agents. The badge is self-reported: it does not verify that a scan took place, display a score, or certify your site.",
    );
    const snippets = elements(page)
      .filter(({ tagName }) => tagName === "code")
      .map(textOf);
    const target = `${origin}/benchmarks#badge`;
    const src = `${origin}/badges/checked-by-readyforagents.svg`;
    expect(snippets).toEqual([
      `[![Checked by Ready for Agents](${src})](${target})`,
      `<a href="${target}"><img src="${src}" alt="Checked by Ready for Agents" width="176" height="28"></a>`,
    ]);
  });

  it("renders the latest edition in the index with permanent archive links and rejects unpublished routes", async () => {
    const latest = (await generateStaticParams())[0].edition;
    const page = renderToStaticMarkup(await BenchmarksPage());
    expect(page).toContain("<h1>Agent Readiness Report:");
    expect(page).toContain(`href="/benchmarks/${latest}/report.json" download`);
    expect(page).toContain(`href="${editionPath}">December 2026</a>`);
    await expect(MonthlyEditionPage(editionProps("1900-01"))).rejects.toMatchObject({
      digest: "NEXT_HTTP_ERROR_FALLBACK;404",
    });
  });
});
