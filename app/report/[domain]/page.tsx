import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ReportClient } from "@/components/report-client";
import { normalizeDomain } from "@/lib/domain";

export const revalidate = 3600;
export const dynamicParams = true;
export function generateStaticParams() {
  return [];
}
type Props = { params: Promise<{ domain: string }> };

function normalizeReportDomain(raw: string) {
  try {
    return normalizeDomain(decodeURIComponent(raw));
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { domain: raw } = await params;
  const domain = normalizeReportDomain(raw) ?? raw;
  return {
    title: `${domain}: Public signal report`,
    robots: { index: false },
    alternates: { canonical: `/report/${domain}` },
  };
}
export default async function ReportPage({ params }: Props) {
  const { domain: raw } = await params;
  const domain = normalizeReportDomain(raw);
  if (!domain) notFound();
  if (domain !== raw) redirect(`/report/${domain}`);
  return <ReportClient domain={domain} production={process.env.VERCEL_ENV === "production"} />;
}
