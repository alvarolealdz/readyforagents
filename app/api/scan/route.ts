import { isSameOriginRequest } from "@/lib/request-origin";
import { runScan, ScanError } from "@/lib/scan-service";
import { badgeToken } from "@/lib/signed-badge";
import { getStore } from "@/lib/store";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(request: Request) {
  const headers: Record<string, string> = { "Cache-Control": "no-store" };
  if (!isSameOriginRequest(request))
    return Response.json({ error: "Use the scan form on this site." }, { status: 403, headers });
  if (!request.headers.get("content-type")?.includes("application/json"))
    return Response.json({ error: "Send a JSON domain." }, { status: 415, headers });
  const reader = request.body?.getReader();
  let body = "";
  try {
    if (!reader) throw new Error("missing body");
    let bytes = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 1024) {
        await reader.cancel();
        return Response.json({ error: "Request is too large." }, { status: 413, headers });
      }
      body += new TextDecoder().decode(value);
    }
    const data: unknown = JSON.parse(body);
    if (!data || typeof data !== "object" || !("domain" in data) || typeof data.domain !== "string")
      throw new Error("invalid body");
    // Vercel overwrites x-vercel-forwarded-for. Never trust user-supplied x-forwarded-for there.
    const ip = process.env.VERCEL
      ? request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() || "unknown"
      : "local";
    const result = await runScan(data.domain, ip, getStore());
    return Response.json(
      {
        domain: result.report.domain,
        cached: result.cached,
        nextScanAt: result.report.nextScanAt,
        report: result.report,
        badgePath: `/api/badge/${result.report.domain}.svg?s=${badgeToken(result.report)}`,
      },
      { headers },
    );
  } catch (error) {
    if (error instanceof ScanError) {
      if (error.retryAfter) headers["Retry-After"] = String(error.retryAfter);
      return Response.json({ error: error.message }, { status: error.status, headers });
    }
    if (
      error instanceof SyntaxError ||
      (error instanceof Error && ["missing body", "invalid body"].includes(error.message))
    ) {
      return Response.json({ error: "Enter a valid domain to scan." }, { status: 400, headers });
    }
    return Response.json(
      { error: "The scan service is temporarily unavailable. Please try again later." },
      { status: 503, headers },
    );
  }
}
