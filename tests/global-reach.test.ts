import { readFileSync } from "node:fs";
import type { Metadata } from "next";
import { describe, expect, it } from "vitest";
import { metadata as agentCard } from "../app/agent-card/page";
import { metadata as benchmarks } from "../app/benchmarks/page";
import { metadata as aiCatalogPost } from "../app/blog/ai-catalog-ard-soft-404s/page";
import { metadata as blog } from "../app/blog/page";
import { blogPosts } from "../app/blog/posts";
import { metadata as mcpPost } from "../app/blog/publish-mcp-server-card/page";
import { metadata as duel } from "../app/duel/page";
import { metadata as example } from "../app/example/page";
import {
  generateMetadata as guideMetadata,
  generateStaticParams as guideParams,
} from "../app/guides/[platform]/page";
import { metadata as guides } from "../app/guides/page";
import { metadata as llmsTxt } from "../app/llms-txt/page";
import { metadata as mcpServerCard } from "../app/mcp-server-card/page";
import { metadata as methodology } from "../app/methodology/page";
import { metadata as home } from "../app/page";
import { metadata as pricingMd } from "../app/pricing-md/page";
import { metadata as privacy } from "../app/privacy/page";
import { metadata as rankings } from "../app/rankings/page";
import ReportPage, { generateMetadata } from "../app/report/[domain]/page";
import { metadata as webmcpRouteTests } from "../app/webmcp-route-tests/page";
import { metadata as webmcpX402 } from "../app/webmcp-x402/page";
import { normalizeDomain } from "../lib/domain";
import { sitemapLocations } from "../lib/scanner/parse";
import { publicAlternates } from "../lib/seo";
import config from "../next.config";

const publicPages: [string, Metadata][] = [
  ["/", home],
  ["/example", example],
  ["/duel", duel],
  ["/llms-txt", llmsTxt],
  ["/agent-card", agentCard],
  ["/pricing-md", pricingMd],
  ["/mcp-server-card", mcpServerCard],
  ["/webmcp-x402", webmcpX402],
  ["/webmcp-route-tests", webmcpRouteTests],
  ["/methodology", methodology],
  ["/guides", guides],
  ...(await Promise.all(
    guideParams().map(
      async (params): Promise<[string, Metadata]> => [
        `/guides/${params.platform}`,
        await guideMetadata({ params: Promise.resolve(params) }),
      ],
    ),
  )),
  ["/benchmarks", benchmarks],
  ["/rankings", rankings],
  ["/blog", blog],
  ["/blog/ai-catalog-ard-soft-404s", aiCatalogPost],
  ["/blog/publish-mcp-server-card", mcpPost],
  ["/privacy", privacy],
];

