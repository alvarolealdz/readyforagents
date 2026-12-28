import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { Metadata } from "next";
import Link from "next/link";
import {
  type Manifest,
  REASONS,
  SIGNALS,
  type SignalRow,
  summarizeSignals,
  unmeasuredDomains,
} from "@/lib/benchmark-edition";
import { STRATA } from "@/lib/benchmark-panel";
import { publicAlternates } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Benchmarks",
  description: "Monthly observations of public agent-readiness signals on a fixed panel.",
  alternates: publicAlternates("/benchmarks"),
};

const directory = path.join(process.cwd(), "public", "benchmarks");
const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "long", timeZone: "UTC" });
const editionFormat = new Intl.DateTimeFormat("en", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

async function readEditions() {
  const entries = await readdir(directory, { withFileTypes: true }).catch((error) => {
    if (error.code === "ENOENT") return [];
    throw error;
  });
  return Promise.all(
    entries
      .filter((entry) => entry.isDirectory() && /^\d{4}-(0[1-9]|1[0-2])$/.test(entry.name))
      .map(({ name }) => name)
      .sort()
      .reverse()
      .map(async (edition) => {
        const base = path.join(directory, edition);
        const manifest: Manifest = JSON.parse(
          await readFile(path.join(base, "manifest.json"), "utf8"),
        );
        if (manifest.edition !== edition || manifest.config.mode !== "edition")
          throw new Error(`Invalid published benchmark edition: ${edition}`);
        const rows: SignalRow[] = JSON.parse(
          await readFile(path.join(base, "signals.json"), "utf8"),
        );
        return { manifest, rows };
      }),
  );
}

export default async function BenchmarksPage() {
  const editions = await readEditions();
  return (
    <article className="prose benchmarks-page">
      <h1>Agent readiness benchmarks</h1>
      <p className="lead">
        A monthly snapshot of public signals on the same panel. See what the scanner detected and
        where it could not make a measurement.
      </p>
      <p>
        <Link href="/">Scan your domain →</Link>
      </p>
      {editions.length === 0 && (
        <section aria-labelledby="edition-unavailable">
          <h2 id="edition-unavailable">No edition published yet</h2>
          <p>Results and downloads will appear here once the first panel scan is complete.</p>
        </section>
      )}
      {editions.map(({ manifest, rows }) => {
        const base = `/benchmarks/${manifest.edition}`;
        const unmeasured = unmeasuredDomains(rows);
        const totalsBySignal = summarizeSignals(rows);
        const { source } = manifest.panel;
        return (
          <section key={manifest.edition} className="benchmark-edition">
            <h2>{editionFormat.format(new Date(`${manifest.edition}-01T00:00:00Z`))}</h2>
            <p>
              Scanned {dateFormat.format(new Date(manifest.startedAt))} UTC · Rubric v
              {manifest.rubricVersion}
            </p>
            <ul aria-label="Edition downloads" className="benchmark-downloads">
              <li>
                <a href={`${base}/signals.csv`} download>
                  Signals CSV
                </a>
              </li>
              <li>
                <a href={`${base}/signals.json`} download>
                  Signals JSON
                </a>
              </li>
              <li>
                <a href={`${base}/manifest.json`} download>
                  Manifest
                </a>
              </li>
              <li>
                <a href={`${base}/panel.json`} download>
                  Frozen panel
                </a>
              </li>
            </ul>
            <p>
              In the signals CSV and JSON, <code>rank</code> is the CrUX rank bucket ceiling, not an
              exact rank.
            </p>
            <p>
              <strong>Valid / evaluable</strong> counts full rubric matches among checks that could
              be evaluated. <strong>Evaluable / planned</strong> shows coverage. A dash means no
              checks were evaluable. Partial matches count as evaluable but not valid. Compare
              validity rates across editions only when the rubric versions match. The monthly panel
              tracks a fixed subset of report checks and does not include Agent Skills Discovery.
            </p>
            {STRATA.map((stratum) => {
              const totals = manifest.domainResults[stratum.id];
              return (
                <section key={stratum.id}>
                  <h3>{stratum.label}</h3>
                  <p>
                    {totals.measured} measured · {totals.notMeasured} not measured
                  </p>
                  <div className="benchmark-table-wrap">
                    <table className="benchmark-table" aria-label={`Results: ${stratum.label}`}>
                      <thead>
                        <tr>
                          <th scope="col">Signal</th>
                          <th scope="col">Valid / evaluable</th>
                          <th scope="col">Evaluable / planned</th>
                        </tr>
                      </thead>
                      <tbody>
                        {totalsBySignal.map(({ signal, strata }) => {
                          const result = strata.find((entry) => entry.stratum === stratum.id);
                          if (!result) throw new Error(`Missing stratum: ${stratum.id}`);
                          return (
                            <tr key={signal}>
                              <td>{SIGNALS[signal]}</td>
                              <td>
                                {result.evaluable ? `${result.valid} / ${result.evaluable}` : "—"}
                              </td>
                              <td>
                                {result.evaluable} / {result.planned}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              );
            })}
            <details className="benchmark-unmeasured">
              <summary>Domains not measured ({unmeasured.length})</summary>
              {unmeasured.length ? (
                <ul>
                  {unmeasured.map(({ domain, stratum, reason }) => (
                    <li key={domain}>
                      <strong>{domain}</strong> ·{" "}
                      {STRATA.find((item) => item.id === stratum)?.label} · {REASONS[reason]}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>Every panel domain was measured. Individual checks may still be unevaluable.</p>
              )}
            </details>
            <h3>How this panel was built</h3>
            <p>
              {manifest.panel.frame} {manifest.panel.exclusions} The 200 domains are a work budget,
              not a statistical sample. Neither stratum represents the web, and we do not combine
              them into an overall rate.
            </p>
            <p>
              {manifest.panel.samplingMethod} The selection seed was{" "}
              <code>{manifest.panel.seed}</code>.
            </p>
            <p>
              We count a domain as not measured when the homepage cannot be read. We check
              robots.txt before probing and do not retry or replace unavailable domains. For
              measured domains, individual signals can still be unevaluable. In the downloads,
              &ldquo;presence&rdquo; means a full or partial rubric match or a recognized legacy
              card, not proof that a file exists or that an agent can use it. See the{" "}
              <Link href="/methodology">scanner methodology</Link> for the checks and the separate
              20-site reference set.
            </p>
            <p>
              Source:{" "}
              <a href={source.url}>
                {source.name} {source.id}
              </a>{" "}
              · <a href={source.licenseUrl}>{source.license}</a>. {source.attribution}
            </p>
          </section>
        );
      })}
    </article>
  );
}
