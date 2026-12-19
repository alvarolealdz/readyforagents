import { normalizeDomain } from "./domain";
import { scanDomain } from "./scanner";
import type { ReportStore } from "./store";
import type { Report } from "./types";

export class ScanError extends Error {
  constructor(
    message: string,
    public status: number,
    public retryAfter = 0,
  ) {
    super(message);
  }
}
export async function runScan(
  input: string,
  ip: string,
  store: ReportStore,
  scanner = scanDomain,
): Promise<{ report: Report; cached: boolean }> {
  let domain: string;
  try {
    domain = normalizeDomain(input);
  } catch (error) {
    throw new ScanError((error as Error).message, 400);
  }
  const reservation = await store.reserve(domain, ip);
  if (reservation === "cached") {
    const report = await store.get(domain);
    if (report) return { report, cached: true };
    throw new ScanError("This report is being updated. Try again shortly.", 409, 10);
  }
  if (reservation === "busy")
    throw new ScanError(
      "A scan of this domain is already running. Try again in a few seconds.",
      409,
      10,
    );
  if (reservation === "limited")
    throw new ScanError(
      "The free scan limit has been reached. Existing reports remain available; try again later.",
      429,
      3600,
    );
  try {
    const report = await scanner(domain);
    await store.save(report);
    return { report, cached: false };
  } catch (error) {
    await store.unlock(domain).catch(() => {});
    throw new ScanError(
      error instanceof Error ? error.message : "The scan could not be completed. Try again later.",
      422,
    );
  }
}