describe("global discovery", () => {
  it.each(publicPages)("%s declares its canonical English and default URL", (path, metadata) => {
    const expected = { canonical: path, languages: { en: path, "x-default": path } };
    expect(publicAlternates(path)).toEqual(expected);
    expect(metadata.alternates).toEqual(expected);
  });

  it("lists the English and default alternate for every sitemap URL", () => {
    const sitemap = readFileSync(new URL("../public/sitemap.xml", import.meta.url), "utf8");
    expect(sitemap).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
    const entries = [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)];
    const locations = sitemapLocations(sitemap);
    expect(locations).toEqual(publicPages.map(([path]) => `https://readyforagents.dev${path}`));
    expect(entries).toHaveLength(locations?.length ?? 0);
    for (const [, entry] of entries) {
      const location = /<loc>([^<]+)<\/loc>/.exec(entry)?.[1];
      expect(location).toBeTruthy();
      expect(entry).toContain(`<xhtml:link rel="alternate" hreflang="en" href="${location}"/>`);
      expect(entry).toContain(
        `<xhtml:link rel="alternate" hreflang="x-default" href="${location}"/>`,
      );
    }
  });

  it("dates every sitemap URL and lists it in llms.txt", () => {
    const read = (file: string) =>
      readFileSync(new URL(`../public/${file}`, import.meta.url), "utf8");
    const sitemap = read("sitemap.xml");
    const llms = [...read("llms.txt").matchAll(/^- \[[^\]]+\]\(([^)]+)\)/gm)].map(([, url]) => url);
    const locations = sitemapLocations(sitemap) ?? [];
    expect(llms).toEqual(expect.arrayContaining(locations));
    const dates = [...sitemap.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map(([, date]) => date);
    expect(dates).toHaveLength(locations.length);
    for (const date of dates) {
      expect(new Date(date).toISOString().slice(0, 10)).toBe(date);
    }
    for (const post of blogPosts) {
      const entry = sitemap.split(`<loc>https://readyforagents.dev${post.path}</loc>`)[1];
      const lastmod = /<lastmod>([^<]+)<\/lastmod>/.exec(entry)?.[1] ?? "";
      expect(lastmod >= post.date).toBe(true);
    }
  });

  it("declares the language globally and caches only the named groups", async () => {
    const headers = await config.headers?.();
    expect(headers?.find(({ source }) => source === "/:path*")?.headers).toContainEqual({
      key: "Content-Language",
      value: "en",
    });
    expect(
      headers?.flatMap(({ source, headers }) =>
        headers.filter(({ key }) => key === "Cache-Control").map(({ value }) => [source, value]),
      ),
    ).toEqual([
      ["/", "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400"],
      ["/brand/:path*", "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400"],
      ["/benchmarks/:path*", "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400"],
      [
        "/:file(llms\\.txt|index\\.md|pricing\\.md|robots\\.txt|sitemap\\.xml)",
        "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
      ],
      ...[
        "/.well-known/ai-catalog.json",
        "/.well-known/mcp/server-card.json",
        "/.well-known/agent-skills/index.json",
        "/.well-known/agent-skills/scan-site/SKILL.md",
        "/.well-known/api-catalog",
        "/openapi.json",
      ].map((source) => [
        source,
        "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
      ]),
    ]);
  });
});

const reportProps = (domain: string) => ({ params: Promise.resolve({ domain }) });

describe("canonical public report URLs", () => {
  it.each([
    ["münchen.de", "xn--mnchen-3ya.de"],
    ["españa.es", "xn--espaa-rta.es"],
    ["日本語.jp", "xn--wgv71a119e.jp"],
  ])("normalizes %s to %s", (input, domain) => {
    expect(normalizeDomain(input)).toBe(domain);
  });

  it.each([
    ["münchen.de", "xn--mnchen-3ya.de"],
    ["m%C3%BCnchen.de", "xn--mnchen-3ya.de"],
    ["Example.COM", "example.com"],
  ])("redirects %s to %s and keeps the canonical report noindex", async (raw, domain) => {
    await expect(ReportPage(reportProps(raw))).rejects.toMatchObject({
      digest: `NEXT_REDIRECT;replace;/report/${domain};307;`,
    });
    await expect(generateMetadata(reportProps(raw))).resolves.toEqual({
      title: `${domain}: Public signal report`,
      robots: { index: false },
      alternates: { canonical: `/report/${domain}` },
    });
  });

  it("renders an already-canonical report without redirecting", async () => {
    await expect(ReportPage(reportProps("xn--mnchen-3ya.de"))).resolves.toMatchObject({
      props: { domain: "xn--mnchen-3ya.de" },
    });
  });

  it.each(["", "m%C3.de", "127.0.0.1"])("rejects an invalid report domain (%s)", async (raw) => {
    await expect(ReportPage(reportProps(raw))).rejects.toMatchObject({
      digest: "NEXT_HTTP_ERROR_FALLBACK;404",
    });
    await expect(generateMetadata(reportProps(raw))).resolves.toEqual({
      title: `${raw}: Public signal report`,
      robots: { index: false },
      alternates: { canonical: `/report/${raw}` },
    });
  });
});
