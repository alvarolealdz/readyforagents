"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Report } from "@/lib/types";
import { DuelView } from "./duel-view";
import { PendingStatus } from "./pending-status";
import { ReportTracker } from "./report-tracker";

export type DuelResult = {
  a: { report: Report; cached: boolean };
  b: { report: Report; cached: boolean };
  cardPath: string;
};

type Outcome = { result: DuelResult } | { error: string };
const pending = new Map<string, Promise<DuelResult>>();

function requestDuel(a: string, b: string, attempt: number) {
  const key = `${a}:${b}:${attempt}`;
  const existing = pending.get(key);
  if (existing) return existing;
  const promise = fetch("/api/duel", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ a, b }),
    signal: AbortSignal.timeout(15000),
  })
    .then(async (response) => {
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error || "Duel unavailable. Please try again.");
      }
      return (await response.json()) as DuelResult;
    })
    .finally(() => pending.delete(key));
  pending.set(key, promise);
  return promise;
}

export function DuelClient({ a, b, production }: { a: string; b: string; production: boolean }) {
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [hasResult, setHasResult] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const result = outcome && "result" in outcome ? outcome.result : null;
  const error = outcome && "error" in outcome ? outcome.error : null;
  const retry = useCallback(() => {
    heading.current?.focus();
    setOutcome(null);
    setAttempt((value) => value + 1);
  }, []);

  useEffect(() => {
    window.addEventListener("rfa-duel-rescan", retry);
    return () => window.removeEventListener("rfa-duel-rescan", retry);
  }, [retry]);

  useEffect(() => {
    let active = true;
    requestDuel(a, b, attempt).then(
      (data) => {
        if (active) {
          setOutcome({ result: data });
          setHasResult(true);
        }
      },
      (failure: unknown) => {
        if (active)
          setOutcome({
            error:
              failure instanceof Error && failure.name === "TimeoutError"
                ? "The duel took too long. Please try again shortly."
                : failure instanceof Error
                  ? failure.message
                  : "Duel unavailable. Please try again.",
          });
      },
    );
    return () => {
      active = false;
    };
  }, [a, b, attempt]);

  useEffect(() => {
    const focused = document.activeElement;
    if (
      (outcome || attempt > 0) &&
      (focused === document.body ||
        focused === content.current?.closest("main") ||
        focused === heading.current)
    )
      heading.current?.focus();
  }, [outcome, attempt]);

  return (
    <div className="duel-page" ref={content}>
      <h1 ref={heading} tabIndex={-1}>
        {a} vs {b}
      </h1>
      <output className="sr-only">{result ? "Duel results ready." : ""}</output>
      {hasResult && <ReportTracker production={production} ready={result !== null} />}
      {result ? (
        <DuelView result={result} />
      ) : (
        <section className="duel-pending" aria-label="Duel status">
          {error ? (
            <>
              <p role="alert">{error}</p>
              <button type="button" className="button button-primary" onClick={retry}>
                Try again
              </button>
            </>
          ) : (
            <p>
              <output>
                <PendingStatus />
              </output>
            </p>
          )}
          <p>Read-only public HTTPS. Each scan has an eight-second network limit.</p>
          <noscript>
            <p>JavaScript is required to run a duel.</p>
          </noscript>
          <Link href="/duel" className="text-link">
            Compare different domains
          </Link>
        </section>
      )}
    </div>
  );
}
