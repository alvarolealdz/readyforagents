"use client";
import { inject, pageview } from "@vercel/analytics";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { excludeInternalTraffic, isInternalTraffic } from "@/lib/analytics";

export function Analytics() {
  const pathname = usePathname();
  useEffect(() => {
    isInternalTraffic();
    inject({ disableAutoTrack: true, beforeSend: excludeInternalTraffic });
  }, []);
  useEffect(() => {
    if (!pathname.startsWith("/report/") && !pathname.startsWith("/duel/"))
      pageview({ path: pathname, route: pathname });
  }, [pathname]);
  return null;
}
