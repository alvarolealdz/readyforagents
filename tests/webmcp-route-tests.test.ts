import { describe, expect, it } from "vitest";
import {
  diffSnapshots,
  formatDiff,
  type Json,
  type RouteSnapshot,
} from "../packages/webmcp-route-tests/model";

const route = (path: string, tools: Record<string, Json>): RouteSnapshot => ({
  test: ["", "routes.pw.ts", "navigation"],
  route: path,
  checkpoint: "ready",
  status: "ok",
  tools: Object.entries(tools).map(([name, inputSchema]) => ({ name, inputSchema })),
});

describe("WebMCP route diffs", () => {
  it("compares like-for-like checkpoints and canonicalizes object keys", () => {
    const first = route("/", { browse: { type: "object", properties: {} }, onlyHome: null });
    const second = route("/results", { details: null });
    expect(
      diffSnapshots(
        [first, second],
        [second, route("/", { onlyHome: null, browse: { properties: {}, type: "object" } })],
      ),
    ).toEqual([]);
  });

  it("reports missing routes and tools and shows schemas before and after", () => {
    const changes = diffSnapshots(
      [route("/", {}), route("/results", { details: { required: ["q"] }, missing: null })],
      [route("/new", {}), route("/results", { details: { required: [] }, added: null })],
    );
    expect(changes.map(({ kind }) => kind)).toEqual([
      "route-removed",
      "route-added",
      "tool-added",
      "schema-changed",
      "tool-removed",
    ]);
    expect(formatDiff(changes)).toContain(
      '~ /results [ready; routes.pw.ts › navigation] details\n  before: {"required":["q"]}\n  after:  {"required":[]}',
    );
  });

  it("does not report tools as removed when browser support or registration is uncertain", () => {
    const before = route("/", { browse: null });
    for (const status of ["removed-api", "unsupported", "error"] as const) {
      const changes = diffSnapshots([before], [{ ...before, status, reason: "unavailable" }]);
      expect(changes).toEqual([
        expect.objectContaining({ kind: "unavailable", side: "after", status }),
      ]);
    }
    expect(diffSnapshots([before], [route("/", {})])).toEqual([
      expect.objectContaining({ kind: "tool-removed", tool: "browse" }),
    ]);
  });
});
