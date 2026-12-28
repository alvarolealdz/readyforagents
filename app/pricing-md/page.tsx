import { StandardLanding, standardMetadata } from "@/components/standard-landing";

const standard = {
  path: "/pricing-md",
  title: "pricing.md checker and generator",
  description:
    "Check whether your site serves readable pricing Markdown and draft a pricing.md file from the terms you actually offer.",
} as const;

const questions = [
  {
    question: "Is pricing.md a standard?",
    answer: "No. It is an emerging convention, not a formal standard.",
  },
  {
    question: "Does the checker verify my prices?",
    answer:
      "No. Neither the Markdown check nor the linked pricing page check verifies commercial terms.",
  },
];

export const metadata = standardMetadata(standard);

export default function PricingMdPage() {
  return (
    <StandardLanding standard={standard} questions={questions}>
      <h2>What the checker looks for</h2>
      <p>
        <code>pricing.md</code> is an emerging convention, not a formal standard. The scanner
        requests <code>/pricing.md</code> and looks for readable Markdown or plain text. No
        particular headings, tables or price syntax are required. Price-like text on a linked
        pricing page can earn partial credit. Neither check verifies commercial terms.
      </p>
      <h2>See a published file</h2>
      <p>
        <a href="https://resend.com/pricing.md">Resend’s pricing.md</a> puts the plan, price,
        monthly email allowance and overage in separate columns. That makes it clear what’s included
        and what costs extra without copying a sales page.
      </p>
      <h2>Generate a draft without inventing prices</h2>
      <p>
        Open the file drafts in your report and select <code>pricing.md</code>. The draft leaves
        plan terms as TODOs and labels any detected excerpts as unverified. Fill in your actual
        prices, currency, billing periods, limits and overages where applicable. Publish the file at{" "}
        <code>/pricing.md</code>, keep it in sync with your pricing page and re-scan.
      </p>
    </StandardLanding>
  );
}
