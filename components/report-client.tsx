"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Report } from "@/lib/types";
import { PendingStatus } from "./pending-status";
import { ReportView } from "./report-view";

type Result = { report: Report; cached: boolean; badgePath: string };
type Outcome = { key: string } & ({ result: Result } | { error: string });
const pending = new Map<string, Promise<Result>>();
function requestScan(domain: string, attempt: number): Promise<Result> {
  const key = `${domain}:${attempt}`;
  const existing = pending.get(key);
  if (existing) return existing;
  const promise = fetch("/api/scan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ domain }),
    signal: AbortSignal.timeout(15000),
  })
    .then(async (response) => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Scan unavailable. Please try again.");
      return data as Result;
    })
    .finally(() => pending.delete(key));
  pending.set(key, promise);
  return promise;
}
export function ReportClient({ domain, production }: { domain: string; production: boolean }) {
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [announcement, setAnnouncement] = useState("");
  const reportContent = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const key = `${domain}:${attempt}`;
  const settled = outcome?.key === key ? outcome : null;
  const result = settled && "result" in settled ? settled.result : null;
  const error = settled && "error" in settled ? settled.error : null;
  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  useEffect(() => {
    window.addEventListener("rfa-rescan", retry);
    return () => window.removeEventListener("rfa-rescan", retry);
  }, [retry]);
  useEffect(() => {
    let active = true;
    requestScan(domain, attempt)
      .then((data) => {
        if (active) setOutcome({ key, result: data });
      })
      .catch((error) => {
        if (active) {
          setOutcome({
            key,
            error:
              error instanceof Error && error.name !== "TimeoutError"
                ? error.message
                : "The scan took too long. Please try again shortly.",
          });
        }
      });
    return () => {
      active = false;
    };
  }, [domain, attempt, key]);

  useEffect(() => {
    const focused = document.activeElement;
    const focusInsideContent =
      focused !== null &&
      reportContent.current?.contains(focused) &&
      !(error !== null && focused instanceof HTMLAnchorElement);
    if (
      (settled || attempt > 0) &&
      (focused === document.body ||
        focused === reportContent.current?.closest("main") ||
        focusInsideContent)
    ) {
      heading.current?.focus();
      setAnnouncement("");
    } else {
      setAnnouncement(result ? "Report ready." : (error ?? ""));
    }
  }, [attempt, error, result, settled]);

  return (
    <div ref={reportContent}>
      <output className="sr-only">{announcement}</output>
      {result ? (
        <>
          <p className="coverage-note" id="report-availability">
            {result.cached
              ? "Recent result reused within this instance’s ten-minute cooldown."
              : "Public scan completed."}{" "}
            Shared links check the domain again when opened; they are not permanent snapshots.
          </p>
          <ReportView
            report={result.report}
            production={production}
            links={{ reportPath: `/report/${domain}`, badgePath: result.badgePath }}
            trackingKey={key}
            headingRef={heading}
          />
        </>
      ) : (
        <section className="empty-state">
          <h1
            key={error === null ? "pending" : "error"}
            ref={heading}
            tabIndex={-1}
            aria-describedby={error === null ? undefined : "scan-failure"}
          >
            {domain}
          </h1>
          {error === null ? (
            <p>
              <output>
                <PendingStatus />
              </output>
            </p>
          ) : (
            <>
              <p id="scan-failure">{error}</p>
              <button type="button" className="button button-primary" onClick={retry}>
                Try again
              </button>
            </>
          )}
          <p>
            Read-only public HTTPS. No account required.
            {error === null && " The network scan has an eight-second limit."}
          </p>
          <noscript>
            JavaScript is required to run an on-demand scan. The example report and methodology
            remain readable.
          </noscript>
          <Link href="/" className="text-link">
            ← Check another domain
          </Link>
        </section>
      )}
    </div>
  );
}
