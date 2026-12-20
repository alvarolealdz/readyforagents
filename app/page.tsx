import type { Metadata } from "next";
import Link from "next/link";
import { ScanForm } from "@/components/scan-form";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const blocks = [
  ["Discovery files and links", "robots.txt, sitemaps, llms.txt and discovery links."],
  ["Public content", "Clean Markdown, readable pricing, server HTML and JSON-LD."],
  ["Protocol declarations", "MCP, A2A, API catalogs and declarative WebMCP."],
  ["Trust and payment signals", "HTTPS, OAuth metadata, security contacts and optional x402."],
];

export default function Home() {
  return (
    <>
      <section className="home-hero" id="scan">
        <div className="hero-main">
          <h1>Check your website’s public agent signals.</h1>
          <p className="hero-description">
            See which discovery files, readable pages and protocol metadata we detect. Get a 0–100
            checklist score and editable drafts.
          </p>
          <ScanForm />
          <p className="hero-note">
            Checks public signals only. We don’t test what an agent can do.
            <br className="mobile-only" />{" "}
            <Link href="/methodology">Here’s exactly what we measure.</Link>
          </p>
        </div>
        <aside className="hero-output" aria-label="What your report includes">
          <h2>What you’ll get</h2>
          <div className="output-list">
            <div>
              <div>
                <strong>One score across four blocks</strong>
                <p>
                  0–100, split into four equal blocks.
                  <br /> See the evidence behind each check.
                </p>
              </div>
            </div>
            <div>
              <div>
                <strong>Editable file drafts.</strong>
                <p>
                  Create drafts for llms.txt, pricing.md and an A2A card. Review each before
                  publishing.
                </p>
              </div>
            </div>
            <div>
              <div>
                <strong>A report you can share</strong>
                <p>
                  A public link and an embeddable badge.
                  <br /> No account required.
                </p>
              </div>
            </div>
          </div>
          <Link className="text-link" href="/example">
            <span className="text-link-label">See an example report</span>
            <span aria-hidden="true">→</span>
          </Link>
        </aside>
      </section>
      <section className="home-blocks" aria-labelledby="blocks-title">
        <div className="section-heading">
          <div>
            <h2 id="blocks-title">Four blocks of public signals.</h2>
          </div>
          <span className="muted rubric-points">25 points per block</span>
        </div>
        <div className="four-columns">
          {blocks.map(([name, description]) => (
            <article key={name}>
              <h3>{name}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
        <p className="home-disclaimer">
          You don’t need every protocol to have a useful website. The score is a fixed checklist,
          not a universal definition of “ready”.
        </p>
      </section>
      <section className="home-files">
        <div>
          <h2>Don’t stop at a score.</h2>
          <p>
            Turn detected metadata into editable files. We keep unknown prices and endpoints as
            clear placeholders, never made-up facts.
          </p>
          <ul className="standard-links">
            <li>
              <Link href="/llms-txt">llms.txt checker and generator</Link>
            </li>
            <li>
              <Link href="/agent-card">A2A agent card validator and generator</Link>
            </li>
            <li>
              <Link href="/pricing-md">pricing.md checker and generator</Link>
            </li>
            <li>
              <Link href="/mcp-server-card">MCP server card validator</Link>
            </li>
            <li>
              <Link href="/webmcp-x402">WebMCP and x402 readiness check</Link>
            </li>
          </ul>
          <Link href="/methodology#generators" className="text-link">
            <span className="text-link-label">How the generators work</span>
            <span aria-hidden="true">→</span>
          </Link>
        </div>
        <div className="code-preview">
          <div>
            <code>llms.txt</code>
            <span>Example template</span>
          </div>
          <pre>
            <code>
              {
                "# Your website\n\n> A concise, factual description.\n\nBase URL: https://yourwebsite.com/\n\n## Documentation\n- [Getting started](/docs)"
              }
            </code>
          </pre>
        </div>
      </section>
      <script
        type="application/ld+json"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: static first-party JSON-LD, no user or remote input.
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "SoftwareApplication",
            name: "Ready for Agents",
            url: "https://readyforagents.dev",
            description:
              "Free public website signal checklist with observed evidence and editable file drafts.",
            applicationCategory: "DeveloperApplication",
            operatingSystem: "Any",
            offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
          }),
        }}
      />
    </>
  );
}
