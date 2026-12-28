"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useId, useRef, useState, useTransition } from "react";
import { normalizeDomain } from "@/lib/domain";
import { duelPath, normalizeDuel } from "@/lib/duel";
import { PendingStatus } from "./pending-status";

export function DuelForm() {
  const id = useId();
  const router = useRouter();
  const [busy, startTransition] = useTransition();
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [error, setError] = useState<{ side: "a" | "b"; message: string } | null>(null);
  const first = useRef<HTMLInputElement>(null);
  const second = useRef<HTMLInputElement>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    let side: "a" | "b" = "a";
    try {
      const normalizedA = normalizeDomain(a);
      side = "b";
      const [left, right] = normalizeDuel(normalizedA, b);
      const targetPath = duelPath(left, right);
      setError(null);
      if (window.location.pathname === targetPath) {
        window.dispatchEvent(new Event("rfa-duel-rescan"));
      } else {
        startTransition(() => router.push(targetPath));
      }
    } catch (validationError) {
      setError({ side, message: (validationError as Error).message });
      (side === "a" ? first : second).current?.focus();
    }
  }

  const fields = [
    {
      side: "a",
      label: "Your domain",
      value: a,
      update: setA,
      ref: first,
      placeholder: "yourwebsite.com",
    },
    {
      side: "b",
      label: "Competitor domain",
      value: b,
      update: setB,
      ref: second,
      placeholder: "competitor.com",
    },
  ] as const;

  return (
    <form className="duel-form" onSubmit={submit}>
      <div className="duel-inputs">
        {fields.map((field) => (
          <div className="duel-input" key={field.side}>
            <label htmlFor={`${id}-${field.side}`}>{field.label}</label>
            <div className="domain-field">
              <span aria-hidden="true">https://</span>
              <input
                ref={field.ref}
                id={`${id}-${field.side}`}
                type="text"
                inputMode="url"
                value={field.value}
                placeholder={field.placeholder}
                autoCapitalize="none"
                autoComplete="off"
                spellCheck={false}
                maxLength={300}
                required
                aria-invalid={error?.side === field.side}
                aria-describedby={error?.side === field.side ? `${id}-error` : undefined}
                onChange={(event) => {
                  field.update(event.target.value);
                  setError(null);
                }}
              />
            </div>
          </div>
        ))}
        <button
          type="button"
          className="button button-secondary duel-swap"
          onClick={() => {
            setA(b);
            setB(a);
            setError(null);
          }}
        >
          Swap domains
        </button>
      </div>
      {error && (
        <p className="form-error" id={`${id}-error`} role="alert">
          {error.message}
        </p>
      )}
      <div className="duel-actions">
        <button type="submit" className="button button-primary" disabled={busy}>
          Compare domains
        </button>
        <output>{busy && <PendingStatus />}</output>
      </div>
    </form>
  );
}
