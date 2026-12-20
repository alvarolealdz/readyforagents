"use client";

import type { ReactNode } from "react";

export function EvidenceLink({ id, children }: { id: string; children: ReactNode }) {
  return (
    <a
      href={`#${id}`}
      onClick={(event) => {
        if (
          event.defaultPrevented ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey
        ) {
          return;
        }
        const evidence = document.getElementById(id);
        if (evidence instanceof HTMLDetailsElement) {
          evidence.open = true;
          requestAnimationFrame(() =>
            evidence.querySelector("summary")?.focus({ preventScroll: true }),
          );
        }
      }}
    >
      {children}
    </a>
  );
}
