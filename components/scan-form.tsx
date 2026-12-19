"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { normalizeDomain } from "@/lib/domain";

export function ScanForm({ domain, nextScanAt }: { domain?: string; nextScanAt?: string }) {
  const router = useRouter();
  const [value, setValue] = useState(domain ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [remaining, setRemaining] = useState(0);
  useEffect(() => {
    if (!nextScanAt) return;
    const update = () =>
      setRemaining(Math.max(0, Math.ceil((Date.parse(nextScanAt) - Date.now()) / 1000)));
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [nextScanAt]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    let normalized: string;
    try {
      normalized = normalizeDomain(value);
    } catch (error) {
      setError((error as Error).message);
      return;
    }
    if (domain) window.dispatchEvent(new Event("rfa-rescan"));
    else {
      setBusy(true);
      router.push(`/report/${normalized}`);
    }
  }
  return (
    <form onSubmit={submit} className={domain ? "rescan-form" : "scan-form"} aria-busy={busy}>
      {!domain && <label htmlFor="domain">Your website domain</label>}
      <div className="input-row">
        {!domain && (
          <div className="domain-field">
            <span aria-hidden="true">https://</span>
            <input
              id="domain"
              name="domain"
              type="text"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="yourwebsite.com"
              autoCapitalize="none"
              autoComplete="url"
              spellCheck={false}
              maxLength={300}
              required
              aria-describedby={error ? "scan-error scan-help" : "scan-help"}
              aria-invalid={!!error}
            />
          </div>
        )}
        <button type="submit" className="button button-primary" disabled={busy || remaining > 0}>
          {busy ? (
            <>
              <span className="spinner" aria-hidden="true" />
              Checking public signals…
            </>
          ) : domain ? (
            remaining > 0 ? (
              `Re-scan in ${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}`
            ) : (
              "Re-scan"
            )
          ) : (
            <>
              Check readiness <span aria-hidden="true">↗</span>
            </>
          )}
        </button>
      </div>
      {!domain && (
        <p id="scan-help" className="form-help">
          Free. No account. We only read public pages.
        </p>
      )}
      <output aria-live="polite">
        {busy && (
          <p className="form-help">
            Checking discovery, content, protocols and trust. Usually under 10 seconds.
          </p>
        )}
      </output>
      {error && (
        <p id="scan-error" className="form-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
