"use client";
import { inject, pageview } from "@vercel/analytics";
import { useEffect, useRef } from "react";
import { excludeInternalTraffic } from "@/lib/analytics";

// Mounted only after a scan succeeds and its report is rendered, never on examples/errors.
export function ReportTracker({
  production,
  ready = true,
}: {
  production: boolean;
  ready?: boolean;
}) {
  const sent = useRef(false);
  useEffect(() => {
    if (!production || !ready || sent.current) return;
    const record = () => {
      if (sent.current || document.visibilityState !== "visible") return;
      sent.current = true;
      inject({ disableAutoTrack: true, beforeSend: excludeInternalTraffic });
      // This aliases the actual report view; it is not an additional/custom paid event.
      pageview({ path: "/completed-scan", route: "/completed-scan" });
    };
    record();
    document.addEventListener("visibilitychange", record);
    return () => document.removeEventListener("visibilitychange", record);
  }, [production, ready]);
  return null;
}
