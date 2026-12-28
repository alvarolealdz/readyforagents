import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const cli = fileURLToPath(new URL("../packages/cli/cli.mjs", import.meta.url));
const server = createServer((request, response) => {
  let body = "";
  request.on("data", (chunk) => {
    body += chunk;
  });
  request.on("end", () => {
    const { domain } = JSON.parse(body);
    response.writeHead(domain === "limited.dev" ? 429 : 200, {
      "Content-Type": "application/json",
    });
    if (domain === "empty.dev")
      return response.end(JSON.stringify({ report: {}, badgePath: "/api/badge/empty.dev.svg" }));
    response.end(
      JSON.stringify(
        domain === "limited.dev"
          ? { error: "The free scan limit has been reached." }
          : {
              report: { domain, score: 40, band: "Fair", scannedAt: "2026-12-28T00:00:00.000Z" },
              badgePath: `/api/badge/${domain}.svg?s=token`,
            },
      ),
    );
  });
});
let base = "";
let directory = "";
beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), "rfa-cli-"));
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(async () => {
  server.close();
  await rm(directory, { recursive: true });
});

function run(args: string[], env: Record<string, string> = {}) {
  return new Promise<{ code: number; stdout: string; stderr: string }>((resolve) => {
    const child = execFile(
      process.execPath,
      [cli, ...args],
      { env: { ...process.env, GITHUB_OUTPUT: "", READYFORAGENTS_URL: base, ...env } },
      (_, stdout, stderr) => resolve({ code: child.exitCode ?? -1, stdout, stderr }),
    );
  });
}

describe("readyforagents CLI", () => {
  it("prints the score and links, and writes action outputs", async () => {
    const output = join(directory, "output");
    const result = await run(["site.dev", "--min-score=40"], { GITHUB_OUTPUT: output });
    expect(result.code).toBe(0);
    expect(result.stdout).toContain(`site.dev: 40/100 (Fair)`);
    expect(result.stdout).toContain(`Report: ${base}/report/site.dev`);
    expect(await readFile(output, "utf8")).toBe(`score=40\nreport-url=${base}/report/site.dev\n`);
  });

  it("exits 1 below the minimum score and prints JSON", async () => {
    const result = await run(["site.dev", "--min-score", "41", "--json"]);
    expect(result.code).toBe(1);
    expect(JSON.parse(result.stdout)).toMatchObject({ score: 40, band: "Fair" });
  });

  it("exits 2 on an invalid successful report without printing or writing outputs", async () => {
    const output = join(directory, "invalid-output");
    const result = await run(["empty.dev", "--json", "--min-score=100"], { GITHUB_OUTPUT: output });
    expect(result.code).toBe(2);
    expect(result.stdout).toBe("");
    expect(result.stderr).toContain("invalid report");
    await expect(readFile(output, "utf8")).rejects.toThrow("ENOENT");
  });

  it("exits 2 on API and usage errors", async () => {
    const limited = await run(["limited.dev"]);
    expect(limited.code).toBe(2);
    expect(limited.stderr).toContain("limit");
    for (const args of [[], ["site.dev", "--min-score", "101"], ["a.dev", "b.dev"]])
      expect((await run(args)).code).toBe(2);
  });
});
