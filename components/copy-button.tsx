"use client";
import { useState } from "react";

export function CopyButton({
  text,
  children = "Copy",
  className = "button button-secondary",
}: {
  text?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  return (
    <span className="copy-control">
      <button
        type="button"
        className={className}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text ?? window.location.href);
            setState("copied");
          } catch {
            setState("failed");
          }
          setTimeout(() => setState("idle"), 3500);
        }}
      >
        {state === "copied" ? "Copied" : children}
      </button>
      <output className={state === "failed" ? "copy-error" : "sr-only"}>
        {state === "failed"
          ? "Copy unavailable. Select and copy the text manually."
          : state === "copied"
            ? "Copied to clipboard."
            : ""}
      </output>
    </span>
  );
}
