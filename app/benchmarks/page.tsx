import type { Metadata } from "next";
import Link from "next/link";
import { MonthlyReportView } from "@/components/monthly-report-view";
import { formatEdition, readMonthlyEditions } from "@/lib/monthly-report";
import { publicAlternates } from "@/lib/seo";
import { panel as pilotPanel } from "@/public/benchmarks/2026-12/manifest.json";

export const metadata: Metadata = {
  title: "Agent Readiness Reports",
  description:
    "Monthly agent-readiness reports for developer and AI domains. Compare public signals and download frozen snapshots.",
  alternates: publicAlternates("/benchmarks"),
};

export default async function BenchmarksPage() {
  const editions = await readMonthlyEditions();
  const latest = editions[0];
  const pilot = "/benchmarks/2026-12";
  return (
    <article className="prose benchmarks-page">
      {latest ? (
        <MonthlyReportView {...latest} />
      ) : (
        <>
          <h1>Agent Readiness Reports</h1>
          <p>No monthly report has been published yet.</p>
        </>
      )}
      <section className="benchmark-edition" id="editions" aria-labelledby="editions-heading">
        <h2 id="editions-heading">Report editions</h2>
        {editions.length ? (
          <ul className="benchmark-downloads">
            {editions.map(({ snapshot }) => (
              <li key={snapshot.edition}>
                <Link href={`/benchmarks/${snapshot.edition}`}>
                  {formatEdition(snapshot.edition)}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p>Frozen editions will appear here once published.</p>
        )}
        <details className="monthly-embed-code">
          <summary>December 2026 CrUX pilot data</summary>
          <p>
            The pilot used a separate panel from the Chrome UX Report (CrUX). Its ranks are origin
            bucket upper bounds, not exact domain ranks.
          </p>
          <p>
            Source: <a href={pilotPanel.source.url}>Google CrUX, November 2026</a> ·{" "}
            <a href={pilotPanel.source.licenseUrl}>{pilotPanel.source.license}</a>.{" "}
            {pilotPanel.source.attribution}
          </p>
          <ul className="benchmark-downloads">
            <li>
              <a href={`${pilot}/manifest.json`} download>
                Pilot manifest and attribution
              </a>
            </li>
            <li>
              <a href={`${pilot}/panel.json`} download>
                Pilot panel
              </a>
            </li>
            <li>
              <a href={`${pilot}/signals.csv`} download>
                Pilot signals CSV
              </a>
            </li>
            <li>
              <a href={`${pilot}/signals.json`} download>
                Pilot signals JSON
              </a>
            </li>
          </ul>
        </details>
        <p>
          <Link href="/">Scan your domain</Link>
        </p>
      </section>
    </article>
  );
}
