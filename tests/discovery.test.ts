import { describe, expect, it, vi } from "vitest";
import { exampleReport } from "../lib/example";
import { generateFiles } from "../lib/generators";
import { MAX_REQUESTS, scanDomain } from "../lib/scanner";
import type { Probe, Report } from "../lib/types";
import { paymentRequired, remoteCard } from "./fixtures";

type Fixture = { body: string; status?: number; type?: string; headers?: Record<string, string> };
function requester(fixtures: Record<string, Fixture>) {
  return vi.fn(async (url: string, accept?: string): Promise<Probe> => {
    const path = new URL(url).pathname;
    const fixture =
      fixtures[`${path}|${accept}`] ??
      fixtures[path] ??
      (path === "/"
        ? { body: "<html><body>Public fixture website</body></html>", type: "text/html" }
        : { body: "Not found", status: 404, type: "text/plain" });
    return {
      url,
      status: fixture.status ?? 200,
      body: fixture.body,
      headers: { "content-type": fixture.type ?? "application/json", ...fixture.headers },
    };
  });
}
const catalog = (url: string): Fixture => ({
  body: JSON.stringify({
    specVersion: "1.0",
    entries: [
      {
        identifier: "urn:air:example.com:mcp:fixture",
        type: "application/mcp-server-card+json",
        url,
      },
    ],
  }),
});
const findCheck = (report: Report, id: string) =>
  report.blocks.flatMap((block) => block.checks).find((check) => check.id === id);
const markdownBody = "# Public fixture\n\nA meaningful Markdown document for agents.";
const skillsPath = "/.well-known/agent-skills/index.json";
const skill = { name: "find-docs", description: "Find product docs", url: "./find-docs/SKILL.md" };

describe("Markdown negotiation", () => {
  it.each([
    ["Text/Markdown; Charset=UTF-8", { vary: "Accept-Encoding, aCcEpT" }, 9, "pass"],
    ["text/markdown", {}, 5, "partial"],
    ["text/markdown", { vary: "Accept-Encoding, x-accept" }, 5, "partial"],
    ["text/markdown", { vary: "*" }, 5, "partial"],
    ["text/plain", { vary: "Accept" }, 5, "partial"],
  ] as const)("scores %s with headers %j", async (type, headers, points, status) => {
    const request = requester({ "/|text/markdown": { body: markdownBody, type, headers } });
    const report = await scanDomain("example.com", request);
    const check = findCheck(report, "markdown");
    expect(check).toMatchObject({ points, status, url: "https://example.com/" });
    expect(check?.evidence).toContain(
      `Content-Type: text/markdown ${type === "text/plain" ? "missing" : "present"}`,
    );
    expect(check?.evidence).toContain(
      `Vary: Accept ${points === 9 || type === "text/plain" ? "present" : "missing"}`,
    );
    expect(request).toHaveBeenCalledWith("https://example.com/", "text/markdown");
    expect(request).not.toHaveBeenCalledWith("https://example.com/index.md", expect.anything());
  });

  it("rejects a mislabeled HTML wrapper even with the correct headers", async () => {
    const report = await scanDomain(
      "example.com",
      requester({
        "/|text/markdown": {
          body: `<html>\n${markdownBody}\n</html>`,
          type: "text/markdown",
          headers: { vary: "Accept" },
        },
      }),
    );
    expect(findCheck(report, "markdown")).toMatchObject({ points: 0, status: "fail" });
  });
});

describe("Agent Skills Discovery", () => {
  it("scores the index without requesting a skill artifact", async () => {
    const request = requester({ [skillsPath]: { body: JSON.stringify({ skills: [skill] }) } });
    const report = await scanDomain("example.com", request);
    expect(findCheck(report, "agentSkills")).toMatchObject({
      points: 3,
      status: "pass",
      url: `https://example.com${skillsPath}`,
    });
    expect(request).toHaveBeenCalledWith(`https://example.com${skillsPath}`, "application/json");
    expect(request.mock.calls.some(([url]) => url.endsWith("/SKILL.md"))).toBe(false);
    expect(report.requests).toBeLessThanOrEqual(24);
  });

  it.each([
    ["missing", { body: "", status: 404 }, "fail"],
    ["malformed", { body: "{" }, "fail"],
    ["empty", { body: '{"skills":[]}' }, "fail"],
    ["mixed", { body: JSON.stringify({ skills: [skill, { ...skill, url: " " }] }) }, "fail"],
    ["server error", { body: JSON.stringify({ skills: [skill] }), status: 500 }, "not-evaluable"],
    ["bot challenge", { body: "", headers: { "cf-mitigated": "challenge" } }, "not-evaluable"],
  ] as const)("scores a %s index (%j) as %s", async (_label, fixture, status) => {
    const report = await scanDomain("example.com", requester({ [skillsPath]: fixture }));
    expect(findCheck(report, "agentSkills")).toMatchObject({ points: 0, status });
  });
});

