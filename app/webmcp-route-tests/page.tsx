import Link from "next/link";
import { standardMetadata } from "@/components/standard-landing";

export const metadata = standardMetadata({
  path: "/webmcp-route-tests",
  title: "WebMCP Route Tests",
  description:
    "Use Playwright and pinned Chrome to compare registered WebMCP tools and input schemas after route changes, without invoking tools.",
});

const guide =
  "https://github.com/alvarolealdz/readyforagents/tree/main/packages/webmcp-route-tests#readme";
const example = `~ /results · details
  before: query is a string
  after:  query is a number
- /results · results_legacy removed`;

export default function WebMcpRouteTestsPage() {
  return (
    <article className="prose">
      <h1>WebMCP Route Tests</h1>
      <p className="lead">
        Catch WebMCP tools that disappear or change schema after navigation. Run the Playwright
        reporter in your own CI against a local or staging build.
      </p>
      <p>
        <a href={guide}>Read the setup guide and get the reporter</a>
      </p>
      <h2>Compare the same routes across builds</h2>
      <ol>
        <li>Capture a baseline after your app finishes registering tools on each route.</li>
        <li>Run the same Playwright checkpoints on your candidate build in pinned Chrome.</li>
        <li>
          Review the CI diff. A missing route or tool, changed input schema, or unavailable capture
          fails the check; additions are reported without failing it.
        </li>
      </ol>
      <p>
        Abbreviated report: <code>~</code> marks a schema change and <code>-</code> marks a removal.
      </p>
      <pre>
        <code>{example}</code>
      </pre>
      <h2>What it reads</h2>
      <p>
        The reporter reads the browser’s live registry: declarative forms and tools registered
        through legacy <code>document.modelContext</code> or the draft{" "}
        <code>window.toolManager</code>. It never invokes a tool or submits a form. An unavailable
        registry is reported separately from a route with no tools.
      </p>
      <p>
        WebMCP is experimental in Chrome. See the{" "}
        <a href="https://webmachinelearning.github.io/webmcp/">December 18, 2026 draft</a> and the{" "}
        <a href="https://groups.google.com/a/chromium.org/g/blink-dev/c/OMJgebyjV8E">
          December 11, 2026 origin trial discussion
        </a>
        . The setup guide lists the exact Chrome for Testing build and flags verified by the
        fixtures.
      </p>
      <p>
        Just checking a public homepage for WebMCP markup?{" "}
        <Link href="/webmcp-x402">See what the public scanner can detect.</Link>
      </p>
    </article>
  );
}
