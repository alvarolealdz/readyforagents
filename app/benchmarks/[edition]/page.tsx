import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MonthlyReportView } from "@/components/monthly-report-view";
import { formatEdition, readMonthlyEditions } from "@/lib/monthly-report";
import { publicAlternates } from "@/lib/seo";

export const dynamicParams = false;

export async function generateStaticParams() {
  return (await readMonthlyEditions()).map(({ snapshot }) => ({ edition: snapshot.edition }));
}

type Props = { params: Promise<{ edition: string }> };

async function getEdition(params: Props["params"]) {
  const { edition } = await params;
  const published = (await readMonthlyEditions()).find(
    ({ snapshot }) => snapshot.edition === edition,
  );
  if (!published) notFound();
  return published;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { snapshot } = await getEdition(params);
  return {
    title: `Agent Readiness Report: ${formatEdition(snapshot.edition)}`,
    description: `${snapshot.edition} results for ${snapshot.domains.length} developer and AI domains, with signal adoption, scoring methodology and a frozen JSON snapshot.`,
    alternates: publicAlternates(`/benchmarks/${snapshot.edition}`),
  };
}

export default async function MonthlyEditionPage({ params }: Props) {
  const published = await getEdition(params);
  return (
    <article className="prose benchmarks-page">
      <p className="monthly-back">
        <Link href="/benchmarks#editions">All report editions</Link>
      </p>
      <MonthlyReportView {...published} />
    </article>
  );
}
