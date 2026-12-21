import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Reporter, TestCase, TestResult } from "@playwright/test/reporter";
import {
  attachmentName,
  chromeVersion,
  diffSnapshots,
  formatDiff,
  type RouteSnapshot,
  routeKey,
  type Snapshot,
  sortSnapshots,
} from "./model";

type Options = { outputDir?: string; baseline?: string };
type Report = { version: 1; chrome: string; snapshots: RouteSnapshot[] };

export default class WebMcpReporter implements Reporter {
  private results = new Map<string, RouteSnapshot[]>();

  constructor(private options: Options = {}) {}

  onTestEnd(test: TestCase, result: TestResult) {
    const title = test.titlePath().slice(1);
    if (test.repeatEachIndex > 0) title.push(`repeat #${test.repeatEachIndex + 1}`);
    const snapshots = result.attachments
      .filter((attachment) => attachment.name === attachmentName && attachment.body)
      .map(
        (attachment): RouteSnapshot => ({
          ...(JSON.parse(attachment.body?.toString("utf8") ?? "") as Snapshot),
          test: title,
        }),
      );
    this.results.set(test.id, snapshots);
  }

  async onEnd() {
    const snapshots = sortSnapshots([...this.results.values()].flat());
    if (!snapshots.length || new Set(snapshots.map(routeKey)).size !== snapshots.length) {
      console.error(
        "WebMCP Route Tests: expected at least one capture and unique checkpoints per test and route.",
      );
      return { status: "failed" as const };
    }
    const output = this.options.outputDir ?? "test-results/webmcp";
    mkdirSync(output, { recursive: true });
    const report: Report = { version: 1, chrome: chromeVersion, snapshots };
    try {
      const baseline = this.options.baseline
        ? (JSON.parse(readFileSync(this.options.baseline, "utf8")) as Report)
        : null;
      if (
        baseline &&
        (baseline.version !== report.version ||
          baseline.chrome !== report.chrome ||
          !Array.isArray(baseline.snapshots) ||
          !baseline.snapshots.length ||
          new Set(baseline.snapshots.map(routeKey)).size !== baseline.snapshots.length)
      ) {
        throw new Error(
          "Expected a version 1 WebMCP report from the same pinned Chrome, with unique snapshots.",
        );
      }
      writeFileSync(join(output, "snapshot.json"), `${JSON.stringify(report, null, 2)}\n`);
      const changes = diffSnapshots(baseline?.snapshots ?? snapshots, snapshots).filter(
        (change) => baseline || change.kind !== "unavailable" || change.side === "after",
      );
      if (baseline || changes.length) {
        const diff = formatDiff(changes);
        writeFileSync(join(output, "diff.json"), `${JSON.stringify(changes, null, 2)}\n`);
        writeFileSync(join(output, "diff.txt"), `${diff}\n`);
        console.log(diff);
      }
      if (changes.some(({ kind }) => kind !== "tool-added" && kind !== "route-added")) {
        return { status: "failed" as const };
      }
    } catch (error) {
      console.error(`WebMCP Route Tests: ${error instanceof Error ? error.message : error}`);
      return { status: "failed" as const };
    }
  }
}
