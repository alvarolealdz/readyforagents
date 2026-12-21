export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

export type Snapshot = {
  checkpoint: string;
  route: string;
} & (
  | { status: "ok"; tools: { name: string; inputSchema: Json }[] }
  | { status: "unsupported" | "removed-api" | "error"; reason: string }
);

export type RouteSnapshot = Snapshot & { test: string[] };
export const attachmentName = "webmcp-route-snapshot";
export const chromeVersion = "161.0.8219.4";

const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
export const routeKey = ({ test, checkpoint, route }: RouteSnapshot) =>
  JSON.stringify([test, checkpoint, route]);

export function canonical(value: Json): Json {
  if (Array.isArray(value)) return value.map(canonical);
  if (value === null || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value)
      .sort(([a], [b]) => compare(a, b))
      .map(([key, item]) => [key, canonical(item)]),
  );
}

export function sortSnapshots(snapshots: RouteSnapshot[]): RouteSnapshot[] {
  return [...snapshots]
    .sort((a, b) => compare(routeKey(a), routeKey(b)))
    .map((snapshot) =>
      snapshot.status === "ok"
        ? {
            ...snapshot,
            tools: [...snapshot.tools]
              .sort((a, b) => compare(a.name, b.name))
              .map((tool) => ({
                name: tool.name,
                inputSchema: canonical(tool.inputSchema),
              })),
          }
        : snapshot,
    );
}

type Difference = {
  test: string[];
  checkpoint: string;
  route: string;
} & (
  | { kind: "route-added" | "route-removed" }
  | { kind: "unavailable"; side: "before" | "after"; status: string; reason: string }
  | { kind: "tool-added"; tool: string; after: Json }
  | { kind: "tool-removed"; tool: string; before: Json }
  | { kind: "schema-changed"; tool: string; before: Json; after: Json }
);

export function diffSnapshots(before: RouteSnapshot[], after: RouteSnapshot[]): Difference[] {
  const left = new Map(sortSnapshots(before).map((entry) => [routeKey(entry), entry]));
  const right = new Map(sortSnapshots(after).map((entry) => [routeKey(entry), entry]));
  const changes: Difference[] = [];
  for (const key of [...new Set([...left.keys(), ...right.keys()])].sort(compare)) {
    const oldRoute = left.get(key);
    const newRoute = right.get(key);
    const entry = oldRoute ?? newRoute;
    if (!entry) continue;
    const { test, checkpoint, route } = entry;
    const context = { test, checkpoint, route };
    for (const [side, snapshot] of [
      ["before", oldRoute],
      ["after", newRoute],
    ] as const) {
      if (snapshot && snapshot.status !== "ok") {
        const { status, reason } = snapshot;
        changes.push({ ...context, kind: "unavailable", side, status, reason });
      }
    }
    if ((oldRoute && oldRoute.status !== "ok") || (newRoute && newRoute.status !== "ok")) continue;
    if (!oldRoute || !newRoute) {
      changes.push({ ...context, kind: oldRoute ? "route-removed" : "route-added" });
      continue;
    }
    const oldTools = new Map(oldRoute.tools.map((tool) => [tool.name, tool]));
    const newTools = new Map(newRoute.tools.map((tool) => [tool.name, tool]));
    for (const tool of [...new Set([...oldTools.keys(), ...newTools.keys()])].sort(compare)) {
      const oldTool = oldTools.get(tool);
      const newTool = newTools.get(tool);
      if (!oldTool && newTool) {
        changes.push({ ...context, kind: "tool-added", tool, after: newTool.inputSchema });
      } else if (oldTool && !newTool) {
        changes.push({ ...context, kind: "tool-removed", tool, before: oldTool.inputSchema });
      } else if (
        oldTool &&
        newTool &&
        JSON.stringify(oldTool.inputSchema) !== JSON.stringify(newTool.inputSchema)
      ) {
        changes.push({
          ...context,
          kind: "schema-changed",
          tool,
          before: oldTool.inputSchema,
          after: newTool.inputSchema,
        });
      }
    }
  }
  return changes;
}

export function formatDiff(changes: Difference[]): string {
  if (!changes.length) return "No WebMCP route changes.";
  return changes
    .map((change) => {
      const { route, checkpoint } = change;
      const label = `${route} [${checkpoint}; ${change.test.filter(Boolean).join(" › ")}]`;
      switch (change.kind) {
        case "unavailable":
          return `! ${label} ${change.side}: ${change.status} (${change.reason})`;
        case "tool-added":
          return `+ ${label} ${change.tool}: ${JSON.stringify(change.after)}`;
        case "tool-removed":
          return `- ${label} ${change.tool}: ${JSON.stringify(change.before)}`;
        case "schema-changed":
          return `~ ${label} ${change.tool}\n  before: ${JSON.stringify(change.before)}\n  after:  ${JSON.stringify(change.after)}`;
        case "route-added":
          return `+ ${label} route added`;
        case "route-removed":
          return `- ${label} route removed`;
        default:
          throw new Error("Unknown WebMCP diff kind.");
      }
    })
    .join("\n");
}
