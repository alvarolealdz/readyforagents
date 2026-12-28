import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE, GET, POST } from "../app/mcp/route";
import { scanDomain } from "../lib/scanner";
import type { Report } from "../lib/types";

vi.mock("../lib/scanner", () => ({ scanDomain: vi.fn() }));

const report = (domain: string): Report => ({
  version: 1,
  domain,
  origin: `https://${domain}`,
  scannedAt: new Date().toISOString(),
  nextScanAt: new Date(Date.now() + 600_000).toISOString(),
  score: 7,
  band: "Low",
  blocks: [
    {
      id: "discovery",
      label: "Discovery",
      description: "",
      checks: [
        {
          id: "robots",
          label: "robots.txt",
          points: 7,
          max: 10,
          status: "partial",
          evidence: "UNTRUSTED evidence",
          fix: "",
          source: "https://www.rfc-editor.org/rfc/rfc9309",
        },
      ],
    },
  ],
  metadata: { name: "UNTRUSTED name", description: "", links: [], pricingExcerpt: "" },
  requests: 1,
  durationMs: 1,
  coverage: "",
  unscoredSignals: [],
});

const routes: Record<string, (request: Request) => Promise<Response>> = { DELETE, GET, POST };
async function connect(mode: "legacy" | "auto") {
  const client = new Client({ name: "test", version: "1.0.0" }, { versionNegotiation: { mode } });
  await client.connect(
    new StreamableHTTPClientTransport(new URL("https://readyforagents.dev/mcp"), {
      fetch: (url, init) => {
        const request = new Request(url, init);
        return routes[request.method](request);
      },
    }),
  );
  return client;
}

beforeEach(() => vi.mocked(scanDomain).mockImplementation(async (domain) => report(domain)));

describe("MCP scan_site", () => {
  it.each(["legacy", "auto"] as const)("serves %s clients with the report link", async (mode) => {
    const client = await connect(mode);
    expect((await client.listTools()).tools.map((tool) => tool.name)).toEqual(["scan_site"]);
    const domain = `${mode}.mcp-tool.dev`;
    const result = await client.callTool({ name: "scan_site", arguments: { domain } });
    expect(result.structuredContent).toMatchObject({
      domain,
      score: 7,
      cached: false,
      reportUrl: `https://readyforagents.dev/report/${domain}`,
      blocks: [{ label: "Discovery", score: 7, max: 10 }],
    });
    expect(JSON.stringify(result)).not.toContain("UNTRUSTED");
    const again = await client.callTool({ name: "scan_site", arguments: { domain } });
    expect(again.structuredContent).toMatchObject({ cached: true });
    expect(scanDomain).toHaveBeenCalledTimes(1);
    await client.close();
  });

  it("runs one scan for a legacy batch POST", async () => {
    const response = await POST(
      new Request("https://readyforagents.dev/mcp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
        },
        body: JSON.stringify(
          ["one.batch-tool.dev", "two.batch-tool.dev"].map((domain, id) => ({
            jsonrpc: "2.0",
            id,
            method: "tools/call",
            params: { name: "scan_site", arguments: { domain } },
          })),
        ),
      }),
    );
    const body = await response.text();
    expect(body.match(/Only one scan_site call is allowed per HTTP request\./g)).toHaveLength(1);
    expect(body).toContain("https://readyforagents.dev/report/one.batch-tool.dev");
    expect(scanDomain).toHaveBeenCalledTimes(1);
  });

  it("reports invalid domains as tool errors without scanning", async () => {
    const client = await connect("auto");
    const result = await client.callTool({
      name: "scan_site",
      arguments: { domain: "127.0.0.1" },
    });
    expect(result.isError).toBe(true);
    expect(scanDomain).not.toHaveBeenCalled();
    await client.close();
  });

  it("rejects cross-origin browsers, oversized bodies and GET streams", async () => {
    const url = "https://readyforagents.dev/mcp";
    const headers = {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    };
    const crossOrigin = await POST(
      new Request(url, {
        method: "POST",
        headers: { ...headers, origin: "https://attacker.dev" },
        body: "{}",
      }),
    );
    expect(crossOrigin.status).toBe(403);
    const large = await POST(
      new Request(url, { method: "POST", headers, body: " ".repeat(20_000) }),
    );
    expect(large.status).toBe(413);
    const stream = await GET(new Request(url, { headers: { Accept: "text/event-stream" } }));
    expect(stream.status).toBe(405);
    expect(stream.headers.get("cache-control")).toBe("no-store");
  });
});
