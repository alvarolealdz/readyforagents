import { describe, expect, it, vi } from "vitest";
import { exampleReport } from "../lib/example";
import { generateFiles } from "../lib/generators";
import { MAX_REQUESTS, scanDomain } from "../lib/scanner";
import type { Probe } from "../lib/types";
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
      points: 10,
      status: "pass",
      url: "https://example.com/secondary-card.json",
    });
  });
  it("tries static Markdown after an error response mislabeled text/markdown", async () => {
    const report = await scanDomain(
      "example.com",
      requester({
        "/|text/markdown": { body: "Not found", type: "text/markdown", status: 404 },
        "/index.md": {
          body: "# Public fixture\n\nA meaningful static Markdown document for agents.",
          type: "text/markdown",
        },
      }),
    );
    expect(report.blocks.flatMap((b) => b.checks).find((c) => c.id === "markdown")?.points).toBe(9);
    expect(report.blocks.flatMap((b) => b.checks).find((c) => c.id === "markdown")?.url).toBe(
      "https://example.com/index.md",
    );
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
    expect(report.blocks.flatMap((b) => b.checks).find((c) => c.id === "mcp")?.points).toBe(10);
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
    const report = await scanDomain(
      "example.com",
      requester({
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
      }),
    );
    expect(report.blocks.flatMap((b) => b.checks).find((c) => c.id === "mcp")).toMatchObject({
      points: 10,
      status: "pass",
      url: `https://example.com${path}`,
    });
    expect(report.requests).toBe(MAX_REQUESTS);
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
