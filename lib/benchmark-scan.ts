import robotsParser from "robots-parser";
import { type DomainResult, type Reason, signalIds } from "./benchmark-edition";
import type { PanelRow } from "./benchmark-panel";
import { scanDomain } from "./scanner";
import { botChallenge, isRobotsText, type Observations } from "./scanner/analyze";
import { SCANNER_USER_AGENT } from "./scanner/network";
import type { Probe, Report, Requester } from "./types";

const botName = SCANNER_USER_AGENT.split("/")[0];

function failure(detail: string): Reason {
  if (/benchmark robots policy/i.test(detail)) return "robots-policy";
  if (/bot challenge/i.test(detail)) return "bot-challenge";
  if (/timed out|timeout/i.test(detail)) return "timeout";
  if (/HTTP (401|403|429)\b/.test(detail)) return "access-denied";
  if (/HTTP [45]\d\d\b/.test(detail)) return "http-error";
  if (/budget|scan limit prevented|not requested/i.test(detail)) return "scan-budget";
  if (/ENOTFOUND|EAI_AGAIN|ECONN|TLS|certificate|network destination|redirect limit/i.test(detail))
    return "network-error";
  return "unreadable-response";
}

function homepageFailure(
  home?: Probe,
  robots?: (origin: string) => Probe | undefined,
): Reason | null {
  if (botChallenge(home)) return "bot-challenge";
  if (home?.policyDeniedAt) {
    const policy = robots?.(home.policyDeniedAt);
    if (botChallenge(policy)) return "bot-challenge";
    if (policy?.error) return failure(policy.error);
    if (policy && policy.status >= 400 && ![404, 410].includes(policy.status))
      return failure(`HTTP ${policy.status}`);
    return "robots-policy";
  }
  if (!home || home.status === 0) return failure(home?.error ?? "Network destination not reached");
  if (home.status === 200) return null;
  return failure(`HTTP ${home.status}`);
}

function domainResult<T extends { domain: string }>(
  entry: T,
  report: Report | undefined,
  observations: Observations,
  wireRequests: number,
  robots?: (origin: string) => Probe | undefined,
) {
  const home = observations.home;
  const origin = home && home.status > 0 ? new URL(home.url).origin : null;
  const unavailable = homepageFailure(home, robots);
  const checks = new Map(report?.blocks.flatMap((block) => block.checks).map((c) => [c.id, c]));
  const rows = signalIds.map((signal) => {
    const check = checks.get(signal);
    if (!check && !unavailable) throw new Error(`Rubric check missing: ${signal}`);
    const status = unavailable || !check ? "not-evaluable" : check.status;
    const reason =
      unavailable ??
      (status === "pass"
        ? "criteria-met"
        : status === "partial"
          ? "partial-match"
          : check?.unscoredReason
            ? "legacy-card"
            : status === "fail"
              ? "not-detected"
              : failure(check?.evidence ?? ""));
    return {
      ...entry,
      effectiveOrigin: origin,
      signal,
      status,
      reason,
      presence:
        reason === "legacy-card" ? true : status === "not-evaluable" ? null : status !== "fail",
      structuralValidity: status === "not-evaluable" ? null : status === "pass",
    };
  });
  return { rows, wireRequests, reason: unavailable };
}

export function toDomainResult(
  entry: PanelRow,
  report: Report | undefined,
  observations: Observations,
  wireRequests: number,
  robots?: (origin: string) => Probe | undefined,
): DomainResult {
  return domainResult(entry, report, observations, wireRequests, robots);
}

export function robotsPolicy() {
  const robots = new Map<string, Promise<Probe>>();
  const observations = new Map<string, Probe>();
  function read(origin: string, fetchRobots: Requester) {
    const pending =
      robots.get(origin) ??
      fetchRobots(new URL("/robots.txt", origin).href, "text/plain").then((probe) => {
        observations.set(origin, probe);
        return probe;
      });
    robots.set(origin, pending);
    return pending;
  }
  return {
    read,
    observed: (origin: string) => observations.get(origin),
    async allow(url: URL, fetchRobots: Requester) {
      const address = new URL("/robots.txt", url.origin).href;
      const probe = await read(url.origin, fetchRobots);
      if (probe.status === 404 || probe.status === 410) return true;
      if (!isRobotsText(probe)) return false;
      const rules = robotsParser(address, probe.body);
      return (
        !(Number(rules.getCrawlDelay(botName)) > 0) && rules.isAllowed(url.href, botName) === true
      );
    },
  };
}

export async function measureDomain(entry: PanelRow): Promise<DomainResult> {
  return (await measureDomainWithReport(entry)).result;
}

export async function measureDomainWithReport<T extends { domain: string }>(entry: T) {
  let observations: Observations = {};
  let wireRequests = 0;
  let report: Report | undefined;
  const policy = robotsPolicy();
  const origin = `https://${entry.domain}`;
  try {
    report = await scanDomain(entry.domain, undefined, {
      allow: policy.allow,
      wrapNetwork: (request, fetchRobots) => async (url, accept) => {
        if (url !== `${origin}/robots.txt`) return request(url, accept);
        return policy.read(origin, fetchRobots);
      },
      onRequest: () => wireRequests++,
      onObservations: (probes) => {
        observations = probes;
      },
    });
  } catch (error) {
    if (!observations.home || observations.home.status !== 0) throw error;
  }
  const result = domainResult(entry, report, observations, wireRequests, policy.observed);
  return { result, report: result.reason ? undefined : report };
}
