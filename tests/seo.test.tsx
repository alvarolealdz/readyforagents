import { readFileSync } from "node:fs";
import type { Metadata } from "next";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import AgentCardPage, { metadata as agentCard } from "../app/agent-card/page";
import AiCatalogSoft404Post, {
  metadata as aiCatalogPost,
} from "../app/blog/ai-catalog-ard-soft-404s/page";
import BlogPage, { metadata as blog } from "../app/blog/page";
import McpServerCardPost, { metadata as mcpPost } from "../app/blog/publish-mcp-server-card/page";
import DuelPage, { metadata as duel } from "../app/duel/page";
import ExamplePage, { metadata as example } from "../app/example/page";
import LlmsTxtPage, { metadata as llmsTxt } from "../app/llms-txt/page";
import McpServerCardPage, { metadata as mcpServerCard } from "../app/mcp-server-card/page";
import MethodologyPage from "../app/methodology/page";
import Home from "../app/page";
import PricingMdPage, { metadata as pricingMd } from "../app/pricing-md/page";
import RankingsPage, { metadata as rankings } from "../app/rankings/page";
import WebMcpRouteTestsPage, { metadata as webMcpRouteTests } from "../app/webmcp-route-tests/page";
import WebMcpX402Page, { metadata as webMcpX402 } from "../app/webmcp-x402/page";
import { DuelView } from "../components/duel-view";
import { RankingsTable } from "../components/rankings-table";
import { ReportView } from "../components/report-view";
import { compareToBenchmarks, REFERENCE_BENCHMARKS } from "../lib/benchmarks";
import { exampleReport } from "../lib/example";
import { lastReviewed, methodologyChangelog } from "../lib/methodology";
import { SECTOR_RANKINGS } from "../lib/rankings";
import { attr, elements, scriptText, sitemapLocations, textOf } from "../lib/scanner/parse";
import { blockScore } from "../lib/types";

vi.mock("@/components/scan-form", () => ({ ScanForm: () => null }));
vi.mock("@/components/duel-form", () => ({ DuelForm: () => null }));

const origin = "https://readyforagents.dev";
const cases: [string, Metadata, () => ReactElement, string, string?][] = [
  ["/llms-txt", llmsTxt, LlmsTxtPage, "https://llmstxt.org/llms.txt"],
  [
    "/agent-card",
    agentCard,
    AgentCardPage,
    "https://a2a-protocol.org/v1.0.0/specification/#85-sample-agent-card",
  ],
  ["/pricing-md", pricingMd, PricingMdPage, "https://resend.com/pricing.md"],
  [
    "/mcp-server-card",
    mcpServerCard,
    McpServerCardPage,
    "https://www.tldraw.com/api/app/mcp/server-card",
    "/example",
  ],
  [
    "/webmcp-x402",
    webMcpX402,
    WebMcpX402Page,
    "https://github.com/x402-foundation/x402/blob/main/specs/x402-specification-v2.md",
    "/example",
  ],
];

function jsonLd(nodes: ReturnType<typeof elements>) {
  const script = nodes.find(
    (node) => node.tagName === "script" && attr(node, "type") === "application/ld+json",
  );
  return script && JSON.parse(scriptText(script));
}

