"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { normalizeDomain } from "@/lib/domain";
import { duelPath, normalizeDuel } from "@/lib/duel";
import { PendingStatus } from "./pending-status";

export function agentScanResponder(event: Event) {
  const submit = event as SubmitEvent & {
    agentInvoked?: boolean;
    respondWith?: (result: Promise<{ url: string } | { error: string }>) => void;
  };
  const respondWith = submit.respondWith;
  if (submit.agentInvoked && typeof respondWith === "function") {
    return (result: { url: string } | { error: string }) =>
      respondWith.call(submit, Promise.resolve(result));
  }
}

export function ScanForm({
  domain,
  nextScanAt,
  webMcp = false,
}: {
  domain?: string;
  nextScanAt?: string;
  webMcp?: boolean;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const competitorInput = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(domain ?? "");
  const [competitor, setCompetitor] = useState("");
  const [duel, setDuel] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ side: "a" | "b"; message: string } | null>(null);
  const [remaining, setRemaining] = useState(0);
  const scanTool = webMcp && !domain && !duel;
  useEffect(() => {
    if (!nextScanAt) return;
    const update = () =>
      setRemaining(Math.max(0, Math.ceil((Date.parse(nextScanAt) - Date.now()) / 1000)));
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [nextScanAt]);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const respond = scanTool ? agentScanResponder(event.nativeEvent) : undefined;
    let side: "a" | "b" = "a";
    let path: string;
    try {
      const normalized = normalizeDomain(respond ? (input.current?.value ?? value) : value);
      if (domain) {
        window.dispatchEvent(new Event("rfa-rescan"));
        return;
      }
      path = `/report/${normalized}`;
      if (duel) {
        side = "b";
        const [a, b] = normalizeDuel(normalized, competitor);
        path = duelPath(a, b);
      }
    } catch (validationError) {
      const message = (validationError as Error).message;
      respond?.({ error: message });
      setError({ side, message });
      (side === "a" ? input : competitorInput).current?.focus();
      return;
    }
    respond?.({ url: new URL(path, window.location.origin).href });
    setBusy(true);
    router.push(path);
  }
  return (
    <form
      onSubmit={submit}
      className={domain ? "rescan-form" : "scan-form"}
      {...(scanTool && {
        toolname: "scan_site",
        tooldescription: "Open a public agent readiness report for a website domain.",
      })}
    >
      {!domain && (
        <fieldset className="scan-mode" aria-label="Scan mode" data-duel={duel}>
          {(["Scan", "Duel"] as const).map((mode) => (
            <button
              type="button"
              key={mode}
              aria-pressed={duel === (mode === "Duel")}
              disabled={busy}
              onClick={() => {
                setDuel(mode === "Duel");
                setError(null);
              }}
            >
              {mode}
            </button>
          ))}
        </fieldset>
      )}
      {!domain && <label htmlFor="domain">Your website domain</label>}
      <div className="input-row">
        {!domain && (
          <div className="domain-field">
            <span aria-hidden="true">https://</span>
            <input
              ref={input}
              id="domain"
              name="domain"
              {...(scanTool && {
                toolparamdescription: "Public HTTPS domain to scan, for example example.com.",
              })}
              type="text"
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                setError(null);
              }}
              placeholder="yourwebsite.com"
              autoCapitalize="none"
              autoComplete="url"
              spellCheck={false}
              maxLength={300}
              required
              aria-describedby={error?.side === "a" ? "scan-error scan-help" : "scan-help"}
              aria-invalid={error?.side === "a"}
            />
          </div>
        )}
        {!duel && (
          <button type="submit" className="button button-primary" disabled={busy || remaining > 0}>
            {domain
              ? remaining > 0
                ? `Re-scan in ${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}`
                : "Re-scan"
              : "Check public signals"}
          </button>
        )}
      </div>
      {!domain && duel && (
        <div className="scan-duel-fields">
          <label htmlFor="scan-competitor">Competitor domain</label>
          <div className="domain-field">
            <span aria-hidden="true">https://</span>
            <input
              ref={competitorInput}
              id="scan-competitor"
              type="text"
              inputMode="url"
              value={competitor}
              onChange={(event) => {
                setCompetitor(event.target.value);
                setError(null);
              }}
              placeholder="competitor.com"
              autoCapitalize="none"
              autoComplete="off"
              spellCheck={false}
              maxLength={300}
              required
              aria-describedby={error?.side === "b" ? "scan-error scan-help" : "scan-help"}
              aria-invalid={error?.side === "b"}
            />
          </div>
          <div className="scan-duel-actions">
            <button type="submit" className="button button-primary" disabled={busy}>
              Start duel
            </button>
            <button
              type="button"
              className="button button-secondary"
              disabled={busy}
              onClick={() => {
                setValue(competitor);
                setCompetitor(value);
                setError(null);
              }}
            >
              Swap domains
            </button>
          </div>
        </div>
      )}
      {!domain && (
        <p id="scan-help" className="form-help">
          {!busy && "Free. No account. We only read public pages."}
          <output>{busy && <PendingStatus />}</output>
        </p>
      )}
      {error && (
        <p id="scan-error" className="form-error" role="alert">
          {error.message}
        </p>
      )}
    </form>
  );
}
