import { describe, expect, it } from "vitest";
import { POST } from "../app/api/scan/route";

function request(headers: Record<string, string>) {
  return new Request("http://0.0.0.0:3101/api/scan", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: "{}",
  });
}
describe("scan route browser-facing same-origin guard", () => {
  it("accepts the default local bind and reaches body validation without a scan", async () => {
    expect(
      (await POST(request({ host: "localhost:3101", origin: "http://localhost:3101" }))).status,
    ).toBe(400);
  });
  it("accepts the public HTTPS host behind an internal HTTP proxy", async () => {
    expect(
      (await POST(request({ host: "readyforagents.dev", origin: "https://readyforagents.dev" })))
        .status,
    ).toBe(400);
  });
  it.each([
    "https://evil.com",
    "null",
    "https://readyforagents.dev.evil.com",
    "https://readyforagents.dev/path",
  ])("rejects foreign or malformed Origin %s", async (origin) => {
    expect((await POST(request({ host: "readyforagents.dev", origin }))).status).toBe(403);
  });
  it("does not trust a forged forwarded-host or cross-site browser context", async () => {
    expect(
      (
        await POST(
          request({
            host: "readyforagents.dev",
            origin: "https://evil.com",
            "x-forwarded-host": "evil.com",
          }),
        )
      ).status,
    ).toBe(403);
    expect(
      (await POST(request({ host: "readyforagents.dev", "sec-fetch-site": "cross-site" }))).status,
    ).toBe(403);
  });
});
