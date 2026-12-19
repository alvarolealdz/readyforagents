import Link from "next/link";
import { ScanForm } from "@/components/scan-form";

const blocks = [
  ["Discovery", "Can agents find you?", "robots.txt, sitemaps, llms.txt and discovery links."],
  [
    "Content for agents",
    "Can they understand you?",
    "Clean Markdown, readable pricing, server HTML and JSON-LD.",
  ],
  [
    "Protocols / Tools",
    "Can they work with you?",
    "MCP, A2A, API catalogs and declarative WebMCP.",
  ],
  [
    "Trust / Payments",
    "Are the rules clear?",
    "HTTPS, OAuth metadata, security contacts and optional x402.",
  ],
];

export default function Home() {
  return (
    <>
      <section className="home-hero">
        <div className="hero-main">
          <span className="eyebrow">
            <span className="tiny-square" aria-hidden="true" /> THE PUBLIC WEBSITE CHECK
          </span>
          <h1>
            A clearer path
            <br />
            from website to agent.
          </h1>
          <p className="hero-description">
            Find out what AI agents can discover, read and use on your site. Get a transparent
            score—and the files to improve it.
          </p>
          <ScanForm />
          <p className="hero-note">
            A readiness check, not a security audit.
            <br className="mobile-only" />{" "}
            <Link href="/methodology">Here’s exactly what we measure.</Link>
          </p>
        </div>
        <aside className="hero-output" aria-label="What your report includes">
          <div className="output-heading">
            <span className="eyebrow">YOUR OUTPUT</span>
            <span className="mono">01—04</span>
          </div>
          <h2>
            Less guesswork.
            <br /> A useful starting point.
          </h2>
          <div className="output-list">
            <div>
              <span className="output-symbol">↗</span>
              <div>
                <strong>One score, every signal</strong>
                <p>
                  0–100, split into four equal blocks.
                  <br /> See the evidence behind each check.
                </p>
              </div>
            </div>
            <div>
              <span className="output-symbol">↓</span>
              <div>
                <strong>Missing files, drafted</strong>
                <p>
                  Generate llms.txt, pricing.md and
                  <br /> an A2A card. Edit, copy, publish.
                </p>
              </div>
            </div>
            <div>
              <span className="output-symbol">↗</span>
              <div>
                <strong>A report you can share</strong>
                <p>
                  A public link and an embeddable badge.
                  <br /> No account required, for anyone.
                </p>
              </div>
            </div>
          </div>
          <Link className="text-link" href="/example">
            See an example report <span aria-hidden="true">→</span>
          </Link>
        </aside>
      </section>
      <section className="home-blocks" aria-labelledby="blocks-title">
        <div className="section-heading">
          <div>
            <span className="eyebrow">A TRANSPARENT RUBRIC</span>
            <h2 id="blocks-title">Four questions worth answering.</h2>
          </div>
          <span className="muted mono">4 blocks × 25 points</span>
        </div>
        <div className="four-columns">
          {blocks.map(([name, question, description], i) => (
            <article key={name}>
              <span className="block-index">0{i + 1}</span>
              <h3>{name}</h3>
              <p className="block-question">{question}</p>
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
          <span className="eyebrow">DIAGNOSIS → DRAFT</span>
          <h2>Don’t stop at a score.</h2>
          <p>
            Turn detected metadata into editable files. We keep unknown prices and endpoints as
            clear placeholders—not made-up facts.
          </p>
          <Link href="/methodology#generators" className="text-link">
            How the generators work →
          </Link>
        </div>
        <div className="code-preview">
          <div>
            <span className="file-symbol" aria-hidden="true">
              ↳
            </span>
            <code>llms.txt</code>
            <span>EXAMPLE TEMPLATE</span>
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
            "@type": "WebApplication",
            name: "Ready for Agents",
            url: "https://readyforagents.dev",
            description:
              "Free public website agent readiness scanner with transparent evidence and editable agent files.",
            applicationCategory: "DeveloperApplication",
            operatingSystem: "Web",
            offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
          }),
        }}
      />
    </>
  );
}
