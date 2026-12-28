import { existsSync } from "node:fs";
import { createRef } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import RootLayout from "../app/layout";
import Loading from "../app/loading";
import Home from "../app/page";
import LoadingReport from "../app/report/[domain]/loading";
import { ReportClient } from "../components/report-client";
import { ReportView } from "../components/report-view";
import { ResourcesNav } from "../components/resources-nav";
import { agentScanResponder, ScanForm } from "../components/scan-form";
import { exampleReport } from "../lib/example";
import { attr, elements, textOf } from "../lib/scanner/parse";

const navigation = vi.hoisted(() => ({ usePathname: vi.fn(() => "/") }));

vi.mock("next/navigation", () => ({
  usePathname: navigation.usePathname,
  useRouter: () => ({ push: vi.fn() }),
}));

describe("scan flow accessibility", () => {
  it("makes the skip link target focusable", () => {
    const nodes = elements(
      renderToStaticMarkup(
        <RootLayout>
          <ScanForm />
        </RootLayout>,
      ),
    );
    const skip = nodes.find((node) => node.tagName === "a" && attr(node, "class") === "skip-link");
    const main = nodes.find((node) => node.tagName === "main");
    expect(skip && attr(skip, "href")).toBe("#main");
    expect(main && attr(main, "id")).toBe("main");
    expect(main && attr(main, "tabindex")).toBe("-1");
  });

  it("renders a collapsed Resources disclosure with the three requested destinations", () => {
    const nodes = elements(renderToStaticMarkup(<RootLayout>Content</RootLayout>));
    const trigger = nodes.find((node) => node.tagName === "button" && textOf(node) === "Resources");
    expect(trigger && attr(trigger, "aria-expanded")).toBe("false");
    const controls = trigger && attr(trigger, "aria-controls");
    const links = controls ? nodes.find((node) => attr(node, "id") === controls) : undefined;
    expect(links?.attrs.some(({ name }) => name === "hidden")).toBe(true);
    const destinations =
      links?.childNodes
        .flatMap((node) => ("childNodes" in node ? node.childNodes : []))
        .filter((node) => "tagName" in node)
        .filter((node) => node.tagName === "a")
        .map((node) => [textOf(node), attr(node, "href")] as const) ?? [];
    expect(destinations).toEqual([
      ["Methodology", "/#methodology"],
      ["Rankings", "/rankings"],
      ["Guides", "/guides"],
    ]);
    for (const [, href] of destinations) {
      const { pathname, hash } = new URL(href, "https://readyforagents.dev");
      expect(
        existsSync(new URL(`../app${pathname === "/" ? "" : pathname}/page.tsx`, import.meta.url)),
      ).toBe(true);
      if (hash) {
        expect(
          elements(renderToStaticMarkup(<Home />)).some(
            (node) => attr(node, "id") === hash.slice(1),
          ),
        ).toBe(true);
      }
    }
  });

  it("marks only the Resources link for the current page", () => {
    navigation.usePathname.mockReturnValueOnce("/rankings");
    const links = elements(renderToStaticMarkup(<ResourcesNav />)).filter(
      (node) => node.tagName === "a" && attr(node, "aria-current") === "page",
    );
    expect(links.map((link) => attr(link, "href"))).toEqual(["/rankings"]);
  });

  it("keeps the domain field's label and help while providing a separate status region", () => {
    const nodes = elements(renderToStaticMarkup(<ScanForm />));
    const input = nodes.find((node) => node.tagName === "input");
    const label = nodes.find((node) => node.tagName === "label");
    const button = nodes.find(
      (node) => node.tagName === "button" && attr(node, "type") === "submit",
    );
    const help = nodes.find((node) => attr(node, "id") === "scan-help");
    expect(input && attr(input, "aria-describedby")).toBe("scan-help");
    expect(input && attr(input, "aria-invalid")).toBe("false");
    expect(input && attr(input, "id")).toBe(label && attr(label, "for"));
    expect(button && textOf(button)).toBe("Check public signals");
    expect(help && textOf(help)).toContain("We only read public pages.");
    expect(nodes.some((node) => node.tagName === "output")).toBe(true);
  });

  it("defaults the homepage to Scan and leaves the re-scan form unchanged", () => {
    const home = elements(renderToStaticMarkup(<ScanForm />));
    const modes = home.filter((node) => node.tagName === "button" && attr(node, "aria-pressed"));
    expect(modes.map((node) => [textOf(node), attr(node, "aria-pressed")])).toEqual([
      ["Scan", "true"],
      ["Duel", "false"],
    ]);
    expect(home.filter((node) => node.tagName === "input")).toHaveLength(1);
    const report = elements(renderToStaticMarkup(<ScanForm domain="example.com" />));
    expect(report.some((node) => attr(node, "aria-label") === "Scan mode")).toBe(false);
    expect(report.filter((node) => node.tagName === "button").map((node) => textOf(node))).toEqual([
      "Re-scan",
    ]);
  });

  it("declares WebMCP only on an opted-in single-site scan form", () => {
    const home = elements(renderToStaticMarkup(<ScanForm webMcp />));
    const form = home.find((node) => node.tagName === "form");
    expect(form && attr(form, "toolname")).toBe("scan_site");
    expect(form && attr(form, "tooldescription")).toContain("website domain");
    const input = home.find((node) => node.tagName === "input" && attr(node, "name") === "domain");
    expect(input && attr(input, "toolparamdescription")).toContain("Public HTTPS domain");
    for (const props of [{}, { domain: "example.com", webMcp: true }]) {
      const other = elements(renderToStaticMarkup(<ScanForm {...props} />));
      expect(other.some((node) => attr(node, "toolname"))).toBe(false);
    }
  });

  it.each([
    { url: "https://readyforagents.dev/report/example.com" },
    { error: "Enter a public domain, for example example.com." },
  ])("resolves agent submissions with %j", async (result) => {
    const respondWith = vi.fn();
    const event = Object.assign(new Event("submit"), { agentInvoked: true, respondWith });
    agentScanResponder(event)?.(result);
    expect(respondWith).toHaveBeenCalledTimes(1);
    expect(respondWith.mock.contexts[0]).toBe(event);
    await expect(respondWith.mock.calls[0][0]).resolves.toEqual(result);
  });

  it("does not respond to normal submits or when WebMCP cannot receive a response", () => {
    const event = new Event("submit");
    expect(agentScanResponder(event)).toBeUndefined();
    expect(agentScanResponder(Object.assign(event, { respondWith: vi.fn() }))).toBeUndefined();
    expect(
      agentScanResponder(Object.assign(event, { agentInvoked: true, respondWith: undefined })),
    ).toBeUndefined();
  });

  it("shares the scan pending message without implying that unrelated routes run a scan", () => {
    const statusText = (html: string) =>
      elements(html)
        .filter((node) => node.tagName === "output")
        .map((node) => textOf(node));
    expect(statusText(renderToStaticMarkup(<Loading />))).toEqual(["Loading the page…"]);
    expect(statusText(renderToStaticMarkup(<LoadingReport />))).toEqual([
      "Checking public signals…",
    ]);
    expect(
      statusText(renderToStaticMarkup(<ReportClient domain="example.com" production={false} />)),
    ).toContain("Checking public signals…");
  });

  it("makes the completed report heading a focus target without changing example focus order", () => {
    const heading = (html: string) => elements(html).find((node) => node.tagName === "h1");
    const live = heading(
      renderToStaticMarkup(
        <ReportView report={exampleReport} headingRef={createRef<HTMLHeadingElement>()} />,
      ),
    );
    const sample = heading(renderToStaticMarkup(<ReportView report={exampleReport} demo />));
    expect(live && attr(live, "tabindex")).toBe("-1");
    expect(live && attr(live, "aria-describedby")).toBe("report-availability");
    expect(sample?.attrs.some(({ name }) => name === "tabindex")).toBe(false);
  });

  it("renders the coding-agent fix prompt controls and mcp.json draft on reports with failed checks", () => {
    const html = renderToStaticMarkup(<ReportView report={exampleReport} />);
    const buttons = elements(html)
      .filter((node) => node.tagName === "button")
      .map((node) => textOf(node));
    expect(buttons).toContain("Copy fix prompt");
    expect(html).toContain("View fix prompt");
    expect(html).toContain("Fix prompt");
    expect(html).toContain("<code>mcp.json</code>");

    const demoHtml = renderToStaticMarkup(<ReportView report={exampleReport} demo />);
    expect(demoHtml).toContain("Copy fix prompt");
    expect(demoHtml).toContain("View fix prompt");

    const passingReport = {
      ...exampleReport,
      score: 100,
      blocks: exampleReport.blocks.map((block) => ({
        ...block,
        checks: block.checks.map((c) => ({ ...c, points: c.max, status: "pass" as const })),
      })),
    };
    const passingHtml = renderToStaticMarkup(<ReportView report={passingReport} />);
    expect(passingHtml).not.toContain("Copy fix prompt");
    expect(passingHtml).not.toContain("View fix prompt");
  });
});
