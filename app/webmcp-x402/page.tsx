import Link from "next/link";
import { StandardLanding, standardMetadata } from "@/components/standard-landing";

const standard = {
  path: "/webmcp-x402",
  title: "WebMCP and x402 checker",
  description:
    "Check whether your home page declares a WebMCP tool and whether sampled responses advertise x402 v2 payment requirements.",
} as const;

const questions = [
  {
    question: "Does the WebMCP check run my JavaScript?",
    answer:
      "No. It does not run JavaScript, load external scripts, verify tool registration or submit forms.",
  },
  {
    question: "Does the x402 check make a payment?",
    answer: "No. It does not enumerate paid endpoints, verify payment terms or attempt a payment.",
  },
];

export const metadata = standardMetadata(standard);

export default function WebMcpX402Page() {
  return (
    <StandardLanding standard={standard} showReportExample questions={questions}>
      <h2>What the WebMCP check looks for</h2>
      <p>
        An initial homepage HTML form with non-empty <code>toolname</code> and{" "}
        <code>tooldescription</code> attributes earns 3 points. So does an inline script referencing{" "}
        <code>document.modelContext</code> or <code>navigator.modelContext</code>, or one that
        references <code>window.toolManager</code> and also names <code>registerTool</code>, as in
        the{" "}
        <a href="https://webmachinelearning.github.io/webmcp/">
          December 24, 2026 Community Group draft
        </a>
        . The{" "}
        <a href="https://github.com/webmachinelearning/webmcp/blob/main/declarative-api-explainer.md">
          WebMCP declarative explainer
        </a>{" "}
        shows those attributes on a flight search form. The scanner does not run JavaScript, load
        external scripts, verify tool registration or submit forms.
      </p>
      <p>
        To verify live registration after navigation in your own browser tests, use{" "}
        <Link href="/webmcp-route-tests">WebMCP Route Tests</Link>.
      </p>
      <h2>What the x402 check looks for</h2>
      <p>
        The optional payment check earns 6 points when a sampled HTTP 402 response has a{" "}
        <code>PAYMENT-REQUIRED</code> header with the base64-encoded JSON shape described in the{" "}
        <a href="https://github.com/x402-foundation/x402/blob/main/specs/x402-specification-v2.md">
          x402 v2 specification
        </a>
        . The scanner checks for version 2, an HTTP(S) resource URL and at least one payment option.
        Each option must declare a scheme, asset and recipient, a CAIP-2-shaped network, an integer
        amount string and a positive integer timeout. The scanner does not enumerate paid endpoints,
        verify payment terms or attempt a payment.
      </p>
      <h2>Discovery metadata does not earn points</h2>
      <p>
        The scanner reports a JSON object at <code>/.well-known/x402</code> separately as an
        experimental discovery signal. The{" "}
        <a href="https://datatracker.ietf.org/doc/html/draft-hawkins-x402-dns-discovery-03#section-3">
          x402 domain discovery Internet-Draft
        </a>{" "}
        describes this file. The scanner does not validate the manifest against the draft, and
        serving it is not a substitute for a qualifying payment header.
      </p>
    </StandardLanding>
  );
}
