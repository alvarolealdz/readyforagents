import { lookup } from "node:dns/promises";
import https from "node:https";
import { isIP } from "node:net";
import { normalizeDomain } from "../domain";
import type { Probe } from "../types";

export const MAX_BYTES = 1_000_000;
export const REQUEST_TIMEOUT_MS = 4_000;
export const SCANNER_USER_AGENT = "ReadyForAgentsBot/1.0 (+https://readyforagents.dev/methodology)";

// Public IPv4 only. IPv6-only sites are reported as not evaluable, not silently retried.
// The validated address is pinned in https.request: there is no second DNS resolution.
export function isPublicAddress(address: string): boolean {
  if (isIP(address) !== 4) return false;
  const [a, b, c] = address.split(".").map(Number);
  return !(
    a === 0 ||
    a === 10 ||
    a === 127 ||
    a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && (b === 0 || b === 168 || (b === 88 && c === 99))) ||
    (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
    (a === 203 && b === 0 && c === 113)
  );
}

export function validateTarget(raw: string): URL {
  if (raw.length > 2048) throw new Error("Target URL exceeds the scan length limit.");
  const url = new URL(raw);
  normalizeDomain(url.origin);
  if (url.username || url.password || url.protocol !== "https:" || url.port) {
    throw new Error("Only public HTTPS on port 443 is scanned.");
  }
  return url;
}

async function pinnedRequest(
  url: URL,
  accept: string,
  signal: AbortSignal,
  onRequest?: () => void,
): Promise<Probe> {
  const addresses = await lookup(url.hostname, { all: true, family: 4 });
  if (signal.aborted) throw new Error("Request timed out.");
  if (
    !Array.isArray(addresses) ||
    !addresses.length ||
    addresses.some((a) => !isPublicAddress(a.address))
  ) {
    throw new Error("Non-public network destination excluded.");
  }
  const address = addresses[0];
  return new Promise((resolve, reject) => {
    onRequest?.();
    const req = https.request(
      url,
      {
        method: "GET",
        signal,
        agent: false,
        maxHeaderSize: 16_384,
        lookup: (_host, options, callback) =>
          options.all ? callback(null, [address]) : callback(null, address.address, 4),
        headers: {
          Accept: accept,
          "Accept-Encoding": "identity",
          "User-Agent": SCANNER_USER_AGENT,
        },
      },
      (res) => {
        let size = 0;
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > MAX_BYTES) {
            req.destroy(new Error("Response exceeds the 1 MB scan limit."));
            return;
          }
          chunks.push(chunk);
        });
        res.on("error", reject);
        res.on("aborted", () => reject(new Error("Response ended before completion.")));
        res.on("end", () => {
          const headers: Record<string, string> = {};
          for (const [key, value] of Object.entries(res.headers)) {
            if (value) headers[key] = Array.isArray(value) ? value.join(", ") : value;
          }
          resolve({
            url: url.href,
            status: res.statusCode ?? 0,
            headers,
            body: Buffer.concat(chunks).toString("utf8"),
          });
        });
      },
    );
    req.on("error", reject);
    req.end();
  });
}

async function beforeAbort<T>(operation: () => Promise<T>, signal: AbortSignal): Promise<T> {
  signal.throwIfAborted();
  let onAbort: () => void = () => {};
  const aborted = new Promise<never>((_resolve, reject) => {
    onAbort = () => reject(new Error("Request timed out."));
    signal.addEventListener("abort", onAbort, { once: true });
  });
  try {
    return await Promise.race([aborted, operation()]);
  } finally {
    signal.removeEventListener("abort", onAbort);
  }
}

export async function safeGet(
  raw: string,
  accept = "*/*",
  overallSignal?: AbortSignal,
  consume?: () => void,
  options?: {
    allow?: (url: URL) => Promise<boolean>;
    onRequest?: () => void;
  },
): Promise<Probe> {
  const controller = new AbortController();
  const signal = overallSignal
    ? AbortSignal.any([controller.signal, overallSignal])
    : controller.signal;
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  timer.unref();
  let policyDeniedAt: string | undefined;
  try {
    let url = validateTarget(raw);
    for (let hop = 0; hop <= 2; hop++) {
      const allow = options?.allow;
      if (allow && !(await beforeAbort(() => allow(url), signal))) {
        policyDeniedAt = url.origin;
        throw new Error("Benchmark robots policy withheld this request.");
      }
      signal.throwIfAborted();
      consume?.();
      // Race DNS as well: OS resolution cannot be cancelled reliably on every Node version.
      const result = await beforeAbort(
        () => pinnedRequest(url, accept, signal, options?.onRequest),
        signal,
      );
      if (![301, 302, 303, 307, 308].includes(result.status)) return result;
      if (!result.headers.location || hop === 2)
        throw new Error("Redirect limit reached (2 hops).");
      url = validateTarget(new URL(result.headers.location, url).href);
    }
    throw new Error("Redirect limit reached.");
  } catch (error) {
    return {
      url: raw.slice(0, 2048),
      status: 0,
      headers: {},
      body: "",
      ...(policyDeniedAt ? { policyDeniedAt } : {}),
      error: signal.aborted
        ? "Request timed out (4 s limit)."
        : error instanceof Error
          ? error.message
          : "Network check unavailable.",
    };
  } finally {
    clearTimeout(timer);
  }
}
