import { describe, expect, it } from "vitest";
import { exampleObservations, exampleProbe, exampleReport } from "../lib/example";
import { generateFiles } from "../lib/generators";
import { scanDomain } from "../lib/scanner";
import { analyze, type Observations } from "../lib/scanner/analyze";
import { catalogCardEntries } from "../lib/scanner/declarations";
import { paymentRequired, remoteCard } from "./fixtures";

const check = (p: Observations, id: string) =>
  analyze("example.com", p)
    .blocks.flatMap((b) => b.checks)
    .find((c) => c.id === id);
const jsonProbe = (path: string, value: unknown) =>
  exampleProbe(path, JSON.stringify(value), "application/json");
const entry = (data: unknown) => ({
  identifier: "urn:air:example.com:mcp:fixture",
  type: "application/mcp-server-card+json",
  data,
});
const paidProbe = (value: unknown) => ({
  ...exampleProbe("/protected", "Payment required"),
  status: 402,
  headers: { "payment-required": Buffer.from(JSON.stringify(value)).toString("base64") },
});

describe("remote MCP declarations, never installable packages", () => {
  const { remotes: _remotes, ...identity } = remoteCard;
  const packagesOnly = {
    ...identity,
    packages: [{ registryType: "npm", identifier: "fixture-only" }],
  };
  it.each([
    "inline",
    "fetched",
  ])("rejects a package-only %s card and accepts a remote declaration", (location) => {
    const probes = (card: unknown): Observations =>
      location === "inline"
        ? {
            aiCatalog: jsonProbe("/.well-known/ai-catalog.json", {
              specVersion: "1.0",
              entries: [entry(card)],
            }),
          }
        : { linkedMcpCard: jsonProbe("/mcp/server-card", card) };
    expect(check(probes(packagesOnly), "mcp")?.points).toBe(0);
    expect(check(probes(remoteCard), "mcp")?.points).toBe(10);
  });
  it.each([
    { ...remoteCard, remotes: [{}] },
    { ...remoteCard, remotes: [{ type: "streamable-http" }] },
    { ...remoteCard, remotes: [{ type: "stdio", url: "https://example.com/mcp" }] },
    { ...remoteCard, remotes: [{ type: "sse", url: "not-a-url" }] },
    { ...remoteCard, remotes: [{ type: { toString: null }, url: "https://example.com/mcp" }] },
    { ...remoteCard, $schema: undefined },
    { ...remoteCard, description: "" },
  ])("does not award points for an incomplete or unrecognized remote card", (card) => {
    expect(check({ mcpCard: jsonProbe("/card", card) }, "mcp")?.points).toBe(0);
  });
  it("requires an entry identifier and exactly one of url/data", () => {
    const good = entry(remoteCard);
    expect(catalogCardEntries({ entries: [good] }, "mcp")).toHaveLength(1);
    expect(catalogCardEntries({ entries: [{ ...good, identifier: "" }] }, "mcp")).toHaveLength(0);
    expect(
      catalogCardEntries({ entries: [{ ...good, url: "https://example.com/card" }] }, "mcp"),
    ).toHaveLength(0);
  });
});

describe("x402 v2 wire evidence, separate from unscored domain discovery", () => {
  it.each([
    { x402Version: 2, accepts: [{}] },
    { ...paymentRequired, resource: undefined },
    { ...paymentRequired, resource: { url: "not-a-url" } },
    { ...paymentRequired, x402Version: 1 },
    { ...paymentRequired, accepts: [] },
    ...["scheme", "network", "amount", "asset", "payTo", "maxTimeoutSeconds"].map((field) => ({
      ...paymentRequired,
      accepts: [{ ...paymentRequired.accepts[0], [field]: undefined }],
    })),
    { ...paymentRequired, accepts: [{ ...paymentRequired.accepts[0], amount: 1000 }] },
    { ...paymentRequired, accepts: [{ ...paymentRequired.accepts[0], network: "not-caip2" }] },
    { ...paymentRequired, accepts: [{ ...paymentRequired.accepts[0], maxTimeoutSeconds: "60" }] },
    { ...paymentRequired, accepts: [paymentRequired.accepts[0], {}] },
  ])("does not score incomplete or wrongly typed payment requirements", (value) => {
    expect(check({ paid: paidProbe(value) }, "payments")?.points).toBe(0);
  });
  it("awards six only for structural v2 requirements on an HTTP 402", () => {
    expect(check({ paid: paidProbe(paymentRequired) }, "payments")).toMatchObject({
      points: 6,
      url: "https://example.com/protected",
    });
    expect(
      check({ paid: { ...paidProbe(paymentRequired), status: 200 } }, "payments")?.points,
    ).toBe(0);
  });
  it.each([
    { x402Version: 2, resources: [{ url: "https://example.com/data" }] },
    { kind: "resource-server", x402Version: 2 },
    paymentRequired,
  ])("keeps well-known JSON metadata unscored regardless of its shape", (value) => {
    const p = { x402: jsonProbe("/.well-known/x402", value) };
    expect(check(p, "payments")?.points).toBe(0);
    expect(analyze("example.com", p).unscoredSignals[0]).toMatchObject({
      url: "https://example.com/.well-known/x402",
      source: "https://datatracker.ietf.org/doc/html/draft-hawkins-x402-dns-discovery-03#section-4",
    });
    expect(analyze("example.com", p).unscoredSignals[0].evidence).toContain("No points awarded");
  });
  it("can inspect received 402 headers even when the protected body is unreadable", () => {
    expect(check({ paid: paidProbe({ x402Version: 2 }) }, "payments")?.status).toBe("fail");
    expect(
      check({ paid: { ...paidProbe(paymentRequired), status: 0, error: "Timed out" } }, "payments")
        ?.status,
    ).toBe("not-evaluable");
  });
});

