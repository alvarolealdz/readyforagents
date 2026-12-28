import Link from "next/link";
import { blog, blogMetadata, blogOrigin, mcpPost } from "../posts";

export const metadata = blogMetadata(mcpPost, mcpPost.date);

export default function McpServerCardPost() {
  const url = blogOrigin + mcpPost.path;

  return (
    <article className="prose blog">
      <p className="blog-back">
        <Link href={blog.path}>← Blog</Link>
      </p>
      <h1>{mcpPost.title}</h1>
      <time className="blog-date" dateTime={mcpPost.date}>
        {mcpPost.dateLabel}
      </time>
      <p className="lead">
        On December 17, 2026, the{" "}
        <a href="https://blog.modelcontextprotocol.io/posts/swift-sdk-tier-1/">
          Model Context Protocol (MCP) project announced Swift SDK 1.0
        </a>
        . The release reached Tier 1 and includes Server Cards, which the announcement still labels
        beta. If you already run a remote MCP server, check that someone can find its card starting
        with just your domain, regardless of which SDK you use.
      </p>

      <h2>1. Publish the card and link to it from your domain</h2>
      <p>
        Host your server card as public JSON at a URL such as{" "}
        <code>https://example.com/mcp/server-card</code>. In the card’s <code>remotes</code> array,
        give each remote its transport type and endpoint URL. For Streamable HTTP, use{" "}
        <code>streamable-http</code> and your actual MCP endpoint, such as{" "}
        <code>https://example.com/mcp</code>.
      </p>
      <p>
        The{" "}
        <a href="https://github.com/modelcontextprotocol/ext-server-card/blob/main/docs/discovery.md">
          MCP discovery draft
        </a>{" "}
        describes how to advertise that card. Serve a catalog like this at{" "}
        <code>/.well-known/ai-catalog.json</code>, replacing the example identifier and URL with
        your own. The catalog entry’s <code>url</code> is the card URL, not the MCP endpoint. Use
        either <code>url</code> for a linked card or <code>data</code> for a complete inline card,
        not both.
      </p>
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex lint/a11y/useSemanticElements: The named preformatted region needs keyboard focus to scroll. */}
      <pre tabIndex={0} role="region" aria-label="Example ai-catalog.json">
        <code>{`{
  "specVersion": "1.0",
  "entries": [{
    "identifier": "urn:air:example.com:mcp:weather",
    "type": "application/mcp-server-card+json",
    "url": "https://example.com/mcp/server-card"
  }]
}`}</code>
      </pre>
      <p>
        For an example checked on December 20, 2026, open{" "}
        <a href="https://www.tldraw.com/.well-known/ai-catalog.json">tldraw’s public catalog</a>.
        Its entry links to{" "}
        <a href="https://www.tldraw.com/api/app/mcp/server-card">the public card</a>, and the card’s{" "}
        <code>remotes</code> array points to the separate Streamable HTTP endpoint at{" "}
        <code>/api/app/mcp</code>.
      </p>

      <h2>2. Check the public metadata, then test the connection</h2>
      <p>
        <Link href="/#scan">Scan your domain</Link> and look for <strong>MCP discovery</strong> in
        Protocols / Tools. Our <Link href="/mcp-server-card">server card check</Link> looks for{" "}
        <code>https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json</code> in{" "}
        <code>$schema</code>, a namespaced name such as <code>com.example/weather</code>, a nonempty
        description and version, and at least one <code>streamable-http</code> or <code>sse</code>{" "}
        remote with a concrete HTTP(S) URL.
      </p>
      <p>
        The scanner checks eligible inline cards and fetches at most one linked card per catalog:
        the first MCP Server Card entry with a nonempty identifier and a URL rather than inline
        data. If that card can’t be fetched or doesn’t pass the check, the scanner checks
        compatibility locations instead of fetching the next link in the same catalog.
      </p>
      <p>
        A passing check means the scanner recognized the card’s structure. It does not validate the
        full schema, connect to the endpoint, sign in or call tools. Test the endpoint separately
        with an MCP client.
      </p>
      <p>
        If your server is listed on MCP District, look for it in the{" "}
        <a href="https://mcpdistrict.com/weekly-checks">weekly MCP check results</a>, which show the
        latest dated status for each included listing. The{" "}
        <a href="https://mcpdistrict.com/methodology#results">MCP District methodology</a> explains
        the statuses. These checks test a connection, not your server card.
      </p>

      <script
        type="application/ld+json"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: first-party JSON-LD with HTML delimiters escaped.
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Article",
            headline: mcpPost.title,
            description: mcpPost.description,
            datePublished: mcpPost.date,
            inLanguage: "en",
            url,
            mainEntityOfPage: url,
            publisher: { "@type": "Organization", name: "Ready for Agents", url: blogOrigin },
          }).replace(/</g, "\\u003c"),
        }}
      />
    </article>
  );
}
