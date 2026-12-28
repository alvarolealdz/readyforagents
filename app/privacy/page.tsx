import type { Metadata } from "next";
import { publicAlternates } from "@/lib/seo";
export const metadata: Metadata = {
  title: "Privacy and data",
  alternates: publicAlternates("/privacy"),
};
export default function Privacy() {
  return (
    <article className="prose">
      <h1>A small data footprint.</h1>
      <p className="lead">
        Only scan public domains. Reports are public, and anything you edit in a generated file
        stays in your browser.
      </p>
      <h2>What a scan stores</h2>
      <p>
        A report contains the domain, score, timestamps, check results and short public metadata
        excerpts. The cache lives in temporary server memory, not a database. Shared links contain
        public domains and run scans again when opened; they do not store permanent reports. Signed
        badges carry the public domain, score and scan time. Signed duel cards carry both domains,
        scores, signal outcomes and scan times. Badges and duel cards expire after 30 days at the
        origin. We do not retain entire fetched pages. Don’t submit confidential domains.
      </p>
      <p>
        Rate limits temporarily use the request IP in server memory. Cooldowns and counters are
        best-effort per instance and reset on cold starts. Hosting providers may keep operational,
        security and CDN logs under their own retention policies.
      </p>
      <h2>Usage measurement</h2>
      <p>
        Free Vercel Web Analytics measures page views and approximate unique visitors without
        analytics cookies. Counts can be reduced by blockers and are not verified people.
      </p>
      <p>
        Once a report or a duel with two successful scans is visible, that actual page view is
        labeled “completed-scan” in Web Analytics. We send one view, not an additional invented
        event. Qualified users are approximate visitors to that view, not verified people.
        Shared-link visitors qualify only after the scan or scans succeed. We do not use a separate
        persistent browser identifier or account. Failed, abandoned and example scans do not
        qualify.
      </p>
      <h2>Generated files</h2>
      <p>
        Drafts are created and edited locally. No paid LLM receives your data. Copy and download
        only act on your device; we never publish to your website.
      </p>
      <h2>Questions or removal</h2>
      <p>
        Signed badges and duel cards cannot be individually revoked without invalidating all such
        links. For a data question, open a request in the{" "}
        <a
          href="https://github.com/alvarolealdz/readyforagents/issues"
          target="_blank"
          rel="noreferrer"
        >
          project issue tracker
        </a>
        . Include only the public domain involved; never post credentials or private information.
      </p>
      <p>Last updated: 19 December 2026.</p>
    </article>
  );
}
