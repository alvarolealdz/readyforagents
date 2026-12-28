import { type Report, RUBRIC_VERSION, SITE_URL } from "./types";

export type GeneratedFile = {
  name: string;
  path: string;
  pathLabel?: string;
  content: string;
  warning: string;
};
const line = (text: string) =>
  text
    .replace(/[\r\n]+/g, " ")
    .replace(/[<>[\]`]/g, "")
    .trim();
const label = (text: string) => line(text).replace(/[()]/g, "");

const CHECK_TARGETS: Record<string, { target: string; optional?: string }> = {
  robots: { target: "/robots.txt (text/plain with User-agent and Content-Signal)" },
  sitemap: { target: "/sitemap.xml (or Sitemap: directive in /robots.txt)" },
  llms: {
    target:
      '/llms.txt (or homepage <link rel="describedby"> to a scoped llms.txt; H1, > summary, ## sections, Markdown links)',
  },
  links: {
    target:
      'Homepage Link header or HTML <link> with rel="describedby" (to /llms.txt), rel="alternate" type="text/markdown", or rel="api-catalog"',
  },
  markdown: {
    target:
      "Serve text/markdown with Vary: Accept for Accept: text/markdown on /, or publish /index.md or /llms-full.txt",
  },
  pricing: {
    target:
      "/pricing.md (text/markdown or text/plain synced with real public plans; do not invent prices)",
  },
  html: {
    target:
      "Initial server-rendered HTML on / (>=120 visible-text characters without a blocking bot challenge)",
  },
  schema: {
    target: 'Homepage <script type="application/ld+json"> with an accurate schema.org @type',
  },
  mcp: {
    target:
      "Experimental remote MCP Server Card at the Streamable HTTP endpoint plus /server-card (or another unreserved URL); advertise its URL in /.well-known/ai-catalog.json with type application/mcp-server-card+json.",
    optional: "Skip if this site does not operate a remote MCP server.",
  },
  a2a: {
    target: "/.well-known/agent-card.json (A2A 1.0 card) or via /.well-known/ai-catalog.json",
    optional: "Skip if this site does not operate an A2A agent.",
  },
  api: {
    target:
      '/.well-known/api-catalog (RFC 9727 application/linkset+json) or Link: <schema-url>; rel="service-desc" to JSON OpenAPI',
    optional: "Skip if this site does not expose a public API.",
  },
  webmcp: {
    target:
      'Initial-HTML <form toolname="..." tooldescription="..."> or an inline registerTool() call on the API supported by your target browser. Chrome’s origin-trial documentation uses document.modelContext; window.toolManager is the Community Group draft API. Verify registration in your target browser; a scan pass is only static evidence.',
    optional: "Skip if this site has no browser-side WebMCP tools to expose.",
  },
  https: {
    target: "Valid HTTPS TLS and Strict-Transport-Security header with max-age > 0",
  },
  oauth: {
    target:
      "/.well-known/oauth-protected-resource (RFC 9728) or /.well-known/oauth-authorization-server (RFC 8414)",
    optional: "Skip if this site does not operate an OAuth service.",
  },
  security: {
    target:
      "/.well-known/security.txt (RFC 9116 with real mailto:/https:// Contact and future ISO 8601 Expires)",
  },
  payments: {
    target: "HTTP 402 response with base64-encoded x402 v2 PAYMENT-REQUIRED header",
    optional: "Skip if this product does not charge per HTTP call.",
  },
};

export function buildAgentFixPrompt(report: Report): string | null {
  const checks = report.blocks.flatMap((block) => block.checks);
  const actionable = checks
    .filter((check) => check.status === "fail" || check.status === "partial")
    .sort((a, b) => b.max - b.points - (a.max - a.points));
  if (!actionable.length) return null;
  const notEvaluable = checks.filter((check) => check.status === "not-evaluable");
  const items = actionable.map((check, index) => {
    const info = CHECK_TARGETS[check.id];
    const statusLabel = check.status === "partial" ? "Partial" : "Not detected";
    const available = check.max - check.points;
    const hasUnreadableSource =
      check.status === "partial" &&
      check.evidence.includes("Could not evaluate these sampled sources:");
    const lines = [
      `${index + 1}. ${check.label} (${statusLabel}, ${check.points}/${check.max}, +${available} pts)`,
      ...(info ? [`   - Target: ${info.target}`] : []),
      `   - Action: ${line(check.fix)}`,
      ...(hasUnreadableSource
        ? [
            "   - Note: Some sampled URLs for this check could not be evaluated (HTTP error, timeout or bot challenge). Verify access restrictions before creating or overwriting files.",
          ]
        : []),
      ...(info?.optional ? [`   - Optional: ${info.optional}`] : []),
      `   - Reference: ${check.source}`,
    ];
    return lines.join("\n");
  });
  const skipped = notEvaluable.length
    ? `\n\nNot evaluable in this scan (do not overwrite without verifying access restrictions first):\n${notEvaluable
        .map((check) => `- ${check.label}`)
        .join("\n")}`
    : "";
  return `Update ${report.domain} (${report.origin}) to address the failed and partial checks from its Ready for Agents Rubric v${report.rubricVersion ?? RUBRIC_VERSION} scan (${report.score}/100 on ${report.scannedAt.slice(0, 10)}).

Rules:
- Inspect this repository first and follow its existing framework, routing and hosting conventions.
- Only publish signals backed by real site content or running services. Never invent prices, endpoints, MCP servers, A2A agents, OAuth issuers or x402 payments.
- Skip any check marked optional below if this site does not offer that capability.
- After deploying, re-scan ${SITE_URL}/report/${report.domain} to verify the public signals.

Checks to address (${actionable.length}):

${items.join("\n\n")}${skipped}\n`;
}

export function generateFiles(report: Report): GeneratedFile[] {
  const { metadata, origin } = report;
  const name = line(metadata.name) || report.domain;
  const description =
    line(metadata.description) || "TODO: add a factual one-sentence description of your service.";
  const groups: Record<string, { title: string; url: string }[]> = {};
  const links = metadata.links.length ? metadata.links : [{ title: "Home", url: `${origin}/` }];
  for (const link of links.slice(0, 16)) {
    const url = new URL(link.url);
    const category = /docs|documentation|reference/.test(url.pathname)
      ? "Documentation"
      : /pricing/.test(url.pathname)
        ? "Pricing"
        : /blog|changelog/.test(url.pathname)
          ? "Updates"
          : "Product";
    const target = url.origin === origin ? url.pathname : url.href;
    groups[category] ??= [];
    groups[category].push({
      title: link.title,
      url: target.replace(/[()\s]/g, (char) => encodeURIComponent(char)),
    });
  }
  const llms = `# ${name}\n\n> ${description}\n\nBase URL: ${origin}/\n\n${Object.entries(groups)
    .map(
      ([group, entries]) =>
        `## ${group}\n\n${entries.map((entry) => `- [${label(entry.title)}](${entry.url})`).join("\n")}`,
    )
    .join("\n\n")}\n`;
  const prices = `# ${name} Pricing\n\n> Editorial draft. Verify every price, limit and billing term before publishing.\n\nSource: ${metadata.links.find((l) => /\/pricing\/?$/.test(new URL(l.url).pathname))?.url ?? "TODO: add the URL of your public pricing page."}\nSource scan date (UTC): ${report.scannedAt.slice(0, 10)}\n\n| Plan | Price | Billing | Included limits | Overages |\n| --- | --- | --- | --- | --- |\n| TODO: real plan name | TODO: price and currency | TODO: billing period | TODO: included limits | TODO: overage policy |\n\n${
    metadata.pricingExcerpt
      ? `## Detected pricing excerpts (unverified)\n\n${metadata.pricingExcerpt
          .split("\n")
          .map((text) => `- ${line(text)}`)
          .join("\n")}\n\n`
      : ""
  }## Terms to confirm\n\n- TODO: taxes, regional pricing and cancellation terms.\n- Keep this file synchronized with the public pricing page.\n`;
  const a2a = JSON.stringify(
    {
      name,
      description,
      version: "TODO: actual agent release version",
      provider: { organization: name, url: origin },
      supportedInterfaces: [
        {
          url: `${origin}/REPLACE-WITH-REAL-A2A-ENDPOINT`,
          protocolBinding: "JSONRPC",
          protocolVersion: "1.0",
        },
      ],
      capabilities: {},
      defaultInputModes: ["text/plain"],
      defaultOutputModes: ["text/plain"],
      skills: [
        {
          id: "replace-with-real-skill",
          name: "TODO: real skill name",
          description: "TODO: describe an implemented agent capability, not a planned feature.",
          tags: ["replace-me"],
          examples: ["TODO: a real supported request"],
        },
      ],
    },
    null,
    2,
  );
  const namespace = report.domain.split(".").reverse().join(".");
  const candidateName = `${namespace}/replace-with-server-name`;
  const mcpName =
    candidateName.length <= 200 ? candidateName : "com.example/replace-with-server-name";
  const descriptionChars = Array.from(description);
  const mcpDescription =
    descriptionChars.length > 100
      ? `${descriptionChars.slice(0, 99).join("").trimEnd()}…`
      : description;
  const mcp = JSON.stringify(
    {
      $schema: "https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json",
      name: mcpName,
      description: mcpDescription,
      version: "TODO: actual server release version",
      remotes: [
        {
          type: "streamable-http",
          url: `${origin}/REPLACE-WITH-REAL-MCP-ENDPOINT`,
        },
      ],
    },
    null,
    2,
  );
  return [
    {
      name: "llms.txt",
      path: "/llms.txt",
      content: llms,
      warning:
        'Review detected links and prefer clean Markdown destinations. Add <link rel="describedby" href="/llms.txt"> to your site.',
    },
    {
      name: "pricing.md",
      path: "/pricing.md",
      content: prices,
      warning:
        "An editorial template, not verified commercial terms. Replace every TODO and confirm all prices before publishing.",
    },
    {
      name: "agent-card.json",
      path: "/.well-known/agent-card.json",
      content: `${a2a}\n`,
      warning:
        "Only publish if you operate an A2A agent. Replace the endpoint, skill and agent release placeholders. Confirm the transport, protocol version, capabilities and modes against your running agent. This draft does not create a server. JSONRPC and protocol version 1.0 are editable examples.",
    },
    {
      name: "mcp.json",
      path: "/.well-known/mcp.json",
      pathLabel: "Example URL:",
      content: `${mcp}\n`,
      warning:
        "Experimental MCP Server Card draft. Publish only if you operate a remote MCP server. Replace the server name, version and endpoint placeholders and confirm the transport (streamable-http or sse). The draft recommends serving the card at your Streamable HTTP endpoint plus /server-card; /.well-known/mcp.json is only an example URL. Advertise the URL in /.well-known/ai-catalog.json with an identifier and type application/mcp-server-card+json. Serve the card with that media type. This file does not create a server.",
    },
  ];
}
