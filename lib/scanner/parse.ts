import { type AnyNode, parse as parseScript } from "acorn";
import { type DefaultTreeAdapterMap, parse } from "parse5";
import { SaxesParser } from "saxes";

type Node = DefaultTreeAdapterMap["node"];
type Element = DefaultTreeAdapterMap["element"];
export const attr = (element: Element, name: string) =>
  element.attrs.find((a) => a.name === name)?.value ?? "";
export function elements(html: string): Element[] {
  const found: Element[] = [];
  const stack: Node[] = [parse(html)];
  while (stack.length) {
    const node = stack.pop();
    if (!node) continue;
    if ("tagName" in node) found.push(node);
    if ("childNodes" in node) stack.push(...node.childNodes.slice().reverse());
  }
  return found;
}
export function textOf(node: Node): string {
  return textOfExcluding(node, []);
}
export function textOfExcluding(node: Node, ignoredTags: readonly string[]): string {
  const out: string[] = [];
  const stack = [node];
  while (stack.length) {
    const current = stack.pop();
    if (!current) continue;
    if (
      "tagName" in current &&
      (["script", "style", "noscript", "template", "svg"].includes(current.tagName) ||
        ignoredTags.includes(current.tagName))
    )
      continue;
    if ("value" in current) out.push(current.value);
    if ("childNodes" in current) stack.push(...current.childNodes.slice().reverse());
  }
  return out.join(" ").replace(/\s+/g, " ").trim();
}
export function scriptText(element: Element): string {
  return element.childNodes.map((node) => ("value" in node ? node.value : "")).join("");
}

export function webMcpReference(
  script: string,
  sourceType: "module" | "script",
): "modelContext" | "toolManager" | null {
  if (!script.includes("modelContext") && !script.includes("toolManager")) return null;
  let ast: AnyNode;
  try {
    ast = parseScript(script, { ecmaVersion: "latest", sourceType });
  } catch {
    return null;
  }
  const nodes: unknown[] = [ast];
  // toolManager is a common app global, so it only counts alongside a registerTool name.
  let toolManager = false;
  let registerTool = false;
  while (nodes.length) {
    const node = nodes.pop();
    if (!node || typeof node !== "object") continue;
    if (Array.isArray(node)) {
      for (const child of node) nodes.push(child);
    } else if ("type" in node) {
      const syntax = node as AnyNode;
      if (syntax.type === "Identifier" && syntax.name === "registerTool") registerTool = true;
      if (
        syntax.type === "MemberExpression" &&
        !syntax.computed &&
        syntax.property.type === "Identifier"
      ) {
        const { object } = syntax;
        const owner =
          object.type === "Identifier"
            ? object.name
            : object.type === "MemberExpression" &&
                !object.computed &&
                object.property.type === "Identifier"
              ? object.property.name
              : "";
        if (syntax.property.name === "modelContext" && ["document", "navigator"].includes(owner))
          return "modelContext";
        if (
          syntax.property.name === "toolManager" &&
          object.type === "Identifier" &&
          ["window", "self", "globalThis"].includes(owner)
        )
          toolManager = true;
      }
      for (const child of Object.values(syntax)) nodes.push(child);
    }
  }
  return toolManager && registerTool ? "toolManager" : null;
}

export function linkTargets(header: string, relation: string): string[] {
  const links = /<([^>]+)>((?:\s*;\s*[\w.-]+(?:\s*=\s*(?:"(?:\\.|[^"\\])*"|[^;\s,]+))?)*)/g;
  const params = /;\s*([\w.-]+)\s*=\s*(?:"((?:\\.|[^"\\])*)"|([^;\s,]+))/g;
  return [...header.matchAll(links)].flatMap(([, url, attributes]) =>
    [...attributes.matchAll(params)].some(
      ([, key, quoted, token]) =>
        key.toLowerCase() === "rel" &&
        (quoted ?? token).toLowerCase().split(/\s+/).includes(relation),
    )
      ? [url]
      : [],
  );
}

export function jsonObject(body: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(body);
    return value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}
export function sitemapLocations(body: string): string[] | null {
  if (/<!DOCTYPE|<!ENTITY/i.test(body)) return null;
  let valid = true;
  let root = "";
  let inLoc = false;
  let location = "";
  const urls: string[] = [];
  const parser = new SaxesParser({ xmlns: true });
  parser.on("error", () => {
    valid = false;
  });
  parser.on("opentag", (tag) => {
    if (!root) root = tag.local;
    if (tag.local === "loc") {
      inLoc = true;
      location = "";
    }
  });
  parser.on("text", (text) => {
    if (inLoc) location += text;
  });
  parser.on("closetag", (tag) => {
    if (tag.local === "loc") {
      if (urls.length < 30) urls.push(location.trim());
      inLoc = false;
    }
  });
  try {
    parser.write(body).close();
  } catch {
    return null;
  }
  return valid && ["urlset", "sitemapindex"].includes(root) && urls.length > 0 ? urls : null;
}

export function cleanMarkdown(body: string): boolean {
  return (
    !/<(?:!doctype|html|head|body)\b/i.test(body) &&
    /^#\s+\S/m.test(body) &&
    body.trim().length >= 30
  );
}

export function llmsListLink(body: string, fileUrl: string): boolean {
  const intro = body.split(/^ {0,3}##\s/m, 1)[0];
  const declared = intro.match(/^Base URL:[ \t]*(https?:\/\/\S+)[ \t]*$/im)?.[1];
  let base = fileUrl;
  if (declared) {
    try {
      const url = new URL(declared);
      if (!url.pathname.endsWith("/")) url.pathname += "/";
      base = url.href;
    } catch {
      /* Ignore a malformed optional Base URL. */
    }
  }
  for (const match of body.matchAll(
    /^ {0,3}[-*+]\s+\[[^\]\n]+\]\((?:<([^>\n]+)>|([^\s)]+))(?:[ \t]+[^\n)]*)?\)/gm,
  )) {
    try {
      const url = new URL(match[1] ?? match[2], base);
      if (["https:", "http:"].includes(url.protocol)) return true;
    } catch {
      /* A malformed link is not evidence. */
    }
  }
  return false;
}

export function retrievalAllowed(body: string): boolean {
  const groups: { agents: string[]; allow: string[]; disallow: string[] }[] = [];
  let group = { agents: [] as string[], allow: [] as string[], disallow: [] as string[] };
  let rules = false;
  for (const line of body.split(/\r?\n/)) {
    const match = line
      .replace(/#.*$/, "")
      .trim()
      .match(/^([\w-]+)\s*:\s*(.*)$/);
    if (!match) continue;
    const [, key, raw] = match;
    const value = raw.trim();
    if (key.toLowerCase() === "user-agent") {
      if (rules) {
        groups.push(group);
        group = { agents: [], allow: [], disallow: [] };
        rules = false;
      }
      group.agents.push(value.toLowerCase());
    } else if (["allow", "disallow"].includes(key.toLowerCase())) {
      rules = true;
      group[key.toLowerCase() as "allow" | "disallow"].push(value);
    }
  }
  groups.push(group);
  return ["oai-searchbot", "claude-searchbot", "perplexitybot"].every((bot) => {
    const specific = groups.filter((g) =>
      g.agents.some((agent) => agent !== "*" && bot.includes(agent)),
    );
    const applicable = specific.length ? specific : groups.filter((g) => g.agents.includes("*"));
    const allowsRoot = applicable.some((g) => g.allow.includes("/"));
    return (
      allowsRoot ||
      !applicable.some((g) =>
        g.disallow.some((path) => path === "/" || path === "/*" || path === "/*$"),
      )
    );
  });
}
