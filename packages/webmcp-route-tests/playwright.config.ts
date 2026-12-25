import { defineConfig } from "@playwright/test";
import { webMcpLaunchArgs } from "./index";

if (!process.env.WEBMCP_CHROME)
  throw new Error("Set WEBMCP_CHROME to the pinned Chrome for Testing executable.");

export default defineConfig({
  testMatch: "fixture.pw.ts",
  workers: 1,
  outputDir: "../../artifacts/webmcp-fixture",
  reporter: [
    ["list"],
    [
      "./reporter.ts",
      { baseline: process.env.WEBMCP_BASELINE, outputDir: "artifacts/webmcp-fixture/webmcp" },
    ],
  ],
  use: {
    serviceWorkers: "block",
    launchOptions: {
      executablePath: process.env.WEBMCP_CHROME,
      args: webMcpLaunchArgs,
    },
  },
});
