# WebMCP Route Tests

Capture the tool names and input schemas registered in Chrome after navigation, and compare the same checkpoints across builds. The Playwright helper never invokes a WebMCP tool or submits a form. The reporter runs in your CI; it does not upload routes or schemas to Ready for Agents.

## Run the fixture

Use Node 22, `npm ci`, and [Chrome for Testing **161.0.8219.4**](https://googlechromelabs.github.io/chrome-for-testing/). Download the matching Chrome distribution and set `WEBMCP_CHROME` to the absolute path of its executable. On Linux, provision browser libraries with `npx playwright install-deps chromium` if needed. Run:

```sh
WEBMCP_CHROME=/absolute/path/to/chrome npm run test:webmcp
```

The fixture serves only loopback pages and blocks other page requests. It checks declarative tools, both registration APIs, an asynchronous SPA transition, and a canary for accidental tool invocation or form submission. It writes its report to `artifacts/webmcp-fixture/webmcp/`.

## Use it in your own tests

There is no npm release. Copy `index.ts`, `model.ts` and `reporter.ts` from this directory into your test project (examples use `./webmcp-route-tests/`). Install `@playwright/test@1.66.1` and use the pinned Chrome executable with both feature flags:

```ts
// playwright.config.ts
import { defineConfig } from "@playwright/test";
import { webMcpLaunchArgs } from "./webmcp-route-tests";

export default defineConfig({
  reporter: [
    ["list"],
    ["./webmcp-route-tests/reporter.ts", { baseline: process.env.WEBMCP_BASELINE }],
  ],
  use: {
    baseURL: process.env.WEBMCP_BASE_URL ?? "http://localhost:3000",
    launchOptions: {
      executablePath: process.env.WEBMCP_CHROME,
      args: webMcpLaunchArgs,
    },
  },
});
```

Set `WEBMCP_CHROME` before running the suite. Use a secure context (HTTPS for staging, or localhost/loopback for local tests). Start observing before loading the app. Use an app-owned readiness signal that means registration is finished—not a fixed sleep. The helper reads the native registry at the checkpoint; it does not wait for your app to finish loading its tools.

```ts
import { test } from "@playwright/test";
import { observeWebMcp } from "./webmcp-route-tests";

test("search to results", async ({ page }, testInfo) => {
  const capture = await observeWebMcp(page);
  await page.goto("/");
  await page.getByTestId("home-tools-ready").waitFor();
  await capture("home ready", testInfo);

  await page.getByRole("link", { name: "Results" }).click();
  await page.waitForURL("**/results");
  await page.getByTestId("results-tools-ready").waitFor();
  await capture("results ready", testInfo);
});
```

Keep test paths, titles, route URLs and checkpoint names consistent across builds. Run once without `WEBMCP_BASELINE` on a known-good build. Save `test-results/webmcp/snapshot.json` **outside** Playwright's output directory, which Playwright clears between runs. Then run the candidate with `WEBMCP_BASELINE=/path/to/baseline.json`. Archive `snapshot.json`, `diff.json` and `diff.txt` as CI artifacts if needed. Reports contain route paths/query strings/fragments and schema data, so use synthetic data and do not put secrets in URLs or schemas.

Use the same `--repeat-each` setting for both runs. Repetitions get separate checkpoints in the report; retries retain only the final attempt for each repetition.

Added tools and routes are reported without failing CI. A removed route or tool, changed input schema, or unavailable capture fails CI. A change in a schema is a structural diff, not a judgment about backward compatibility. Intentional cleanup during navigation is fine when the same route checkpoint had already omitted that tool in the baseline.

## Scope

- `document.modelContext.getTools()` lists the tools visible to the test document. This includes registered declarative forms and tools from both legacy `document.modelContext.registerTool()` and draft `window.toolManager.registerTool()`. The browser uses a shared registry, so a snapshot cannot attribute each tool to a registration method. Cross-origin tools are not requested.
- The pinned browser must expose both registration methods and native enumeration. An uncaught direct `navigator.modelContext.registerTool()` access can be reported as a removed API, rather than as an empty registry. This is not a static audit: guarded calls, aliases, and caught errors may not be detected. Uncaught page exceptions that cannot be attributed to the removed API are reported separately as capture errors.
- The browser profile enables WebMCP locally with `--enable-features=WebMCP --enable-blink-features=WebMCPv2`; this does not prove the tested site exposes the same tools to ordinary users without flags.

Sources: [Chrome WebMCP API updates (December 14, 2026)](https://developer.chrome.com/docs/ai/webmcp/updates), [WebMCP draft (December 18, 2026)](https://webmachinelearning.github.io/webmcp/), [Blink origin trial extension discussion (December 11, 2026)](https://groups.google.com/a/chromium.org/g/blink-dev/c/OMJgebyjV8E), and [Shopify's origin trial deployment (December 1, 2026)](https://shopify.engineering/webmcp).
