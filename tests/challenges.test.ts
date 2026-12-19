import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ReportView } from "../components/report-view";
import { exampleObservations, exampleProbe } from "../lib/example";
import { scanDomain } from "../lib/scanner";
import { analyze, validMarkdown } from "../lib/scanner/analyze";
import type { Probe, Report } from "../lib/types";
import { brandedChallengePage, challengePage, remoteCard } from "./fixtures";

const explanation =
  "A bot challenge prevented us from evaluating the response. This does not show that the signal is absent.";
const check = (report: Report, id: string) =>
  report.blocks.flatMap((block) => block.checks).find((item) => item.id === id);
const challenge = exampleProbe("/", challengePage, "text/html");
const card = exampleProbe("/card", JSON.stringify(remoteCard), "application/json");

describe("challenge responses are unavailable, not evidence of absence", () => {
  it.each([
    { label: "200 HTML challenge", response: challenge, status: "not-evaluable" },
    {
      label: "200 browser check with a before-accessing continuation",
      response: {
        ...challenge,
        body: "<html><head><title>Example Security</title></head><body><header>Example Brand</header><h1>Checking your browser before accessing example.com</h1><p>Please wait.</p></body></html>",
      },
      status: "not-evaluable",
    },
    {
      label: "200 denied page with verification instructions below the heading",
      response: {
        ...challenge,
        body: "<html><head><title>Example Security</title></head><body><header>Example Brand</header><h1>Access denied</h1><p>Please verify you are human to continue.</p></body></html>",
      },
      status: "not-evaluable",
    },
    {
      label: "200 denied page with a standalone browser-check message",
      response: {
        ...challenge,
        body: "<html><head><title>Example Security</title></head><body><header>Example Brand</header><h1>Access denied</h1><p>Checking your browser...</p></body></html>",
      },
      status: "not-evaluable",
    },
    {
      label: "200 known waiting-page title without a heading",
      response: {
        ...challenge,
        body: "<html><head><title>Just a moment...</title></head><body>Request processing</body></html>",
      },
      status: "not-evaluable",
    },
    {
      label: "200 branded HTML challenge with a neutral page title",
      response: { ...challenge, body: brandedChallengePage },
      status: "not-evaluable",
    },
    {
      label: "200 complete HTML challenge mislabeled as JSON",
      response: { ...challenge, headers: { "content-type": "application/json" } },
      status: "not-evaluable",
    },
    {
      label: "200 HTML fragment behind an edge comment",
      response: { ...challenge, body: "<!-- edge --><main><h1>Verify you are human</h1></main>" },
      status: "not-evaluable",
    },
    {
      label: "200 explicit provider marker despite parseable JSON",
      response: { ...card, headers: { ...card.headers, "cf-mitigated": "challenge" } },
      status: "not-evaluable",
    },
    {
      label: "403 denial",
      response: { ...challenge, status: 403, body: "Forbidden" },
      status: "not-evaluable",
    },
    {
      label: "404 absence",
      response: { ...challenge, status: 404, body: "Not found" },
      status: "fail",
    },
    { label: "valid remote card", response: card, status: "pass" },
  ])("classifies $label through scanDomain and renders the right MCP CTA", async ({
    response,
    status,
  }) => {
    const report = await scanDomain("example.com", async (url) => ({ ...response, url }));
    const mcp = check(report, "mcp");
    expect(mcp).toMatchObject({ status, points: status === "pass" ? 10 : 0 });
    const markup = renderToStaticMarkup(createElement(ReportView, { report, demo: true }));
    expect(markup.includes("Explore MCP District")).toBe(status === "fail");
    expect(report.requests).toBeLessThanOrEqual(24);
    if (response.status === 200 && status === "not-evaluable") {
      expect(mcp?.evidence).toContain(explanation);
      expect(mcp?.evidence).not.toContain("No remote MCP Server Card detected");
      expect(check(report, "html")?.status).toBe("not-evaluable");
      expect(markup).toContain("Not evaluable");
    }
  });

  it.each([false, true])("still inspects received TLS/HSTS headers (HSTS: %s)", (hsts) => {
    const home: Probe = {
      ...challenge,
      headers: hsts
        ? { ...challenge.headers, "strict-transport-security": "max-age=31536000" }
        : challenge.headers,
    };
    const report = analyze("example.com", { home });
    expect(check(report, "html")?.status).toBe("not-evaluable");
    const https = check(report, "https");
    expect(https).toMatchObject({ points: hsts ? 7 : 3, status: hsts ? "pass" : "partial" });
    expect(https?.evidence).not.toContain(explanation);
    expect(https?.evidence).not.toContain("Could not evaluate");
  });

  it("lets genuine positive evidence from a readable secondary card win", () => {
    const report = analyze("example.com", {
      home: challenge,
      aiCatalog: challenge,
      mcpCatalog: challenge,
      mcpCard: challenge,
      linkedMcpCard: challenge,
      secondaryLinkedMcpCard: card,
    });
    expect(check(report, "mcp")).toMatchObject({ status: "pass", points: 10, url: card.url });
    expect(renderToStaticMarkup(createElement(ReportView, { report, demo: true }))).not.toContain(
      "Explore MCP District",
    );
  });

  it.each([
    "Access denied",
    "Checking your browser",
  ])("does not treat SVG %s text as a page challenge", (title) => {
    const p = exampleObservations();
    p.home.body = p.home.body.replace(
      "<h1>Example Product</h1>",
      `<svg xmlns="http://www.w3.org/2000/svg"><title>${title}</title><foreignObject><h1>Verify you are human</h1></foreignObject><path d="M0 0"/></svg><h1>Example Product</h1>`,
    );
    const report = analyze("example.com", p);
    expect(check(report, "html")?.points).toBe(5);
    expect(check(report, "schema")?.points).toBe(3);
    expect(report.metadata.name).toBe("Example Product");
  });

  it.each([
    "Access denied",
    "Access denied troubleshooting",
    "Attention required",
  ])("does not infer a challenge solely from the docs heading %s", (heading) => {
    const p = exampleObservations();
    p.home.body = p.home.body.replace(
      "<h1>Example Product</h1>",
      `<header>Public documentation</header><h1>${heading}</h1>`,
    );
    const report = analyze("example.com", p);
    expect(check(report, "html")?.points).toBe(5);
    expect(check(report, "schema")?.points).toBe(3);
    expect(report.metadata.name).toBe("Example Product");
  });

  it.each(
    ["text/markdown", "text/plain"].flatMap((type) =>
      ["Access denied", "Checking your browser"].map((heading) => ({ type, heading })),
    ),
  )("does not block $type Markdown with inline $heading HTML", ({ type, heading }) => {
    const markdown = exampleProbe(
      "/index.md",
      `<h1>${heading}</h1>\n\n# Troubleshooting\n\nThis public guide explains access-control error messages.`,
      type,
    );
    expect(validMarkdown(markdown)).toBe(true);
    expect(check(analyze("example.com", { markdown }), "markdown")?.points).toBe(9);
  });

  it.each([
    "<h1>Checking your browser for a valid session cookie</h1>",
    "<h1>Access denied</h1><p>Checking your browser for a valid session cookie is a troubleshooting step.</p>",
  ])("keeps descriptive browser-check documentation readable: %s", (content) => {
    const p = exampleObservations();
    p.home.body = p.home.body.replace(
      "<h1>Example Product</h1>",
      `<header>Public documentation</header>${content}`,
    );
    const report = analyze("example.com", p);
    expect(check(report, "html")?.points).toBe(5);
    expect(check(report, "schema")?.points).toBe(3);
  });

  it.each([
    "<blockquote><h1>Verify you are human</h1><p>Please verify you are human to continue.</p></blockquote>",
    "<p><code>Please verify you are human to continue.</code></p>",
    "<p><q>Please verify you are human to continue.</q></p>",
  ])("does not treat quoted verification instructions in docs as an active gate: %s", (quote) => {
    const p = exampleObservations();
    p.home.body = p.home.body.replace(
      "<h1>Example Product</h1>",
      `<header>Public documentation</header><h1>Access denied</h1>${quote}`,
    );
    const report = analyze("example.com", p);
    expect(check(report, "html")?.points).toBe(5);
    expect(check(report, "schema")?.points).toBe(3);
  });

  it("does not confuse ordinary documentation and JSON descriptions with challenge pages", () => {
    const p = exampleObservations();
    p.home.body = p.home.body.replace(
      "</p>",
      " Docs can discuss checking your browser or an access denied error without being challenges.</p>",
    );
    p.markdown = exampleProbe(
      "/index.md",
      "# Troubleshooting\n\nVerify you are human is a challenge message described in these docs.",
      "text/markdown",
    );
    p.mcpCard = {
      ...card,
      body: JSON.stringify({
        ...remoteCard,
        description: "Verify you are human: documentation about bot challenges.",
      }),
    };
    const report = analyze("example.com", p);
    expect(check(report, "html")?.points).toBe(5);
    expect(check(report, "markdown")?.points).toBe(9);
    expect(check(report, "mcp")?.points).toBe(10);
  });
});
