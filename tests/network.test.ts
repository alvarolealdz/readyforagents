import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ lookup: vi.fn(), request: vi.fn() }));
vi.mock("node:dns/promises", () => ({ lookup: mocks.lookup }));
vi.mock("node:https", () => ({ default: { request: mocks.request } }));

import { MAX_BYTES, REQUEST_TIMEOUT_MS, safeGet } from "../lib/scanner/network";

beforeEach(() => {
  mocks.lookup.mockResolvedValue([{ address: "1.1.1.1", family: 4 }]);
  mocks.request.mockReset();
});
afterEach(() => vi.useRealTimers());
function serve(
  response: (url: URL) => { status: number; headers?: Record<string, string>; body?: string },
) {
  mocks.request.mockImplementation((url, options, callback) => {
    // The connection lookup must return the already validated address, not resolve again.
    const lookupCallback = vi.fn();
    options.lookup(url.hostname, { all: true }, lookupCallback);
    expect(lookupCallback).toHaveBeenCalledWith(null, [{ address: "1.1.1.1", family: 4 }]);
    expect(options.method).toBe("GET");
    expect(options.headers["User-Agent"]).toContain("ReadyForAgentsBot");
    expect(options.headers.Authorization).toBeUndefined();
    const req = Object.assign(new EventEmitter(), {
      destroy(error: Error) {
        req.emit("error", error);
        return req;
      },
      end() {
        queueMicrotask(() => {
          const reply = response(url);
          const res = Object.assign(new PassThrough(), {
            statusCode: reply.status,
            headers: reply.headers ?? {},
          });
          callback(res);
          res.end(reply.body ?? "");
        });
      },
    });
    return req;
  });
}
describe("bounded DNS-pinned HTTP transport (no real network)", () => {
  it("rejects private or mixed DNS results before opening a connection", async () => {
    mocks.lookup.mockResolvedValue([
      { address: "1.1.1.1", family: 4 },
      { address: "169.254.169.254", family: 4 },
    ]);
    expect((await safeGet("https://public-site.com/")).error).toContain("Non-public");
    expect(mocks.request).not.toHaveBeenCalled();
  });
  it("uses the pinned public DNS result for a successful bounded response", async () => {
    serve(() => ({ status: 200, headers: { "content-type": "text/plain" }, body: "hello" }));
    expect(await safeGet("https://public-site.com/")).toMatchObject({ status: 200, body: "hello" });
    expect(mocks.lookup).toHaveBeenCalledTimes(1);
  });
  it("revalidates a redirect and never opens a local or non-HTTPS destination", async () => {
    for (const destination of [
      "https://127.0.0.1/",
      "https://metadata.internal/",
      "http://public-site.com/",
    ]) {
      mocks.request.mockClear();
      serve(() => ({ status: 302, headers: { location: destination } }));
      expect((await safeGet("https://public-site.com/")).status).toBe(0);
      expect(mocks.request).toHaveBeenCalledTimes(1);
    }
  });
  it("counts redirects against the shared request budget and stops at two hops", async () => {
    serve(() => ({ status: 302, headers: { location: "/again" } }));
    let count = 0;
    expect(
      (await safeGet("https://public-site.com/", "*/*", undefined, () => count++)).error,
    ).toContain("2 hops");
    expect(count).toBe(3);
    expect(mocks.request).toHaveBeenCalledTimes(3);
    mocks.request.mockClear();
    count = 0;
    const limited = await safeGet("https://public-site.com/", "*/*", undefined, () => {
      if (count === 2) throw new Error("request budget");
      count++;
    });
    expect(limited.error).toContain("request budget");
    expect(mocks.request).toHaveBeenCalledTimes(2);
  });
  it("includes a fresh redirect target policy lookup in the original request timeout", async () => {
    vi.useFakeTimers();
    const origin = "https://public-site.com";
    const target = "https://other-site.com";
    serve(() => ({ status: 302, headers: { location: target } }));
    const allow = vi.fn(async (url: URL) => {
      await new Promise((resolve) =>
        setTimeout(resolve, url.origin === origin ? 1_000 : REQUEST_TIMEOUT_MS),
      );
      return true;
    });
    const result = vi.fn();
    const pending = safeGet(origin, "*/*", undefined, undefined, { allow }).then(result);
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS);
    expect(allow.mock.calls.map(([url]) => url.origin)).toEqual([origin, target]);
    expect(result).toHaveBeenCalledWith(
      expect.objectContaining({ status: 0, error: "Request timed out (4 s limit)." }),
    );
    await vi.runAllTimersAsync();
    await pending;
    expect(mocks.request).toHaveBeenCalledTimes(1);
  });
  it("terminates an oversized response instead of parsing unbounded content", async () => {
    serve(() => ({ status: 200, body: "x".repeat(MAX_BYTES + 1) }));
    expect((await safeGet("https://public-site.com/")).error).toContain("1 MB");
  });
  it("includes stalled DNS resolution in the four-second timeout", async () => {
    vi.useFakeTimers();
    mocks.lookup.mockImplementation(() => new Promise(() => {}));
    const result = safeGet("https://public-site.com/");
    await vi.advanceTimersByTimeAsync(4001);
    expect((await result).error).toContain("timed out");
    expect(mocks.request).not.toHaveBeenCalled();
  });
});
