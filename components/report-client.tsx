"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Report } from "@/lib/types";
import { ReportView } from "./report-view";

type Result = { report: Report; cached: boolean; badgePath: string };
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
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const retry = () => setAttempt((value) => value + 1);
    window.addEventListener("rfa-rescan", retry);
    return () => window.removeEventListener("rfa-rescan", retry);
  }, []);
  useEffect(() => {
    let active = true;
    setResult(null);
    setError("");
    requestScan(domain, attempt)
      .then((data) => {
        if (active) setResult(data);
      })
      .catch((error) => {
        if (active)
          setError(
            error instanceof Error && error.name !== "TimeoutError"
              ? error.message
              : "The scan took too long. Please try again shortly.",
          );
      });
    return () => {
      active = false;
    };
  }, [domain, attempt]);
  if (result)
    return (
      <>
        <p className="coverage-note">
          {result.cached
            ? "Recent result reused within this instance’s ten-minute cooldown."
            : "Public scan completed."}{" "}
          Shared links check the domain again when opened; they are not permanent snapshots.
        </p>
        <ReportView
          report={result.report}
          production={production}
          links={{ reportPath: `/report/${domain}`, badgePath: result.badgePath }}
          trackingKey={`${domain}:${attempt}`}
        />
      </>
    );
  return (
    <section className="empty-state">
      <span className="eyebrow">AGENT READINESS REPORT</span>
      <h1>{domain}</h1>
      {error ? (
        <>
          <p role="alert">{error}</p>
          <button
            type="button"
            className="button button-primary"
            onClick={() => setAttempt((value) => value + 1)}
          >
            Try again
          </button>
        </>
      ) : (
        <output aria-live="polite">
          <span className="spinner" aria-hidden="true" />
          <p>Checking discovery, content, protocols and trust. Usually under 10 seconds.</p>
        </output>
      )}
      <p>Read-only public HTTPS. No account required.</p>
      <noscript>
        JavaScript is required to run an on-demand scan. The example report and methodology remain
        readable.
      </noscript>
      <Link href="/" className="text-link">
        ← Check another domain
      </Link>
    </section>
  );
}
