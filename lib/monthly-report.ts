import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { type Reason, type Signal, type SignalRow, signalIds } from "./benchmark-edition";
import { type ScoreBandId, SITE_URL } from "./types";

export type MonthlyCategory = "ai" | "devtools";
export type MonthlyDomainEntry = {
  domain: string;
  category: MonthlyCategory;
  effectiveOrigin: string | null;
  score: number | null;
  band: ScoreBandId | null;
  reason: Reason | null;
  wireRequests: number;
  signals: Record<Signal, Pick<SignalRow, "status" | "reason" | "presence" | "structuralValidity">>;
};

export type MonthlySignalSummary = {
  signal: Signal;
  valid: number;
  evaluable: number;
  planned: number;
  adoption: number | null;
};

export type MonthlyReportSnapshot = {
  schemaVersion: 1;
  edition: string;
  startedAt: string;
  finishedAt: string;
  rubricVersion: number;
  config: {
    maxRequestsPerDomain: number;
    maxConcurrentRequests: number;
    requestTimeoutMs: number;
    networkBudgetMs: number;
    maxResponseBytes: number;
    betweenDomainDelayMs: number;
  };
  domains: MonthlyDomainEntry[];
  signals: MonthlySignalSummary[];
};

export const editionPattern = /^\d{4}-(0[1-9]|1[0-2])$/;

export async function readMonthlyEditions(
  directory = path.join(process.cwd(), "public", "benchmarks"),
) {
  const entries = await readdir(/* turbopackIgnore: true */ directory, {
    withFileTypes: true,
  }).catch((error) => {
    if (error.code === "ENOENT") return [];
    throw error;
  });
  const editions = entries
    .filter((entry) => entry.isDirectory() && editionPattern.test(entry.name))
    .map(({ name }) => name)
    .sort()
    .reverse();
  const published = await Promise.all(
    editions.map(async (edition) => {
      const content = await readFile(path.join(directory, edition, "report.json"), "utf8").catch(
        (error) => {
          if (error.code === "ENOENT") return null;
          throw error;
        },
      );
      if (content === null) return null;
      const snapshot: MonthlyReportSnapshot = JSON.parse(content);
      if (snapshot?.schemaVersion !== 1 || snapshot.edition !== edition)
        throw new Error(`Invalid monthly report edition: ${edition}`);
      return { snapshot, bytes: Buffer.byteLength(content) };
    }),
  );
  return published.filter((entry) => entry !== null);
}

export function summarizeMonthlySignals(domains: MonthlyDomainEntry[]): MonthlySignalSummary[] {
  return signalIds.map((signal) => {
    let valid = 0;
    let evaluable = 0;
    for (const domain of domains) {
      const { status } = domain.signals[signal];
      if (status !== "not-evaluable") evaluable++;
      if (status === "pass") valid++;
    }
    return {
      signal,
      valid,
      evaluable,
      planned: domains.length,
      adoption: evaluable ? valid / evaluable : null,
    };
  });
}

const monthFormat = new Intl.DateTimeFormat("en", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
export const scanDateFormat = new Intl.DateTimeFormat("en", { dateStyle: "long", timeZone: "UTC" });

export function formatEdition(edition: string) {
  return monthFormat.format(new Date(`${edition}-01T00:00:00Z`));
}

export function monthlyCitation({ edition, startedAt, rubricVersion }: MonthlyReportSnapshot) {
  return `Ready for Agents. Agent Readiness Report: ${formatEdition(edition)}. Scan started ${scanDateFormat.format(new Date(startedAt))} UTC. Rubric v${rubricVersion}. ${SITE_URL}/benchmarks/${edition}`;
}
