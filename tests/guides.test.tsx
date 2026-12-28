import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import PlatformGuidePage, {
  dynamicParams,
  generateMetadata,
  generateStaticParams,
} from "../app/guides/[platform]/page";
import GuidesPage, { metadata } from "../app/guides/page";
import { guideCheckSources } from "../lib/platform-guides";
import { analyze } from "../lib/scanner/analyze";
import { attr, elements, scriptText, sitemapLocations, textOf } from "../lib/scanner/parse";

vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({}),
}));

const origin = "https://readyforagents.dev";
const platforms = [
  ["nextjs", "Next.js", ["nextjs.org"]],
  ["shopify", "Shopify", ["shopify.dev", "help.shopify.com"]],
  ["wordpress", "WordPress", ["developer.wordpress.org", "httpd.apache.org", "wordpress.org"]],
  ["cloudflare", "Cloudflare", ["developers.cloudflare.com"]],
] as const;

function parentOf(node: Parameters<typeof textOf>[0] | null | undefined) {
  return node && "parentNode" in node ? node.parentNode : null;
}

function expectGuideShell(html: string, path: string, title: string) {
  const nodes = elements(html);
  const heading = nodes.find((node) => node.tagName === "h1");
  expect(heading && textOf(heading)).toBe(title);
  const form = nodes.find((node) => node.tagName === "form");
  expect(form && textOf(form)).toContain("Check public signals");
  const rescan = nodes.find((node) => node.tagName === "section" && attr(node, "id") === "re-scan");
  expect(rescan && textOf(rescan)).toContain(
    "A scan can reuse a recent result for up to 10 minutes on the same instance.",
  );
  expect(nodes.some((node) => node.tagName === "input" && attr(node, "name") === "domain")).toBe(
    true,
  );
  const schema = nodes.find(
    (node) => node.tagName === "script" && attr(node, "type") === "application/ld+json",
  );
  expect(schema && JSON.parse(scriptText(schema))).toMatchObject({
    "@type": "WebPage",
    url: `${origin}${path}`,
    name: title,
  });
  return nodes;
}

describe("platform guides", () => {
  it("renders a guide index with all four statically generated platforms", () => {
    expect(dynamicParams).toBe(false);
    expect(generateStaticParams()).toEqual(platforms.map(([platform]) => ({ platform })));
    expect(metadata.alternates?.canonical).toBe("/guides");
    expect(metadata.description).toBeTruthy();
    const nodes = expectGuideShell(
      renderToStaticMarkup(<GuidesPage />),
      "/guides",
      "Platform guides",
    );
    const links = nodes.filter((node) => node.tagName === "a").map((node) => attr(node, "href"));
    expect(links).toEqual(expect.arrayContaining(platforms.map(([slug]) => `/guides/${slug}`)));
  });

  it.each(
    platforms,
  )("renders the %s rubric, official docs, date and copyable example", async (slug, name, hosts) => {
    const params = Promise.resolve({ platform: slug });
    const title = `Ready for Agents on ${name}`;
    const path = `/guides/${slug}`;
    const pageMetadata = await generateMetadata({ params });
    expect(pageMetadata.title).toBe(title);
    expect(pageMetadata.description).toBeTruthy();
    expect(pageMetadata.alternates?.canonical).toBe(path);
    const html = renderToStaticMarkup(await PlatformGuidePage({ params }));
    const nodes = expectGuideShell(html, path, title);
    const date = nodes.find((node) => node.tagName === "time");
    expect(date && attr(date, "datetime")).toBe("2026-12-28");
    expect(date && textOf(date)).toBe("December 28, 2026");
    const example = nodes.find((node) => node.tagName === "code");
    expect(example && textOf(example)).toBeTruthy();
    expect(nodes.some((node) => node.tagName === "button" && textOf(node) === "Copy example")).toBe(
      true,
    );
    const rubric = analyze("example.com", {}).blocks;
    for (const block of rubric) {
      const section = nodes.find(
        (node) => node.tagName === "section" && attr(node, "id") === block.id,
      );
      expect(section).toBeDefined();
      const checks = nodes.filter(
        (node) =>
          node.tagName === "li" && attr(node, "id") && parentOf(node.parentNode) === section,
      );
      expect(checks.map((node) => attr(node, "id"))).toEqual(block.checks.map(({ id }) => id));
      for (const [index, check] of checks.entries()) {
        expect(textOf(check)).toContain(`${block.checks[index].max} pts`);
        const links = nodes.filter(
          (node) => node.tagName === "a" && parentOf(parentOf(node.parentNode)) === check,
        );
        expect(links.length).toBeGreaterThan(0);
        const urls = links.map((link) => new URL(attr(link, "href")));
        const id = attr(check, "id") as keyof typeof guideCheckSources;
        const common = guideCheckSources[id]?.map(({ url }) => url) ?? [];
        for (const url of common) {
          expect(urls.map(({ href }) => href)).toContain(url);
        }
        expect(urls.every(({ protocol }) => protocol === "https:")).toBe(true);
        expect(urls.some(({ hostname }) => (hosts as readonly string[]).includes(hostname))).toBe(
          true,
        );
      }
    }
  });

  it("returns not found for an empty or unknown platform", async () => {
    for (const platform of ["", "constructor", "not-a-platform"]) {
      const params = Promise.resolve({ platform });
      await expect(PlatformGuidePage({ params })).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
      await expect(generateMetadata({ params })).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    }
  });

  it("lists every guide in the sitemap and llms.txt", () => {
    const readPublic = (filename: string) =>
      readFileSync(new URL(`../public/${filename}`, import.meta.url), "utf8");
    const sitemap = sitemapLocations(readPublic("sitemap.xml"));
    const llmsLinks = Array.from(
      readPublic("llms.txt").matchAll(/^\s*- \[[^\]]+\]\(([^)]+)\)/gm),
      ([, target]) => new URL(target, origin).href,
    );
    for (const path of ["/guides", ...platforms.map(([slug]) => `/guides/${slug}`)]) {
      expect(sitemap).toContain(origin + path);
      expect(llmsLinks).toContain(origin + path);
    }
  });
});