describe("A2A 1.0 interfaces and honest draft metadata", () => {
  const card = JSON.parse(generateFiles(exampleReport)[2].content);
  const withInterface = (url: string, protocolBinding: unknown, protocolVersion = "1.0") => ({
    a2a: jsonProbe("/.well-known/agent-card.json", {
      ...card,
      supportedInterfaces: [{ url, protocolBinding, protocolVersion }],
    }),
  });
  it.each([
    ["https://example.com/a2a", "JSONRPC"],
    ["https://example.com/a2a", "HTTP+JSON"],
    ["example.com:443", "GRPC"],
  ])("recognizes the %s %s address shape without contacting it", (url, binding) => {
    expect(check(withInterface(url, binding), "a2a")?.points).toBe(8);
  });
  it.each([
    ["https://example.com/a2a", "JSONRPC", "9.9"],
    ["example.com:443", "JSONRPC", "1.0"],
    ["example.com", "GRPC", "1.0"],
    ["example.com:65536", "GRPC", "1.0"],
    ["https://example.com/a2a", "CUSTOM", "1.0"],
    ["https://example.com/a2a", { toString: null }, "1.0"],
  ])("scopes unrecognized interfaces to partial credit", (url, binding, version) => {
    expect(check(withInterface(url, binding, version), "a2a")?.points).toBe(4);
  });
  it("discloses an unreadable primary source beside a partial fallback", () => {
    const p = exampleObservations();
    p.pricing = { ...p.pricing, status: 403 };
    const result = check(p, "pricing");
    expect(result).toMatchObject({ points: 4, status: "partial", url: p.pricingPage.url });
    expect(result?.evidence).toContain("https://example.com/pricing.md (HTTP 403");
    expect(result?.evidence).toContain("Could not evaluate");
  });
  it("keeps unknown release and pricing source as placeholders and retains a nonempty H1", () => {
    const report = {
      ...exampleReport,
      metadata: { ...exampleReport.metadata, name: "<>[]`", links: [] },
    };
    const files = generateFiles(report);
    expect(files[0].content).toMatch(/^# example.com\n/);
    expect(JSON.parse(files[2].content).version).toBe("TODO: actual agent release version");
    expect(files[1].content).toContain("Source: TODO: add the URL");
    expect(files[1].content).toContain(`Source scan date (UTC): ${report.scannedAt.slice(0, 10)}`);
  });
});

it.each([
  "application/linkset+json",
  "application/json",
])("recognizes a strict %s API catalog within the existing request budget", async (contentType) => {
  let catalogRequests = 0;
  const report = await scanDomain("example.com", async (url, accept) => {
    const absent = { url, status: 404, body: "", headers: {} };
    if (new URL(url).pathname !== "/.well-known/api-catalog") return absent;
    catalogRequests++;
    const acceptedTypes = accept?.split(",").map((value) => value.split(";")[0].trim());
    if (!acceptedTypes?.includes(contentType)) return { ...absent, status: 406 };
    return {
      url,
      status: 200,
      headers: { "content-type": contentType },
      body: JSON.stringify({ linkset: [{ anchor: "https://example.com/" }] }),
    };
  });
  expect(
    report.blocks.flatMap((block) => block.checks).find((item) => item.id === "api")?.points,
  ).toBe(4);
  expect(catalogRequests).toBe(1);
  expect(report.requests).toBeLessThanOrEqual(24);
});