describe("public search metadata", () => {
  it("indexes rankings and pre-renders links to reports and the scanner", () => {
    const sitemap = readFileSync(new URL("../public/sitemap.xml", import.meta.url), "utf8");
    expect(sitemapLocations(sitemap)).toContain(`${origin}/rankings`);
    expect(rankings.alternates?.canonical).toBe("/rankings");
    const page = elements(renderToStaticMarkup(<RankingsPage />));
    const heading = page.find((node) => node.tagName === "h1");
    expect(heading && textOf(heading)).toBe("Agent readiness sector rankings");
    expect(rankings.description).toContain("This snapshot is not representative of those sectors.");
    const paragraphs = page.filter((node) => node.tagName === "p").map(textOf);
    expect(
      paragraphs.some(
        (text) => text.includes("hand-picked") && text.includes("not representative"),
      ),
    ).toBe(true);
    expect(
      paragraphs.some((text) =>
        text.includes("earn no points; the score still uses a 100-point scale"),
      ),
    ).toBe(true);
    expect(
      paragraphs.some((text) => text.startsWith("Scanned ") && text.includes("(UTC) · Rubric v1.")),
    ).toBe(true);
    expect(page.filter((node) => node.tagName === "th").map(textOf)).toContain("Scan");
    const scanLinks = page.filter(
      (node) => node.tagName === "a" && attr(node, "href").startsWith("/report/"),
    );
    expect(scanLinks.every((link) => textOf(link).startsWith("Run a scan for "))).toBe(true);
    const links = page.filter((node) => node.tagName === "a").map((node) => attr(node, "href"));
    expect(links).toEqual(expect.arrayContaining(["/", "/benchmarks", "/methodology"]));
    expect(links.filter((href) => href?.startsWith("/report/"))).toHaveLength(50);
    expect(links.filter((href) => href.startsWith("/duel/"))).toHaveLength(50);
    const home = elements(renderToStaticMarkup(<Home />));
    expect(
      home.some((node) => node.tagName === "section" && attr(node, "id") === "methodology"),
    ).toBe(true);
  });

  it("does not present an empty ranking as a set of zero scores", () => {
    const page = elements(renderToStaticMarkup(<RankingsTable sites={[]} />));
    const summary = page.find((node) => node.tagName === "output");
    expect(summary && textOf(summary)).toBe("No scored sites in this sector.");
    expect(page.some((node) => node.tagName === "table")).toBe(false);
  });

  it("duels a sector leader with its runner-up and other rows with their own sector leader", () => {
    const baseline = SECTOR_RANKINGS.sites[0];
    const sites = [
      { ...baseline, domain: "runner-up.test", sector: "ai" as const, score: 40 },
      { ...baseline, domain: "sector-leader.test", sector: "ai" as const, score: 60 },
      { ...baseline, domain: "third.test", sector: "ai" as const, score: 20 },
      { ...baseline, domain: "solo.test", sector: "saas" as const, score: 90 },
    ];
    const duels = elements(renderToStaticMarkup(<RankingsTable sites={sites} />)).filter(
      (node) => node.tagName === "a" && attr(node, "href").startsWith("/duel/"),
    );
    expect(duels.map((node) => [attr(node, "href"), textOf(node)])).toEqual([
      ["/duel/sector-leader.test/vs/runner-up.test", "Duel sector-leader.test vs runner-up.test"],
      ["/duel/runner-up.test/vs/sector-leader.test", "Duel runner-up.test vs sector-leader.test"],
      ["/duel/third.test/vs/sector-leader.test", "Duel third.test vs sector-leader.test"],
    ]);
  });

  it("indexes the WebMCP route tests guide and links it from the structural check", () => {
    const path = "/webmcp-route-tests";
    const sitemap = readFileSync(new URL("../public/sitemap.xml", import.meta.url), "utf8");
    expect(sitemapLocations(sitemap)).toContain(origin + path);
    expect(webMcpRouteTests.alternates?.canonical).toBe(path);
    const guide = elements(renderToStaticMarkup(<WebMcpRouteTestsPage />));
    const heading = guide.find((node) => node.tagName === "h1");
    expect(heading && textOf(heading)).toBe(webMcpRouteTests.title);
    expect(
      elements(renderToStaticMarkup(<WebMcpX402Page />)).some(
        (node) => node.tagName === "a" && attr(node, "href") === path,
      ),
    ).toBe(true);
  });

  it("lists the example and landing pages without marking the example noindex", () => {
    const sitemap = readFileSync(new URL("../public/sitemap.xml", import.meta.url), "utf8");
    expect(sitemapLocations(sitemap)).toEqual(
      expect.arrayContaining(["/example", ...cases.map(([path]) => path)].map((p) => origin + p)),
    );
    expect(example.alternates?.canonical).toBe("/example");
    expect(example.robots).not.toMatchObject({ index: false });
  });

  it("lists and links the blog post, with matching article metadata and sources", () => {
    const blogPath = "/blog";
    const postPath = "/blog/publish-mcp-server-card";
    const sitemap = readFileSync(new URL("../public/sitemap.xml", import.meta.url), "utf8");
    expect(sitemapLocations(sitemap)).toEqual(
      expect.arrayContaining([origin + blogPath, origin + postPath]),
    );
    expect(blog.alternates?.canonical).toBe(blogPath);
    expect(blog.openGraph).toMatchObject({ type: "website", url: blogPath });
    const index = elements(renderToStaticMarkup(<BlogPage />));
    const entry = index.find((node) => node.tagName === "a" && attr(node, "href") === postPath);
    expect(entry && textOf(entry)).toBe(mcpPost.title);
    const entryHeading = index.findIndex(
      (node) => node.tagName === "h2" && textOf(node) === mcpPost.title,
    );
    const entryDate = index.findIndex((node, i) => i > entryHeading && node.tagName === "time");
    expect(entryDate).toBeGreaterThan(entryHeading);

    const article = elements(renderToStaticMarkup(<McpServerCardPost />));
    const heading = article.find((node) => node.tagName === "h1");
    const date = article.find((node) => node.tagName === "time");
    const published = date && attr(date, "datetime");
    expect(heading && textOf(heading)).toBe(mcpPost.title);
    expect(published).toBe("2026-12-20");
    expect(attr(index[entryDate], "datetime")).toBe(published);
    expect(article.findIndex((node) => node.tagName === "time")).toBe(
      article.findIndex((node) => node.tagName === "h1") + 1,
    );
    expect(mcpPost.alternates?.canonical).toBe(postPath);
    expect(mcpPost.openGraph).toMatchObject({
      type: "article",
      url: postPath,
      publishedTime: published,
    });
    expect(jsonLd(article)).toMatchObject({
      "@context": "https://schema.org",
      "@type": "Article",
      headline: mcpPost.title,
      datePublished: published,
      url: origin + postPath,
    });
    const links = article.filter((node) => node.tagName === "a").map((node) => attr(node, "href"));
    expect(links).toEqual(
      expect.arrayContaining([
        blogPath,
        "https://blog.modelcontextprotocol.io/posts/swift-sdk-tier-1/",
        "https://www.tldraw.com/.well-known/ai-catalog.json",
        "https://www.tldraw.com/api/app/mcp/server-card",
        "/#scan",
        "/mcp-server-card",
      ]),
    );
  });

  it("lists the new post first and publishes matching article metadata and dated sources", () => {
    const path = "/blog/ai-catalog-ard-soft-404s";
    const published = "2026-12-25";
    const sitemap = readFileSync(new URL("../public/sitemap.xml", import.meta.url), "utf8");
    expect(sitemapLocations(sitemap)).toContain(origin + path);
    expect(aiCatalogPost.alternates?.canonical).toBe(path);
    expect(aiCatalogPost.openGraph).toMatchObject({
      type: "article",
      title: aiCatalogPost.title,
      description: aiCatalogPost.description,
      url: path,
      publishedTime: published,
    });
    const index = elements(renderToStaticMarkup(<BlogPage />));
    const headingsAndDates = index
      .filter((node) => node.tagName === "h2" || node.tagName === "time")
      .map((node) => (node.tagName === "time" ? attr(node, "datetime") : textOf(node)));
    expect(headingsAndDates).toEqual([aiCatalogPost.title, published, mcpPost.title, "2026-12-20"]);
    expect(index.some((node) => node.tagName === "a" && attr(node, "href") === path)).toBe(true);

    const article = elements(renderToStaticMarkup(<AiCatalogSoft404Post />));
    const headingIndex = article.findIndex((node) => node.tagName === "h1");
    expect(textOf(article[headingIndex])).toBe(aiCatalogPost.title);
    const date = article[headingIndex + 1];
    expect(date.tagName).toBe("time");
    expect(attr(date, "datetime")).toBe(published);
    expect(textOf(date)).toBe("December 25, 2026");
    expect(jsonLd(article)).toMatchObject({
      "@context": "https://schema.org",
      "@type": "Article",
      headline: aiCatalogPost.title,
      description: aiCatalogPost.description,
      datePublished: published,
      url: origin + path,
      mainEntityOfPage: origin + path,
    });
    expect(
      article.filter((node) => node.tagName === "a").map((node) => attr(node, "href")),
    ).toEqual([
      "/blog",
      "https://huggingface.co/datasets/AgenticResourceDiscovery/agent-web-census",
      "https://developers.googleblog.com/en/connecting-the-agentic-web-with-ard-and-ai-catalog/",
      "https://ai-catalog.io/",
      "https://desvela.ai/census/2026-12/",
      "/#scan",
      "/mcp-server-card",
      "/agent-card",
      "/methodology",
    ]);
    const example = article.find((node) => node.tagName === "pre");
    expect(example && attr(example, "tabindex")).toBe("0");
    expect(example && attr(example, "role")).toBe("region");
    expect(example && attr(example, "aria-label")).toBe("Compare a catalog with a missing file");
  });

  it("publishes a linked-only catalog example and the scanner's literal schema URI", () => {
    const article = elements(renderToStaticMarkup(<McpServerCardPost />));
    const example = article.find((node) => node.tagName === "pre");
    expect(example && attr(example, "tabindex")).toBe("0");
    expect(example && attr(example, "role")).toBe("region");
    expect(example && attr(example, "aria-label")).toBe("Example ai-catalog.json");
    expect(example && JSON.parse(textOf(example))).toEqual({
      specVersion: "1.0",
      entries: [
        {
          identifier: "urn:air:example.com:mcp:weather",
          type: "application/mcp-server-card+json",
          url: "https://example.com/mcp/server-card",
        },
      ],
    });
    expect(article.filter((node) => node.tagName === "code").map(textOf)).toContain(
      "https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json",
    );
  });

  it("describes the home scanner and links to each standard", () => {
    const nodes = elements(renderToStaticMarkup(<Home />));
    expect(jsonLd(nodes)).toMatchObject({
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      inLanguage: "en",
      url: origin,
    });
    const allLinks = nodes.filter((node) => node.tagName === "a").map((node) => attr(node, "href"));
    expect(allLinks).toEqual(expect.arrayContaining(cases.map(([path]) => path)));
    expect(nodes.some((node) => attr(node, "id") === "scan")).toBe(true);
  });

  it("shows illustrative report scores and one disclosure with fixture evidence and its sources", () => {
    const nodes = elements(renderToStaticMarkup(<Home />));
    const preview = nodes.find((node) => attr(node, "class") === "example-preview");
    expect(preview && textOf(preview)).toContain("Illustrative data, not a live scan.");
    expect(preview && textOf(preview)).toContain(`${exampleReport.score} /100`);
    for (const block of exampleReport.blocks) {
      expect(preview && textOf(preview)).toContain(`${block.label} ${blockScore(block)}/25`);
    }
    const disclosures = nodes.filter((node) => node.tagName === "details");
    expect(disclosures).toHaveLength(1);
    const robots = exampleReport.blocks
      .flatMap((block) => block.checks)
      .find((check) => check.id === "robots");
    expect(robots).toBeDefined();
    expect(textOf(disclosures[0])).toContain(robots?.evidence);
    expect(nodes.some((node) => attr(node, "href") === robots?.source)).toBe(true);
    expect(textOf(disclosures[0])).toContain("Content Signals ↗");
    const contentSignals = nodes.find(
      (node) => attr(node, "href") === "https://contentsignals.org/",
    );
    expect(contentSignals && textOf(contentSignals)).toBe("Content Signals ↗");
  });

  it("shows checks with available points before the benchmark and links to their evidence", () => {
    const nodes = elements(renderToStaticMarkup(<ExamplePage />));
    const priorities = nodes.findIndex((node) => attr(node, "class") === "priority-list");
    const benchmark = nodes.findIndex((node) => attr(node, "class") === "benchmark-panel");
    expect(priorities).toBeGreaterThan(-1);
    expect(benchmark).toBeGreaterThan(priorities);
    const links = nodes.slice(priorities, benchmark).filter((node) => node.tagName === "a");
    expect(links).toHaveLength(3);
    for (const link of links) {
      const id = attr(link, "href").slice(1);
      expect(nodes.some((node) => node.tagName === "details" && attr(node, "id") === id)).toBe(
        true,
      );
    }
  });

  it("keeps the methodology anchors and groups rubric headings under a rubric section", () => {
    const nodes = elements(renderToStaticMarkup(<MethodologyPage />));
    const headings = nodes.filter((node) => /^h[1-4]$/.test(node.tagName));
    expect(headings[0]?.tagName).toBe("h1");
    expect(textOf(headings[0])).toBe("How we score websites");
    const rubric = headings.findIndex(
      (node) => node.tagName === "h2" && textOf(node) === "Scoring rubric",
    );
    const benchmarks = headings.findIndex(
      (node) => node.tagName === "h2" && attr(node, "id") === "benchmarks",
    );
    expect(rubric).toBeGreaterThan(0);
    expect(benchmarks).toBeGreaterThan(rubric);
    expect(
      headings.some((node) => node.tagName === "h2" && attr(node, "id") === "generators"),
    ).toBe(true);
    expect(headings.slice(rubric + 1, benchmarks).map((node) => node.tagName)).toEqual(
      exampleReport.blocks.flatMap((block) => ["h3", ...block.checks.map(() => "h4")]),
    );
  });

  it("distinguishes current and reference rubrics and dates the early MCP reader evidence", () => {
    const report = elements(renderToStaticMarkup(<ExamplePage />));
    const methodology = elements(renderToStaticMarkup(<MethodologyPage />));
    const lead = methodology.find((node) => attr(node, "class") === "lead");
    expect(lead && textOf(lead)).toContain(
      "Rubric v2 scores public website signals using 17 checks",
    );
    expect(methodology.some((node) => attr(node, "href") === "/benchmarks/2026-12#method")).toBe(
      true,
    );
    const reportDate = report.find((node) => attr(node, "class") === "report-date");
    expect(reportDate && textOf(reportDate)).toContain("Rubric v2");
    const footnote = report.find((node) => attr(node, "class") === "benchmark-footnote");
    expect(footnote && textOf(footnote)).toContain("(Rubric v1).");
    expect(footnote && textOf(footnote)).toContain(
      "The reference scores use a different rubric and were not recalculated.",
    );
    const reference = methodology.find(
      (node) => node.tagName === "p" && textOf(node).startsWith("We scanned a fixed list"),
    );
    expect(reference && textOf(reference)).toContain("with Rubric v1");
    for (const nodes of [report, methodology]) {
      const mcp = nodes.find((node) => {
        if (nodes === report) return node.tagName === "details" && attr(node, "id") === "check-mcp";
        return attr(node, "class") === "method-check" && textOf(node).startsWith("MCP discovery");
      });
      expect(mcp && textOf(mcp)).toContain("Early readers");
      expect(mcp && textOf(mcp)).toContain("Evidence as of Dec 2026");
    }
  });

  it("only ranks the report against the reference scores when rubric versions match", () => {
    const comparison = compareToBenchmarks(exampleReport.score, exampleReport.domain);
    expect(comparison.summary).toMatch(/^Above \d+ of \d+ reference scores/);

    const summary = (rubricVersion: number) => {
      const nodes = elements(
        renderToStaticMarkup(<ReportView report={{ ...exampleReport, rubricVersion }} demo />),
      );
      const paragraph = nodes.find((node) => attr(node, "class") === "benchmark-summary");
      return paragraph && textOf(paragraph);
    };
    expect(summary(REFERENCE_BENCHMARKS.rubricVersion)).toBe(comparison.summary);
    expect(summary(REFERENCE_BENCHMARKS.rubricVersion + 1)).toBe(
      "The reference set uses a different rubric, so these scores aren’t directly comparable.",
    );
  });

  it.each([
    [2, 2],
    [1, 1],
    [undefined, 1],
  ])("explains the duel comparison for rubric version %s", (rubricVersion, version) => {
    const left = structuredClone(exampleReport);
    left.rubricVersion = rubricVersion;
    if (rubricVersion !== 2) {
      for (const block of left.blocks) {
        block.checks = block.checks.filter((check) => check.id !== "agentSkills");
      }
    }
    const right = { ...left, domain: "example.org", origin: "https://example.org" };
    const nodes = elements(
      renderToStaticMarkup(
        <DuelView
          result={{
            a: { report: left, cached: false },
            b: { report: right, cached: false },
            cardPath: "/api/duel-card.svg",
          }}
        />,
      ),
    );
    const heading = nodes.find((node) => attr(node, "id") === "duel-comparison");
    expect(heading && textOf(heading)).toBe("Signal-by-signal comparison");
    const intro = nodes.find(
      (node) => node.tagName === "p" && textOf(node).startsWith("Both domains were scored"),
    );
    expect(intro && textOf(intro)).toBe(
      `Both domains were scored with rubric v${version} using public HTTPS checks. If either scan could not evaluate a signal, no winner is shown for that signal. Unevaluable checks earn no points in the overall score.`,
    );
  });

  it("renders the latest methodology review date and its changelog entry", () => {
    const nodes = elements(renderToStaticMarkup(<MethodologyPage />));
    const review = nodes.find(
      (node) => node.tagName === "p" && textOf(node).startsWith("Last reviewed "),
    );
    expect(review).toBeDefined();
    const dates = nodes.filter((node) => node.tagName === "time");
    expect(attr(dates[0], "datetime")).toBe(lastReviewed);
    expect(textOf(dates[0])).toMatch(/^[A-Z][a-z]{2} \d{1,2}, \d{4}$/);
    const changelog = nodes.findIndex(
      (node) => node.tagName === "h2" && textOf(node) === "Changelog",
    );
    expect(changelog).toBeGreaterThan(0);
    const latest = nodes.slice(changelog + 1).find((node) => node.tagName === "li");
    expect(latest && textOf(latest)).toContain(methodologyChangelog[0].summary);
    const changelogDate = nodes.slice(changelog + 1).find((node) => node.tagName === "time");
    expect(changelogDate && attr(changelogDate, "datetime")).toBe(lastReviewed);
  });

  it("uses unique stable ids for methodology changelog entries", () => {
    const ids = methodologyChangelog.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual([
      "2026-12-28-weekly-review",
      "2026-12-28-webmcp-toolmanager",
      "2026-12-28-markdown-and-agent-skills",
      "2026-12-25-robots-html-detection",
      "2026-12-21-weekly-review",
      "2026-12-21-standards-update",
      "2026-12-20-rubric-review",
    ]);
  });

  it("names rubric sources and distinguishes related reading from specifications", () => {
    const nodes = elements(renderToStaticMarkup(<MethodologyPage />));
    const sources = nodes
      .filter((node) => node.tagName === "a" && attr(node, "target") === "_blank")
      .map(textOf);
    expect(sources).toEqual(
      expect.arrayContaining([
        "llms.txt proposal ↗",
        "RFC 8288 (Web Linking) ↗",
        "Schema.org SoftwareApplication ↗",
        "RFC 6797 (HSTS) ↗",
        "RFC 9110 §12 (Content Negotiation) ↗",
        "Agent Skills Discovery draft ↗",
      ]),
    );
    expect(
      sources.filter((source) => source === "Related reading: llms.txt proposal ↗"),
    ).toHaveLength(1);
    expect(sources).not.toContain("Specification / proposal ↗");
  });

  it.each(
    cases,
  )("%s describes its visible page and links to the existing tools", (path, metadata, Page, source, examplePath = "/example#files") => {
    const nodes = elements(renderToStaticMarkup(<Page />));
    const heading = nodes.find((node) => node.tagName === "h1");
    expect(heading && textOf(heading)).toBe(metadata.title);
    expect(metadata.alternates?.canonical).toBe(path);
    expect(jsonLd(nodes)).toMatchObject({
      "@context": "https://schema.org",
      "@type": "WebPage",
      url: origin + path,
      name: metadata.title,
      description: metadata.description,
    });
    const links = nodes.filter((node) => node.tagName === "a").map((node) => attr(node, "href"));
    expect(links).toEqual(expect.arrayContaining(["/#scan", examplePath, "/methodology", source]));
  });
});

