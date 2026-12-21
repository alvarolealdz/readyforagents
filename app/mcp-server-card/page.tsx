import { StandardLanding, standardMetadata } from "@/components/standard-landing";

const standard = {
  path: "/mcp-server-card",
  title: "MCP server card validator",
  description:
    "Check whether your domain publishes a discoverable card for a remote Model Context Protocol (MCP) server.",
} as const;

export const metadata = standardMetadata(standard);

export default function McpServerCardPage() {
  return (
    <StandardLanding standard={standard} showReportExample>
      <h2>What the validator checks</h2>
      <p>
        An MCP server card describes a server and how clients can reach it. A card earns 10 points
        if it declares the v1 schema URI, a namespaced name, a description, a version and at least
        one SSE or Streamable HTTP remote with a concrete HTTP(S) URL. Legacy MCP cards found
        through a catalog are reported as found but earn zero points. This is a structural check:
        the scanner does not connect to the server, call tools or validate the full schema.
      </p>
      <h2>Where the scanner looks</h2>
      <p>
        The scanner starts with <code>/.well-known/ai-catalog.json</code>, as described in the{" "}
        <a href="https://github.com/modelcontextprotocol/ext-server-card/blob/main/docs/discovery.md">
          MCP Server Card discovery draft
        </a>
        . It also looks for a catalog advertised by an <code>ai-catalog</code> link on the homepage.
        It checks eligible inline cards and samples up to two linked MCP cards across those
        catalogs. When no card qualifies, the scanner may also probe{" "}
        <code>/.well-known/mcp/catalog.json</code>, <code>/.well-known/mcp/server-card.json</code>{" "}
        and <code>/.well-known/mcp-server-card</code>. These fallback URLs are compatibility checks,
        not standard discovery locations.
      </p>
      <h2>See a published card</h2>
      <p>
        The <a href="https://www.tldraw.com/.well-known/ai-catalog.json">tldraw AI Catalog</a> links
        to its <a href="https://www.tldraw.com/api/app/mcp/server-card">public server card</a>,
        which declares a Streamable HTTP remote. If you’re looking for servers to use rather than
        publishing your own card, browse <a href="https://mcpdistrict.com">MCP District</a>.
      </p>
    </StandardLanding>
  );
}
