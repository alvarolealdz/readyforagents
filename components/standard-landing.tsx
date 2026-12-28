import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Faq, freeQuestion, JsonLd, type Question } from "@/components/faq";
import { publicAlternates } from "@/lib/seo";

type Standard = {
  path: `/${string}`;
  title: string;
  description: string;
};

export function standardMetadata({ path, title, description }: Standard): Metadata {
  return {
    title,
    description,
    alternates: publicAlternates(path),
  };
}

export function StandardLanding({
  standard: { path, title, description },
  children,
  questions,
  showReportExample = false,
}: {
  standard: Standard;
  children: ReactNode;
  questions: Question[];
  showReportExample?: boolean;
}) {
  return (
    <article className="prose">
      <h1>{title}</h1>
      <p className="lead">{description}</p>
      <p>
        <Link href="/#scan">Scan your website</Link> or{" "}
        {showReportExample ? (
          <Link href="/example">see an example report</Link>
        ) : (
          <Link href="/example#files">try the generator on the example report</Link>
        )}
        .
      </p>
      {children}
      <p>
        <Link href="/methodology">Read the scoring methodology and scan limits</Link>.
      </p>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: title,
          description,
          url: `https://readyforagents.dev${path}`,
          inLanguage: "en",
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "SoftwareApplication",
          name: title,
          description,
          url: `https://readyforagents.dev${path}`,
          inLanguage: "en",
          applicationCategory: "DeveloperApplication",
          operatingSystem: "Any",
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        }}
      />
      <Faq questions={[...questions, freeQuestion]} />
    </article>
  );
}
