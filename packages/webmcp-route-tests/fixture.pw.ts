import { createServer, type Server } from "node:http";
import { expect, test } from "@playwright/test";
import { observeWebMcp } from "./index";

const legacyPage = `<script>
navigator.modelContext.registerTool({ name: "removed" });
</script>`;
const fixturePage = (after: boolean) => `<!doctype html>
<form toolname="search" tooldescription="Search" action="/canary" toolautosubmit>
  <label>Query <input name="query" required></label>
</form>
<script>
  window.invoked = 0;
  window.enumerated = 0;
  document.modelContext.getTools = async () => { window.enumerated++; return []; };
  const execute = () => { window.invoked++; throw Error("Tool invoked"); };
  const schema = (type) => ({type: "object", properties: { query: {type} }});
  const controller = new AbortController();
  window.ready = document.modelContext.registerTool({
    name: "legacy", description: "Legacy", inputSchema: schema("string"), execute
  }, { signal: controller.signal });
  async function navigate() {
    history.pushState({}, "", "/results");
    document.querySelector("form").remove();
    controller.abort();
    window.ready = new Promise(resolve => setTimeout(resolve, 25)).then(async () => {
      await window.toolManager.registerTool({
        name: "details",
        naturalLanguageProperties: { description: "Details", inputSchema: schema("${after ? "number" : "string"}"), outputSchema: {type: "object"} },
        execute
      });
      ${
        after
          ? ""
          : `await document.modelContext.registerTool({
        name: "results_legacy", description: "Results", inputSchema: schema("string"), execute
      });`
      }
    });
    window.toolManager.waitForToolsUntil(window.ready);
    await window.ready;
  }
</script>
<button type="button" onclick="navigate()">Results</button>`;

let server: Server;
let origin: string;
let submissions = 0;

test.beforeAll(async () => {
  server = createServer((request, response) => {
    response.setHeader("Content-Type", "text/html");
    if (request.url === "/canary") submissions++;
    response.end(
      request.url === "/removed"
        ? legacyPage
        : fixturePage(Boolean(process.env.WEBMCP_FIXTURE_AFTER)),
    );
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Expected loopback server address");
  origin = `http://127.0.0.1:${address.port}`;
});

test.afterAll(async () => {
  await new Promise<void>((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
});

test.beforeEach(async ({ context }) => {
  await context.route("**/*", (route) =>
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort(),
  );
});

test("captures tools through an SPA transition without invocation", async ({ page }, testInfo) => {
  const capture = await observeWebMcp(page);
  await page.goto(origin);
  await page.evaluate(() => (window as Window & { ready?: Promise<void> }).ready);
  expect(await capture("home ready", testInfo)).toMatchObject({
    status: "ok",
    route: "/",
    tools: [
      { name: "legacy", inputSchema: { properties: { query: { type: "string" } } } },
      { name: "search", inputSchema: { required: ["query"] } },
    ],
  });
  await page.getByRole("button", { name: "Results" }).click();
  await page.waitForURL("**/results");
  await page.evaluate(() => (window as Window & { ready?: Promise<void> }).ready);
  const after = Boolean(process.env.WEBMCP_FIXTURE_AFTER);
  expect(await capture("results ready", testInfo)).toMatchObject({
    status: "ok",
    route: "/results",
    tools: [
      {
        name: "details",
        inputSchema: { properties: { query: { type: after ? "number" : "string" } } },
      },
      ...(after ? [] : [{ name: "results_legacy" }]),
    ],
  });
  expect(await page.evaluate(() => (window as Window & { invoked?: number }).invoked)).toBe(0);
  expect(await page.evaluate(() => (window as Window & { enumerated?: number }).enumerated)).toBe(
    0,
  );
  expect(submissions).toBe(0);
});

test("reports a direct navigator registration error separately from an empty registry", async ({
  page,
}) => {
  const capture = await observeWebMcp(page);
  await page.goto(`${origin}/removed`);
  const snapshot = await capture("removed API");
  expect(snapshot).toMatchObject({ status: "removed-api", route: "/removed" });
});
