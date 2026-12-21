import type { Page, TestInfo } from "@playwright/test";
import { attachmentName, chromeVersion, type Json, type Snapshot } from "./model";

export const webMcpLaunchArgs = ["--enable-features=WebMCP", "--enable-blink-features=WebMCPv2"];

export async function observeWebMcp(page: Page) {
  const version = page.context().browser()?.version();
  if (version !== chromeVersion) {
    throw new Error(
      `WebMCP Route Tests requires Chrome ${chromeVersion}; got ${version ?? "unknown"}.`,
    );
  }

  const session = await page.context().newCDPSession(page);
  let errors: Promise<"removed-api" | "error">[] = [];
  session.on("Page.frameNavigated", ({ frame }) => {
    if (!frame.parentId) errors = [];
  });
  session.on("Runtime.exceptionThrown", ({ exceptionDetails }) => {
    const frame = exceptionDetails.stackTrace?.callFrames[0];
    const details = exceptionDetails.exception?.description ?? "";
    errors.push(
      (async () => {
        if (
          !frame ||
          !/reading ['"](?:registerTool|provideContext|unregisterTool|clearContext)['"]/.test(
            details,
          )
        ) {
          return "error";
        }
        try {
          const { scriptSource } = await session.send("Debugger.getScriptSource", {
            scriptId: frame.scriptId,
          });
          const line = scriptSource.split("\n")[frame.lineNumber] ?? "";
          for (const match of line.matchAll(
            /\bnavigator\s*\.\s*modelContext\s*\.\s*(?:registerTool|provideContext|unregisterTool|clearContext)\b/g,
          )) {
            if (
              match.index <= frame.columnNumber &&
              frame.columnNumber <= match.index + match[0].length
            ) {
              return "removed-api";
            }
          }
        } catch {
          return "error";
        }
        return "error";
      })(),
    );
  });
  await session.send("Page.enable");
  await session.send("Debugger.enable");
  await session.send("Runtime.enable");

  return async function capture(checkpoint: string, testInfo?: TestInfo): Promise<Snapshot> {
    if (!checkpoint.trim()) throw new Error("A nonempty WebMCP checkpoint is required.");
    const url = new URL(page.url());
    const context = { checkpoint, route: `${url.pathname}${url.search}${url.hash}` };
    let snapshot: Snapshot;
    try {
      const { frameTree } = await session.send("Page.getFrameTree");
      const { executionContextId } = await session.send("Page.createIsolatedWorld", {
        frameId: frameTree.frame.id,
        worldName: "readyforagents-webmcp-route-tests",
      });
      const evaluation = await session.send("Runtime.evaluate", {
        contextId: executionContextId,
        awaitPromise: true,
        returnByValue: true,
        expression: `(async () => {
          const legacy = document.modelContext;
          const modern = window.toolManager;
          if (
            typeof legacy?.getTools !== "function" ||
            typeof legacy.registerTool !== "function" ||
            typeof modern?.registerTool !== "function"
          ) return null;
          return (await legacy.getTools()).map((tool) => ({
            name: tool.name,
            inputSchema: tool.inputSchema ?? null,
          }));
        })()`,
      });
      if (evaluation.exceptionDetails || evaluation.result.value === undefined) {
        throw new Error("Unable to read the native WebMCP registry.");
      }
      const result = evaluation.result.value as { name: string; inputSchema: Json }[] | null;
      const observedErrors = await Promise.all(errors);
      errors = [];
      if (observedErrors.includes("removed-api")) {
        snapshot = {
          ...context,
          status: "removed-api",
          reason: "Page tried to use navigator.modelContext, removed in Chrome 152.",
        };
      } else if (result === null) {
        snapshot = {
          ...context,
          status: "unsupported",
          reason: "WebMCP APIs are unavailable. Check the Chrome flags and secure context.",
        };
      } else if (observedErrors.length > 0) {
        snapshot = {
          ...context,
          status: "error",
          reason: "The page raised an uncaught exception before this checkpoint.",
        };
      } else if (new Set(result.map((tool) => tool.name)).size !== result.length) {
        snapshot = {
          ...context,
          status: "error",
          reason: "Duplicate tool names in the visible registry.",
        };
      } else {
        snapshot = { ...context, status: "ok", tools: result };
      }
    } catch {
      snapshot = {
        ...context,
        status: "error",
        reason: "Unable to read the native WebMCP registry.",
      };
    }
    await testInfo?.attach(attachmentName, {
      contentType: "application/json",
      body: JSON.stringify(snapshot),
    });
    return snapshot;
  };
}
