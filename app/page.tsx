import type { Metadata } from "next";
import Link from "next/link";
import { Faq, freeQuestion, JsonLd } from "@/components/faq";
import { ScanForm } from "@/components/scan-form";
import { exampleReport } from "@/lib/example";
import { publicAlternates } from "@/lib/seo";
import { blockScore } from "@/lib/types";

const title = "AI agent readiness checker";
const description =
  "See which discovery files, readable pages and protocol metadata we detect. Get a 0–100 checklist score and editable drafts.";

export const metadata: Metadata = {
  title: { absolute: `${title} · Ready for Agents` },
  alternates: publicAlternates("/"),
};

const questions = [
  {
    question: "What does the AI agent readiness checker look for?",
    answer:
      "Public signals in four groups: discovery files and links, public content, protocol declarations, and trust and payment signals. It does not test what an agent can do.",
  },
  {
    question: "What does the score mean?",
    answer:
      "It is a 0–100 checklist score across four 25-point blocks. It is not a security audit or protocol certification.",
  },
  freeQuestion,
];

const blocks = [
  ["Discovery files and links", "robots.txt, sitemaps, llms.txt and discovery links."],
  ["Public content", "Clean Markdown, readable pricing, server HTML and JSON-LD."],
  ["Protocol declarations", "MCP, A2A, API catalogs and WebMCP."],
  ["Trust and payment signals", "HTTPS, OAuth metadata, security contacts and optional x402."],
];

const exampleCheck = exampleReport.blocks
  .flatMap((block) => block.checks)
  .find((check) => check.id === "robots");

export default function Home() {
  return (
    <>
      <section className="home-hero" id="scan">
        <div className="hero-main">
          <h1>{title}</h1>
          <p className="hero-description">{description}</p>
          <ScanForm webMcp />
          <p className="hero-note">
            Checks public signals only. We don’t test what an agent can do.
            <br className="mobile-only" />{" "}
            <Link href="/methodology">Here’s exactly what we measure.</Link>
          </p>
        </div>
        <aside className="example-preview" aria-labelledby="example-preview-title">
          <div className="example-preview-heading">
            <div>
              <h2 id="example-preview-title">Example report</h2>
              <p>Illustrative data, not a live scan.</p>
            </div>
            <span className="example-preview-score">
              <span className="sr-only">Public signal score: </span>
              <strong>{exampleReport.score}</strong>/100
            </span>
          </div>
          <ul className="example-preview-blocks">
            {exampleReport.blocks.map((block, i) => (
              <li key={block.id}>
                <span className="block-index" aria-hidden="true">
                  0{i + 1}
                </span>
                <span>{block.label}</span>
                <strong>{blockScore(block)}/25</strong>
              </li>
            ))}
          </ul>
          {exampleCheck && (
            <details className="example-preview-check">
              <summary>{exampleCheck.label}</summary>
              <p>{exampleCheck.evidence}</p>
              <a href={exampleCheck.source} rel="noreferrer" target="_blank">
                {exampleCheck.sourceLabel ?? "Specification / proposal"} ↗
              </a>
              {exampleCheck.additionalSources?.map((source) => (
                <span key={source.url}>
                  {" "}
                  <a href={source.url} rel="noreferrer" target="_blank">
                    {source.label} ↗
                  </a>
                </span>
              ))}
            </details>
          )}
          <Link className="text-link" href="/example">
            <span className="text-link-label">Open the full example</span>
            <span aria-hidden="true">→</span>
          </Link>
        </aside>
      </section>
      <section className="home-blocks" id="methodology" aria-labelledby="blocks-title">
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
              <Link href="/agent-card">agent-card.json validator and A2A generator</Link>
            </li>
            <li>
              <Link href="/pricing-md">pricing.md checker and generator</Link>
            </li>
            <li>
              <Link href="/mcp-server-card">MCP server card validator</Link>
            </li>
            <li>
              <Link href="/webmcp-x402">WebMCP and x402 checker</Link>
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
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "SoftwareApplication",
          inLanguage: "en",
          name: "Ready for Agents",
          url: "https://readyforagents.dev",
          description,
          applicationCategory: "DeveloperApplication",
          operatingSystem: "Any",
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        }}
      />
      <Faq questions={questions} />
    </>
  );
}
