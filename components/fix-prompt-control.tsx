"use client";

import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from "react";

type FixPromptContextValue = {
  prompt: string;
  status: "idle" | "copied" | "failed";
  open: boolean;
  setOpen: (open: boolean) => void;
  copy: () => Promise<void>;
};

const FixPromptContext = createContext<FixPromptContextValue | null>(null);

export function FixPromptProvider({
  prompt,
  children,
}: {
  prompt: string | null;
  children: ReactNode;
}) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const [open, setOpen] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  if (!prompt) return <>{children}</>;

  async function copy() {
    if (!prompt) return;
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
    <FixPromptContext.Provider value={{ prompt, status, open, setOpen, copy }}>
      {children}
    </FixPromptContext.Provider>
  );
}

export function FixPromptCopyButton() {
  const ctx = useContext(FixPromptContext);
  if (!ctx) return null;
  return (
    <button type="button" className="button button-primary" onClick={ctx.copy}>
      Copy fix prompt
    </button>
  );
}

export function FixPromptDisclosure() {
  const ctx = useContext(FixPromptContext);
  if (!ctx) return null;
  return (
    <div className="fix-prompt-bar">
      <details
        className="fix-prompt-disclosure"
        open={ctx.open}
        onToggle={(e) => ctx.setOpen(e.currentTarget.open)}
      >
        <summary>View fix prompt</summary>
        <div className="fix-prompt-panel">
          <label htmlFor="fix-prompt-field" className="editor-label">
            Fix prompt
          </label>
          <textarea
            id="fix-prompt-field"
            readOnly
            spellCheck={false}
            value={ctx.prompt}
            rows={10}
            onFocus={(e) => e.currentTarget.select()}
          />
        </div>
      </details>
      <output
        className={
          ctx.status === "failed"
            ? "fix-prompt-status copy-error"
            : ctx.status === "copied"
              ? "fix-prompt-status"
              : "sr-only"
        }
      >
        {ctx.status === "failed"
          ? "Copy unavailable. Select and copy the fix prompt below."
          : ctx.status === "copied"
            ? "Prompt copied to clipboard."
            : ""}
      </output>
    </div>
  );
}
