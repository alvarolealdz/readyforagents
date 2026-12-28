import type { Metadata } from "next";
import Link from "next/link";
import { RankingsTable } from "@/components/rankings-table";
import { SECTOR_RANKINGS } from "@/lib/rankings";
import { publicAlternates } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Sector Rankings",
  description:
    "Compare 50 AI, developer tool and SaaS websites by their observed public agent-readiness signals.",
  alternates: publicAlternates("/rankings"),
};

const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "long", timeZone: "UTC" });

export default function RankingsPage() {
  const { sites, rubricVersion, scannedAt } = SECTOR_RANKINGS;
  const scanDate = dateFormat.format(new Date(scannedAt));

  return (
    <article className="prose rankings-page">
      <h1>Agent readiness sector rankings</h1>
      <p className="lead">
        See how {sites.length} selected AI, developer tool and SaaS websites score on public signals
        that help agents discover, read and use a site.
      </p>
      <p>
        Scanned <time dateTime={scannedAt}>{scanDate}</time> (UTC) · Rubric v{rubricVersion}. Bot
        challenges and web application firewalls can leave checks unevaluated. Scores reflect what
        the scanner could verify, not the capabilities a site may actually support.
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