describe("structured data", () => {
  it.each([
    ["/", Home] as const,
    ...cases.map(([path, , Page]) => [path, Page] as const),
  ])("%s marks up only visible questions and declares an app only on the homepage", (path, Page) => {
    const nodes = elements(renderToStaticMarkup(<Page />));
    const data = nodes
      .filter((node) => attr(node, "type") === "application/ld+json")
      .map((node) => JSON.parse(scriptText(node)));
    const application = data.find((item) => item["@type"] === "SoftwareApplication");
    if (path === "/") {
      expect(application).toMatchObject({ url: origin, offers: { price: "0" } });
    } else {
      expect(application).toBeUndefined();
    }
    const questions = data.find((item) => item["@type"] === "FAQPage").mainEntity;
    expect(questions.map((q: { name: string }) => q.name)).toEqual(
      nodes
        .filter((node) => node.tagName === "h3")
        .map(textOf)
        .slice(-questions.length),
    );
    const paragraphs = nodes.filter((node) => node.tagName === "p").map(textOf);
    for (const { acceptedAnswer } of questions) {
      expect(paragraphs).toContain(acceptedAnswer.text);
    }
  });

  it("describes the duel by its four blocks without a signal count", () => {
    const nodes = elements(renderToStaticMarkup(<DuelPage />));
    const copy = [duel.description, ...nodes.filter((node) => node.tagName === "p").map(textOf)];
    expect(duel.description).toContain("four blocks of public agent signals");
    expect(copy.join(" ")).toContain("check the same four blocks");
    expect(copy.join(" ")).not.toMatch(/\d+ (public agent )?signals/);
  });

  it.each([
    ["/mcp-server-card", McpServerCardPage],
    ["/blog/publish-mcp-server-card", McpServerCardPost],
  ])("%s links to MCP District's weekly checks and methodology", (_, Page) => {
    const links = elements(renderToStaticMarkup(<Page />)).map((node) => attr(node, "href"));
    expect(links).toEqual(
      expect.arrayContaining([
        "https://mcpdistrict.com/weekly-checks",
        "https://mcpdistrict.com/methodology#results",
      ]),
    );
  });
});
