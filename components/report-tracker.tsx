"use client";
import { inject, pageview } from "@vercel/analytics";
import { useEffect } from "react";
import { excludeInternalTraffic } from "@/lib/analytics";

// Mounted only after a scan succeeds and its report is rendered, never on examples/errors.
export function ReportTracker({ production }: { production: boolean }) {
  useEffect(() => {
    let sent = false;
    const record = () => {
      if (!production || sent || document.visibilityState !== "visible") return;
      sent = true;
      inject({ disableAutoTrack: true, beforeSend: excludeInternalTraffic });
      // This aliases the actual report view; it is not an additional/custom paid event.
      pageview({ path: "/completed-scan", route: "/completed-scan" });
    };
    record();
    document.addEventListener("visibilitychange", record);
    return () => document.removeEventListener("visibilitychange", record);
  }, [production]);
  return null;
}
