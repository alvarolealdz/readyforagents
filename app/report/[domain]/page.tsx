import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReportClient } from "@/components/report-client";
import { normalizeDomain } from "@/lib/domain";

export const revalidate = 3600;
export const dynamicParams = true;
export function generateStaticParams() {
  return [];
}
type Props = { params: Promise<{ domain: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { domain } = await params;
  return {
    title: `${domain} — Agent readiness report`,
    robots: { index: false },
    alternates: { canonical: `/report/${domain}` },
  };
}
export default async function ReportPage({ params }: Props) {
  const { domain: raw } = await params;
  let domain: string;
  try {
    domain = normalizeDomain(raw);
    if (domain !== raw) notFound();
  } catch {
    notFound();
  }
  return <ReportClient domain={domain} production={process.env.VERCEL_ENV === "production"} />;
}
