import { describe, expect, it, vi } from "vitest";
import { scanDomain } from "../lib/scanner";
import type { Probe } from "../lib/types";

type Fixture = { body: string; status?: number; type?: string };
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
      headers: { "content-type": fixture.type ?? "application/json" },
    };
  });
}
const catalog = (url: string): Fixture => ({
  body: JSON.stringify({ entries: [{ type: "application/mcp-server-card+json", url }] }),
});
describe("bounded alternate discovery", () => {
  it("keeps the report when a secondary MCP catalog has a malformed URL", async () => {
    const request = requester({ "/.well-known/mcp/catalog.json": catalog("https://[") });
    const report = await scanDomain("example.com", request);
    expect(report.domain).toBe("example.com");
    expect(report.blocks).toHaveLength(4);
    expect(report.requests).toBeLessThanOrEqual(24);
    expect(request.mock.calls.every(([url]) => url.startsWith("https://example.com/"))).toBe(true);
  });
});
