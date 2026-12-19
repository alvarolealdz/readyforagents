"use client";
import { inject, pageview } from "@vercel/analytics";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

export function Analytics() {
  const pathname = usePathname();
  useEffect(() => {
    inject({ disableAutoTrack: true });
  }, []);
  useEffect(() => {
    if (!pathname.startsWith("/report/")) pageview({ path: pathname, route: pathname });
  }, [pathname]);
  return null;
}
