import type { Report } from "./types";

export type GeneratedFile = { name: string; path: string; content: string; warning: string };
const line = (text: string) =>
  text
    .replace(/[\r\n]+/g, " ")
    .replace(/[<>[\]`]/g, "")
    .trim();
const label = (text: string) => line(text).replace(/[()]/g, "");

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
  ];
}
