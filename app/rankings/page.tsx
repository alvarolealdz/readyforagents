import type { Metadata } from "next";
import Link from "next/link";
import { RankingsTable } from "@/components/rankings-table";
import { SECTOR_RANKINGS } from "@/lib/rankings";
import { publicAlternates } from "@/lib/seo";
import { RUBRIC_VERSION } from "@/lib/types";

export const metadata: Metadata = {
  title: "Sector Rankings",
  description:
    "Compare public agent-readiness scores for a hand-picked set of 50 AI, developer tool and SaaS websites. This snapshot is not representative of those sectors.",
  alternates: publicAlternates("/rankings"),
};

const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "long", timeZone: "UTC" });

export default function RankingsPage() {
  const { sites, rubricVersion, scannedAt } = SECTOR_RANKINGS;
  const scanDate = dateFormat.format(new Date(scannedAt));
  const sitesWithUnevaluableChecks = sites.filter((site) => site.notEvaluableChecks > 0).length;

  return (
    <article className="prose rankings-page">
      <h1>Agent readiness sector rankings</h1>
      <p className="lead">
        See how {sites.length} hand-picked AI, developer tool and SaaS websites scored on public
        signals that help agents discover, read and use a site. This snapshot is not representative
        of those sectors.
      </p>
      <p>
        Scanned <time dateTime={scannedAt}>{scanDate}</time> (UTC) · Rubric v{rubricVersion}. Checks
        the scanner couldn’t evaluate earn no points; the score still uses a 100-point scale. A low
        score does not prove a site lacks those capabilities.
      </p>
      <p>
        The table shows snapshot scores. Running a scan or opening a duel uses the current scanner
        (Rubric v{RUBRIC_VERSION}), so scores may differ even if a site hasn’t changed.{" "}
        {sitesWithUnevaluableChecks} of {sites.length} sites had at least one check the scanner
        couldn’t evaluate.
      </p>
      <p>
        <Link href="/">Scan your domain →</Link>
      </p>
      <RankingsTable sites={sites} />
      <p>
        See the <Link href="/benchmarks">monthly benchmarks</Link> for a separate fixed panel, or
        read the <Link href="/methodology">scoring methodology</Link>.
      </p>
    </article>
  );
}
