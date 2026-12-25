import Link from "next/link";
import { aiCatalogSoft404Post, blog, blogMetadata, blogOrigin } from "../posts";

export const metadata = blogMetadata(aiCatalogSoft404Post, aiCatalogSoft404Post.date);

export default function AiCatalogSoft404Post() {
  const post = aiCatalogSoft404Post;
  const url = blogOrigin + post.path;

  return (
    <article className="prose blog">
      <p className="blog-back">
        <Link href={blog.path}>← Blog</Link>
      </p>
      <h1>{post.title}</h1>
      <time className="blog-date" dateTime={post.date}>
        {post.dateLabel}
      </time>
      <p className="lead">
        On December 23, 2026, Neuronto published its{" "}
        <a href="https://huggingface.co/datasets/AgenticResourceDiscovery/agent-web-census">
          Agent Web Census dataset
        </a>
        . Its sweep, which ended December 11, found an ARD manifest, A2A agent card or MCP server
        card on 3,085 of the one million Tranco domains checked. An HTML page that returned HTTP 200
        didn’t count as an agent file. That’s worth checking on your own site before you announce a
        catalog or card.
      </p>
      <p>
        On December 14,{" "}
        <a href="https://developers.googleblog.com/en/connecting-the-agentic-web-with-ard-and-ai-catalog/">
          Google Cloud described two complementary discovery specifications
        </a>
        . A draft <a href="https://ai-catalog.io/">AI Catalog</a> at{" "}
        <code>/.well-known/ai-catalog.json</code> lists resources such as MCP Server Cards, A2A
        Agent Cards, plugins and skills. Agentic Resource Discovery (ARD) builds on it with
        search-ready manifests at <code>/.well-known/ard.json</code>. Google cites the SAP Agent
        Gateway, now generally available, as an implementation of both.
      </p>
      <p>
        The <a href="https://desvela.ai/census/2026-12/">December 2 Desvela census</a> used
        nonexistent paths to filter out catch-all servers. Across 99,998 of the Tranco top 100,000
        domains, 636 answered on the AI Catalog path, but only 217 served a file and only 200 had a
        valid catalog with at least one entry. On the A2A card path, 79 served a file out of 467
        that answered.
      </p>

      <h2>1. Return 404 for missing discovery files</h2>
      <p>
        Test a published file and a path you know is absent, replacing the example domain with your
        own. <code>curl -i</code> shows both the response headers and the body.
      </p>
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex lint/a11y/useSemanticElements: The named preformatted region needs keyboard focus to scroll. */}
      <pre tabIndex={0} role="region" aria-label="Compare a catalog with a missing file">
        <code>{`site=https://example.com
dir="$site/.well-known"
curl -i "$dir/ai-catalog.json"
curl -i "$dir/not-a-real.json"`}</code>
      </pre>
      <p>
        The published file should return HTTP 200 with a JSON body and a JSON content type. For the
        catalog, the AI Catalog guide recommends <code>application/ai-catalog+json</code>. The
        missing path should return HTTP 404. If it returns your home page or a not-found page with
        HTTP 200, that’s a soft 404. Exclude missing <code>/.well-known/</code> files from your
        site’s HTML fallback.
      </p>

      <h2>2. Check whether the scanner recognizes the card</h2>
      <p>
        <Link href="/#scan">Scan your domain</Link> and look for <strong>MCP discovery</strong> and{" "}
        <strong>A2A agent card</strong> under Protocols / Tools. Ready for Agents requests the
        well-known AI Catalog and A2A agent card directly. An HTML fallback won’t parse as a JSON
        object even if it returns HTTP 200. There is no separate AI Catalog check: these two results
        look for cards, including at other locations, so they don’t confirm that your catalog file
        is valid. The scanner doesn’t send a comparison request to a made-up path or check{" "}
        <code>ard.json</code>.
      </p>
      <p>
        The <Link href="/mcp-server-card">MCP server card</Link> and{" "}
        <Link href="/agent-card">A2A agent card</Link> checks look for recognizable card structure,
        not just JSON. See the <Link href="/methodology">methodology</Link> for what earns credit.
        Test the endpoint separately: this scan doesn’t connect to the declared service or run
        tools.
      </p>

      <script
        type="application/ld+json"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: first-party JSON-LD with HTML delimiters escaped.
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Article",
            headline: post.title,
            description: post.description,
            datePublished: post.date,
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
