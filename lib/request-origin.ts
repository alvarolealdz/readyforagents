// Compare against the browser-facing Host, not Next's internal bind/proxy URL.
// Host cannot be set by browser fetch; do not trust an arbitrary X-Forwarded-Host.
export function isSameOriginRequest(request: Request): boolean {
  if (request.headers.get("sec-fetch-site") === "cross-site") return false;
  const origin = request.headers.get("origin");
  if (!origin) return true; // Non-browser clients still face content-type and rate limits.
  try {
    const parsed = new URL(origin);
    const host = request.headers.get("host") ?? new URL(request.url).host;
    return (
      (parsed.protocol === "https:" || parsed.protocol === "http:") &&
      parsed.origin === origin &&
      parsed.host === host.toLowerCase()
    );
  } catch {
    return false;
  }
}

// Vercel overwrites x-vercel-forwarded-for. Never trust user-supplied x-forwarded-for there.
export function clientIp(request: Request): string {
  return process.env.VERCEL
    ? request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() || "unknown"
    : "local";
}
