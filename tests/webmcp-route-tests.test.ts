import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { TestCase, TestResult } from "@playwright/test/reporter";
import { describe, expect, it } from "vitest";
import {
  attachmentName,
  diffSnapshots,
  formatDiff,
  type Json,
  type RouteSnapshot,
} from "../packages/webmcp-route-tests/model";
import WebMcpReporter from "../packages/webmcp-route-tests/reporter";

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

it("keeps repeated checkpoints separate and reports only the final retry", async () => {
  const outputDir = mkdtempSync(join(tmpdir(), "webmcp-reporter-"));
  try {
    const reporter = new WebMcpReporter({ outputDir });
    const testCase = (repeatEachIndex: number, title = ["navigation"]) =>
      ({
        id: JSON.stringify([repeatEachIndex, title]),
        repeatEachIndex,
        titlePath: () => ["", "", "routes.pw.ts", ...title],
      }) as TestCase;
    const attempt = (tool: string, retry: number) =>
      ({
        retry,
        attachments: [
          {
            name: attachmentName,
            body: Buffer.from(JSON.stringify(route("/", { [tool]: null }))),
          },
        ],
      }) as TestResult;

    reporter.onTestEnd(testCase(0), attempt("failed_attempt", 0));
    reporter.onTestEnd(testCase(0), attempt("final_attempt", 1));
    reporter.onTestEnd(testCase(1), attempt("second_repeat", 0));
    reporter.onTestEnd(testCase(0, ["navigation", "repeat #2"]), attempt("titled_repeat", 0));

    expect(await reporter.onEnd()).toBeUndefined();
    const report = JSON.parse(readFileSync(join(outputDir, "snapshot.json"), "utf8"));
    expect(report.snapshots).toEqual([
      {
        ...route("/", { titled_repeat: null }),
        test: ["repeat #1", "", "routes.pw.ts", "navigation", "repeat #2"],
      },
      {
        ...route("/", { final_attempt: null }),
        test: ["repeat #1", "", "routes.pw.ts", "navigation"],
      },
      {
        ...route("/", { second_repeat: null }),
        test: ["repeat #2", "", "routes.pw.ts", "navigation"],
      },
    ]);
  } finally {
    rmSync(outputDir, { recursive: true, force: true });
  }
});
