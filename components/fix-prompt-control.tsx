"use client";

import { useEffect, useRef, useState } from "react";

export function FixPrompt({ prompt, summary }: { prompt: string; summary: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const [open, setOpen] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  async function copy() {
    if (timerRef.current) clearTimeout(timerRef.current);
    try {
      await navigator.clipboard.writeText(prompt);
      setStatus("copied");
      timerRef.current = setTimeout(() => setStatus("idle"), 3500);
    } catch {
      setStatus("failed");
      setOpen(true);
    }
  }

  return (
    <section className="fix-prompt" aria-labelledby="fix-prompt-title">
      <div className="fix-prompt-main">
        <div>
          <h2 id="fix-prompt-title">Fix it with your coding agent</h2>
          <p>{summary}</p>
        </div>
        <button type="button" className="button fix-prompt-button" onClick={copy}>
          Copy fix prompt
        </button>
      </div>
      <output
        className={
          status === "failed"
            ? "fix-prompt-status copy-error"
            : status === "copied"
              ? "fix-prompt-status"
              : "sr-only"
        }
      >
        {status === "failed"
          ? "Copy unavailable. Select and copy the fix prompt below."
          : status === "copied"
            ? "Prompt copied. Paste it into your coding agent inside your site’s repository."
            : ""}
      </output>
      <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
        <summary>View fix prompt</summary>
        <label htmlFor="fix-prompt-field" className="sr-only">
          Fix prompt
        </label>
        <textarea
          id="fix-prompt-field"
          readOnly
          spellCheck={false}
          value={prompt}
          rows={14}
          onFocus={(e) => e.currentTarget.select()}
        />
      </details>
    </section>
  );
}
