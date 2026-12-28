import type { Metadata } from "next";
import Link from "next/link";
import { DuelForm } from "@/components/duel-form";
import { duelPath } from "@/lib/duel";
import { publicAlternates } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Domain Duel: Compare public agent signals",
  description:
    "Compare two domains side by side across four blocks of public agent signals and share the result.",
  alternates: publicAlternates("/duel"),
};

const examples = [
  ["stripe.com", "paypal.com"],
  ["github.com", "gitlab.com"],
] as const;

export default function DuelPage() {
  return (
    <div className="duel-page">
      <section className="duel-intro">
        <h1>Compare two domains’ public agent signals.</h1>
        <p>See where your site leads or trails a competitor across the same 100-point checklist.</p>
        <DuelForm />
        <p className="duel-examples">
          Try a pair:{" "}
          {examples.map(([a, b]) => (
            <Link className="text-link" href={duelPath(a, b)} key={a}>
              {a} vs {b}
            </Link>
          ))}
        </p>
      </section>
      <section className="duel-explainer">
        <h2>What the duel compares</h2>
        <p>
          Two public HTTPS scans check the same four blocks: Discovery, Content for agents,
          Protocols / Tools, and Trust / Payments. Compare the points each domain earned, then
          download a dated card to share.
        </p>
        <Link href="/methodology" className="text-link">
          How scoring works
        </Link>
      </section>
    </div>
  );
}
