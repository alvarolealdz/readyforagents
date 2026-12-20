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
      <time className="mono blog-date" dateTime={mcpPost.date}>
        {mcpPost.dateLabel}
      </time>
      <h1>{mcpPost.title}</h1>
      <p className="lead">
        On December 17, 2026, the{" "}
        <a href="https://blog.modelcontextprotocol.io/posts/swift-sdk-tier-1/">
          Model Context Protocol (MCP) project announced Swift SDK 1.0
        </a>
        . The release reached Tier 1 and includes Server Cards, which the announcement still labels
        beta. If you already run a remote MCP server, check that someone can find its card starting
        with just your domain, regardless of which SDK you use.
      </p>

      <h2>1. Link to the card from your domain</h2>
      <p>
        The{" "}
        <a href="https://github.com/modelcontextprotocol/ext-server-card/blob/main/docs/discovery.md">
          MCP discovery draft (as of December 20, 2026)
        </a>{" "}
        suggests publishing an AI Catalog at <code>/.well-known/ai-catalog.json</code>. For a linked
        card, give the catalog entry an <code>identifier</code>, set <code>type</code> to{" "}
        <code>application/mcp-server-card+json</code> and put the card’s URL in <code>url</code>,
        not the MCP transport URL.
      </p>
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
        Protocols / Tools. As of December 20, 2026, our{" "}
        <Link href="/mcp-server-card">server card check</Link> looks for the v1 schema URI, a
        namespaced name, a description, a version and a concrete HTTP(S) remote for Streamable HTTP
        or SSE. The scanner samples at most the first linked card per catalog, so check that entry’s
        URL first if a card you expect isn’t detected.
      </p>
      <p>
        A detected card tells you the scanner found public metadata. It does not test the
        connection, sign in or call tools. Use an MCP client to test the endpoint separately.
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
