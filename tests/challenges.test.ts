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
const activeScript =
  '<script src="/cdn-cgi/challenge-platform/h/g/orchestrate/chl_page/v1"></script>';
const activeForm =
  '<form id="challenge-form" action="/?__cf_chl_f_tk=fixture"><button>Continue</button></form>';
const guide = (
  heading = "Troubleshooting",
  title = "Public guide",
  extra = "",
  prose = "This public article explains how browser settings and expired session cookies can affect access to an account. Open the browser settings, inspect the site permissions, and review the session expiry information in the documentation. These explanatory steps are available without completing any verification or solving a challenge.",
) =>
  `<html><head><title>${title}</title><script type="application/ld+json">{"@context":"https://schema.org","@type":"Article","headline":"Browser troubleshooting"}</script></head><body><article><h1>${heading}</h1><p>${prose}</p>${extra}</article></body></html>`;

const cuePage = (heading: string, instruction: string) =>
  guide(heading, "Public guide", `<p>${instruction}</p>`, "").replace(
    "<body>",
    "<body><header>Public support documentation and frequently asked questions about browser and account issues</header>",
  );

describe("challenge responses are unavailable, not evidence of absence", () => {
  it.each([
    { label: "200 HTML challenge", response: challenge, status: "not-evaluable" },
    ...["Checking your browser", "Checking your browser...", "Checking your browser…"].map(
      (message) => ({
        label: `200 denied gate with separate verification status: ${message}`,
        response: {
          ...challenge,
          body: `<html><head><title>Example Security</title></head><body><h1>Access denied</h1><p>${message}</p></body></html>`,
        },
        status: "not-evaluable",
      }),
    ),
    ...[
      "<div><span>Please wait.</span></div>",
      "<div>Please <strong>wait</strong>.</div>",
      "<p><span>Please wait</span>.</p>",
    ].map((instruction) => ({
      label: `200 gate with inline-marked instruction ${instruction}`,
      response: {
        ...challenge,
        body: `<html><head><title>Example Security</title></head><body><h1>Checking your browser before accessing example.com</h1>${instruction}</body></html>`,
      },
      status: "not-evaluable",
    })),
    ...[activeScript, activeForm].map((markup, index) => ({
      label: `200 active provider ${index === 0 ? "script" : "form"} without challenge wording`,
      response: {
        ...challenge,
        body: `<html><head><title>Example Security</title></head><body><h1>Security</h1>${markup}</body></html>`,
      },
      status: "not-evaluable",
    })),
    {
      label: "200 browser check with a before-accessing continuation",
      response: {
        ...challenge,
        body: "<html><head><title>Example Security</title></head><body><header>Example Brand</header><h1>Checking your browser before accessing example.com</h1><p>Please wait.</p></body></html>",
      },
      status: "not-evaluable",
    },
    {
      label: "200 human-verification label with a distinct wait instruction",
      response: { ...challenge, body: cuePage("Verify you are human", "Please wait.") },
      status: "not-evaluable",
    },
    ...[
      ["Verify you are human", "Please verify that you are a human to continue."],
      ["Checking your browser", "Checking your browser before accessing example.com."],
    ].map(([heading, instruction]) => ({
      label: `200 branded gate with repeated cues and a distinct wait: ${heading}`,
      response: {
        ...challenge,
        body: cuePage(heading, instruction).replace("</article>", "<p>Please wait.</p></article>"),
      },
      status: "not-evaluable",
    })),
    {
      label: "200 denied page with verification instructions below the heading",
      response: {
        ...challenge,
        body: "<html><head><title>Example Security</title></head><body><header>Example Brand</header><h1>Access denied</h1><p>Please verify you are human to continue.</p></body></html>",
      },
      status: "not-evaluable",
    },
    {
      label: "200 denied gate despite a descriptive browser-check title",
      response: {
        ...challenge,
        body: cuePage("Access denied", "Checking your browser...").replace(
          "<title>Public guide</title>",
          "<title>Checking your browser settings</title>",
        ),
      },
      status: "not-evaluable",
    },
    {
      label: "200 denied page with a standalone browser-check message",
      response: {
        ...challenge,
        body: "<html><head><title>Example Security</title></head><body><header>Example Brand</header><h1>Access denied</h1><p>Checking your browser...</p><p>Please wait.</p></body></html>",
      },
      status: "not-evaluable",
    },
    {
      label: "200 waiting-page title with a separate instruction",
      response: {
        ...challenge,
        body: "<html><head><title>Just a moment...</title></head><body><p>Please wait.</p></body></html>",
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
      response: {
        ...challenge,
        body: "<!-- edge --><main><h1>Verify you are human</h1><p>Complete the verification to continue.</p></main>",
      },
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
      `<svg xmlns="http://www.w3.org/2000/svg"><title>${title}</title><foreignObject><h1>Verify you are human</h1><p>Complete the verification to continue.</p>${activeScript}</foreignObject><path d="M0 0"/></svg><h1>Example Product</h1>`,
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

  it.each([
    {
      label: "descriptive browser-check H1",
      html: guide("Checking your browser before accessing Example: troubleshooting guide"),
    },
    {
      label: "H1 identical to a gate",
      html: guide("Checking your browser before accessing example.com"),
    },
    {
      label: "long guide with waiting-page tab title",
      html: guide(
        "Browser settings",
        "Just a moment...",
        "<p>Additional substantive explanation about session expiry and browser permissions.</p>".repeat(
          12,
        ),
      ),
    },
    {
      label: "real content plus independent wait instructions",
      html: guide(
        "Checking your browser before accessing example.com",
        "Public guide",
        "<p>Please wait.</p>",
      ),
    },
    {
      label: "substantive container prose starting with candidate wording",
      html: guide()
        .replace("<p>", "<div>Checking your browser before accessing example.com. ")
        .replace("</p>", "</div><p>Please wait.</p>"),
    },
    {
      label: "explanatory heading plus a short paragraph and wait message",
      html: guide(
        "Access denied troubleshooting: browser settings, session cookies, and account permissions",
        "Public guide",
        "<p>Please wait.</p>",
        "Review the site permissions and retry with a current account session.",
      ),
    },
    {
      label: "quoted challenge wording",
      html: guide(
        "Access denied",
        "Public guide",
        "<blockquote><h2>Checking your browser before accessing example.com</h2><p>Please wait.</p></blockquote>",
      ),
    },
    ...[
      ["Verify you are human", "Please verify you are human."],
      ["Verify you are human", "Please verify that you are a human to continue."],
      ["Checking your browser", "Checking your browser before accessing example.com."],
      ["Checking your browser before accessing example.com", "Checking your browser..."],
      ["Enable JavaScript and cookies", "Please enable JavaScript and cookies to proceed."],
    ].map(([heading, instruction]) => ({
      label: `equivalent cues: ${heading} / ${instruction}`,
      html: cuePage(heading, instruction),
    })),
    ...[activeScript, activeForm].map((markup, index) => ({
      label: `escaped provider ${index === 0 ? "script" : "form"} example`,
      html: guide(
        "Access denied",
        "Public guide",
        `<pre><code>${markup.replaceAll("<", "&lt;").replaceAll(">", "&gt;")}</code></pre>`,
      ),
    })),
    {
      label: "provider script in quoted code",
      html: guide("Access denied", "Public guide", `<pre><code>${activeScript}</code></pre>`),
    },
    {
      label: "inert script type",
      html: guide(
        "Access denied",
        "Public guide",
        activeScript.replace("<script ", '<script type="text/plain" '),
      ),
    },
    {
      label: "ordinary Cloudflare JS detection, not a gate",
      html: guide(
        "Browser settings",
        "Public guide",
        '<script src="/cdn-cgi/challenge-platform/h/g/scripts/jsd/main.js"></script>',
      ),
    },
    {
      label: "ordinary embedded Turnstile widget",
      html: guide(
        "Browser settings",
        "Public guide",
        '<script src="https://challenges.cloudflare.com/turnstile/v0/api.js"></script><form><div class="cf-turnstile"></div></form>',
      ),
    },
  ])("keeps $label readable with independent genuine 404 MCP probes", async ({ html }) => {
    const report = await scanDomain("example.com", async (url) =>
      new URL(url).pathname === "/"
        ? { ...exampleProbe("/", html, "text/html"), url }
        : { url, status: 404, headers: {}, body: "Not found" },
    );
    expect(check(report, "html")).toMatchObject({ status: "pass", points: 5 });
    expect(check(report, "schema")).toMatchObject({ status: "pass", points: 3 });
    expect(check(report, "mcp")).toMatchObject({ status: "fail", points: 0 });
    expect(renderToStaticMarkup(createElement(ReportView, { report, demo: true }))).toContain(
      "Explore MCP District",
    );
  });

  it.each([403, 404])("keeps the homepage readable while MCP returns %s", async (status) => {
    const report = await scanDomain("example.com", async (url) =>
      new URL(url).pathname === "/"
        ? { ...exampleProbe("/", guide(), "text/html"), url }
        : { url, status, headers: {}, body: status === 403 ? "Forbidden" : "Not found" },
    );
    expect(check(report, "html")?.points).toBe(5);
    expect(check(report, "schema")?.points).toBe(3);
    expect(check(report, "mcp")?.status).toBe(status === 403 ? "not-evaluable" : "fail");
    const markup = renderToStaticMarkup(createElement(ReportView, { report, demo: true }));
    expect(markup.includes("Explore MCP District")).toBe(status === 404);
  });

  it.each([
    guide(
      "Access denied: troubleshooting notes",
      "Public guide",
      "<p>Please wait.</p>",
      "Short public instructions.",
    ),
    guide(
      "Access denied",
      "Public guide",
      "<p>Please wait.</p>",
      "Read the account permissions guide.",
    ),
    guide(
      "Checking your browser before accessing example.com: troubleshooting guide",
      "Public guide",
      "<p>Please wait.</p>",
      "",
    ),
    guide(
      "Access denied",
      "Public guide",
      "<p>Checking your browser...</p>",
      "Review the account session permissions.",
    ),
  ])("does not erase short explanatory help content: %s", async (html) => {
    const report = await scanDomain("example.com", async (url) =>
      new URL(url).pathname === "/"
        ? { ...exampleProbe("/", html, "text/html"), url }
        : { url, status: 404, headers: {}, body: "Not found" },
    );
    expect(check(report, "html")?.status).not.toBe("not-evaluable");
    expect(check(report, "schema")?.points).toBe(3);
    expect(check(report, "mcp")?.status).toBe("fail");
    expect(renderToStaticMarkup(createElement(ReportView, { report, demo: true }))).toContain(
      "Explore MCP District",
    );
  });

  it.each([
    "<html><head><title>Just a moment...</title></head><body>Request processing</body></html>",
    "<html><head><title>Verify you are human</title></head><body><h1>Verify you are human</h1></body></html>",
    "<html><head><title>Just a moment...</title></head><body><h1>Checking your browser before accessing example.com</h1></body></html>",
    "<html><head><title>Checking your browser...</title></head><body><h1>Checking your browser</h1><p>Checking your browser…</p></body></html>",
    "<html><head><title>Verify you are human</title></head><body><h1>Verify you are human</h1><p>Verify you are human.</p></body></html>",
  ])("does not confirm a challenge from short or repeated labels alone: %s", async (html) => {
    const report = await scanDomain("example.com", async (url) => ({
      ...exampleProbe("/", html, "text/html"),
      url,
    }));
    expect(check(report, "html")?.status).not.toBe("not-evaluable");
    expect(check(report, "mcp")?.status).toBe("fail");
    expect(renderToStaticMarkup(createElement(ReportView, { report, demo: true }))).toContain(
      "Explore MCP District",
    );
  });
});