describe("bounded alternate discovery", () => {
  it.each([
    403, 402,
  ])("preserves a primary MCP HTTP %s observation after a secondary 404", async (status) => {
    const report = await scanDomain(
      "example.com",
      requester({
        "/.well-known/ai-catalog.json": catalog("https://example.com/primary-card.json"),
        "/primary-card.json": {
          body: "Blocked",
          status,
          headers:
            status === 402
              ? {
                  "payment-required": Buffer.from(JSON.stringify(paymentRequired)).toString(
                    "base64",
                  ),
                }
              : {},
        },
        "/.well-known/mcp/catalog.json": catalog("https://example.com/secondary-card.json"),
      }),
    );
    const checks = report.blocks.flatMap((b) => b.checks);
    expect(checks.find((c) => c.id === "mcp")).toMatchObject({
      status: "not-evaluable",
      url: "https://example.com/primary-card.json",
    });
    expect(checks.find((c) => c.id === "payments")?.points).toBe(status === 402 ? 6 : 0);
    if (status === 402)
      expect(checks.find((c) => c.id === "payments")?.url).toBe(
        "https://example.com/primary-card.json",
      );
  });
  it("still awards and links a valid secondary catalog card after a primary denial", async () => {
    const report = await scanDomain(
      "example.com",
      requester({
        "/.well-known/ai-catalog.json": catalog("https://example.com/primary-card.json"),
        "/primary-card.json": { body: "Forbidden", status: 403 },
        "/.well-known/mcp/catalog.json": catalog("https://example.com/secondary-card.json"),
        "/secondary-card.json": {
          body: JSON.stringify(remoteCard),
        },
      }),
    );
    expect(report.blocks.flatMap((b) => b.checks).find((c) => c.id === "mcp")).toMatchObject({
      points: 8,
      status: "pass",
      url: "https://example.com/secondary-card.json",
    });
  });
  it("tries static Markdown after an error response mislabeled text/markdown", async () => {
    const request = requester({
      "/|text/markdown": { body: "Not found", type: "text/markdown", status: 404 },
      "/index.md": {
        body: "# Public fixture\n\nA meaningful static Markdown document for agents.",
        type: "text/markdown",
      },
    });
    const report = await scanDomain("example.com", request);
    expect(findCheck(report, "markdown")).toMatchObject({
      points: 5,
      status: "partial",
      url: "https://example.com/index.md",
    });
    expect(request).not.toHaveBeenCalledWith(
      "https://example.com/llms-full.txt",
      expect.anything(),
    );
  });
  it("tries llms-full.txt when neither the negotiated response nor index.md qualifies", async () => {
    const report = await scanDomain(
      "example.com",
      requester({ "/llms-full.txt": { body: markdownBody, type: "text/plain" } }),
    );
    expect(findCheck(report, "markdown")).toMatchObject({
      points: 5,
      status: "partial",
      url: "https://example.com/llms-full.txt",
    });
  });
  it("distinguishes a failed llms-full.txt probe from a budget skip", async () => {
    const request = requester({ "/llms-full.txt": { body: "Unavailable", status: 503 } });
    const report = await scanDomain("example.com", request);
    expect(request).toHaveBeenCalledWith("https://example.com/llms-full.txt", "*/*");
    const markdown = findCheck(report, "markdown");
    expect(markdown?.status).toBe("not-evaluable");
    expect(markdown?.evidence).toContain("/llms-full.txt (HTTP 503");
    expect(markdown?.evidence).not.toContain("The scan limit prevented");
  });
  it("tries a declared sitemap after an HTML soft 404 at the default path", async () => {
    const report = await scanDomain(
      "example.com",
      requester({
        "/sitemap.xml": { body: "<html>Not found</html>", type: "text/html" },
        "/robots.txt": {
          body: "User-agent: *\nSitemap: https://example.com/declared.xml",
          type: "text/plain",
        },
        "/declared.xml": {
          body: "<urlset><url><loc>https://example.com/</loc></url></urlset>",
          type: "application/xml",
        },
      }),
    );
    expect(report.blocks.flatMap((b) => b.checks).find((c) => c.id === "sitemap")?.points).toBe(5);
    expect(report.blocks.flatMap((b) => b.checks).find((c) => c.id === "sitemap")?.url).toBe(
      "https://example.com/declared.xml",
    );
  });
  it("tries OAuth and legacy A2A alternatives after JSON error responses", async () => {
    const report = await scanDomain(
      "example.com",
      requester({
        "/.well-known/oauth-protected-resource": { body: '{"error":"not_found"}', status: 404 },
        "/.well-known/oauth-authorization-server": { body: '{"issuer":"https://example.com"}' },
        "/.well-known/agent-card.json": { body: '{"error":"not_found"}', status: 404 },
        "/.well-known/agent.json": { body: generateFiles(exampleReport)[2].content },
      }),
    );
    expect(report.blocks.flatMap((b) => b.checks).find((c) => c.id === "oauth")?.points).toBe(7);
    expect(report.blocks.flatMap((b) => b.checks).find((c) => c.id === "oauth")?.url).toBe(
      "https://example.com/.well-known/oauth-authorization-server",
    );
    expect(report.blocks.flatMap((b) => b.checks).find((c) => c.id === "a2a")?.points).toBe(4); // Legacy path retains the published partial-credit rubric.
    expect(report.blocks.flatMap((b) => b.checks).find((c) => c.id === "a2a")?.url).toBe(
      "https://example.com/.well-known/agent.json",
    );
  });
  it("tries well-known MCP cards after a stale catalog link", async () => {
    const report = await scanDomain(
      "example.com",
      requester({
        "/.well-known/ai-catalog.json": catalog("https://example.com/stale-card.json"),
        "/.well-known/mcp/server-card.json": {
          body: JSON.stringify(remoteCard),
        },
      }),
    );
    expect(report.blocks.flatMap((b) => b.checks).find((c) => c.id === "mcp")?.points).toBe(8);
    expect(report.blocks.flatMap((b) => b.checks).find((c) => c.id === "mcp")?.url).toBe(
      "https://example.com/.well-known/mcp/server-card.json",
    );
    expect(report.requests).toBeLessThanOrEqual(24);
  });
  it("keeps the fixed MCP card probes ahead of added discovery at the request cap", async () => {
    const catalogWithA2a = (name: string): Fixture => {
      const mcp = catalog(`/${name}-mcp.json`);
      const value = JSON.parse(mcp.body);
      value.entries.push({
        identifier: "urn:air:example.com:a2a:fixture",
        type: "application/a2a-agent-card+json",
        url: `/${name}-a2a.json`,
      });
      return { body: JSON.stringify(value) };
    };
    const path = "/.well-known/mcp-server-card";
    const request = requester({
      "/": {
        body: '<link rel="ai-catalog" href="/advertised.json"><link rel="describedby" href="/docs/llms.txt"><link rel="service-desc" href="/openapi.json"><a href="/pricing">Pricing</a>',
        type: "text/html",
      },
      "/robots.txt": {
        body: "User-agent: *\nSitemap: https://example.com/fallback.xml",
        type: "text/plain",
      },
      "/.well-known/ai-catalog.json": catalogWithA2a("default"),
      "/advertised.json": catalogWithA2a("advertised"),
      [path]: { body: JSON.stringify(remoteCard) },
      "/llms-full.txt": { body: markdownBody, type: "text/plain" },
    });
    const report = await scanDomain("example.com", request);
    expect(report.blocks.flatMap((b) => b.checks).find((c) => c.id === "mcp")).toMatchObject({
      points: 8,
      status: "pass",
      url: `https://example.com${path}`,
    });
    expect(report.requests).toBe(MAX_REQUESTS);
    expect(request).not.toHaveBeenCalledWith(
      "https://example.com/llms-full.txt",
      expect.anything(),
    );
    expect(findCheck(report, "markdown")).toMatchObject({
      points: 0,
      status: "not-evaluable",
      evidence:
        "No clean Markdown found in the responses we could evaluate. The scan limit prevented checking /llms-full.txt.",
    });
  });
  it("keeps the report when a secondary MCP catalog has a malformed URL", async () => {
    const request = requester({ "/.well-known/mcp/catalog.json": catalog("https://[") });
    const report = await scanDomain("example.com", request);
    expect(report.domain).toBe("example.com");
    expect(report.blocks).toHaveLength(4);
    expect(report.requests).toBeLessThanOrEqual(24);
    expect(request.mock.calls.every(([url]) => url.startsWith("https://example.com/"))).toBe(true);
  });
});
