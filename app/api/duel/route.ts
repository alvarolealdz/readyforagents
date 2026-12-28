import { normalizeDuel } from "@/lib/duel";
import { isSameOriginRequest } from "@/lib/request-origin";
import { runScan, ScanError } from "@/lib/scan-service";
import { duelCardToken } from "@/lib/signed-duel";
import { getStore } from "@/lib/store";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(request: Request) {
  const headers: Record<string, string> = { "Cache-Control": "no-store" };
  const failure = (error: string, status: number) => Response.json({ error }, { status, headers });
  if (!isSameOriginRequest(request)) return failure("Use the duel form on this site.", 403);
  if (
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json"
  )
    return failure("Send two domains as JSON.", 415);
  const reader = request.body?.getReader();
  let body = "";
  try {
    if (!reader) return failure("Enter two valid domains to compare.", 400);
    let bytes = 0;
    const decoder = new TextDecoder("utf-8", { fatal: true });
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 1024) {
        void reader.cancel().catch(() => {});
        return failure("Request is too large.", 413);
      }
      body += decoder.decode(value, { stream: true });
    }
    body += decoder.decode();
  } catch {
    return failure("Enter two valid domains to compare.", 400);
  }

  let a: string;
  let b: string;
  try {
    const data: unknown = JSON.parse(body);
    if (
      !data ||
      typeof data !== "object" ||
      !("a" in data) ||
      !("b" in data) ||
      typeof data.a !== "string" ||
      typeof data.b !== "string"
    )
      return failure("Enter two valid domains to compare.", 400);
    [a, b] = normalizeDuel(data.a, data.b);
  } catch (error) {
    return failure(
      error instanceof SyntaxError
        ? "Enter two valid domains to compare."
        : (error as Error).message,
      400,
    );
  }

  try {
    const ip = process.env.VERCEL
      ? request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() || "unknown"
      : "local";
    const store = getStore();
    const [left, right] = await Promise.allSettled([runScan(a, ip, store), runScan(b, ip, store)]);
    if (left.status === "fulfilled" && right.status === "fulfilled") {
      return Response.json(
        {
          a: left.value,
          b: right.value,
          cardPath: `/api/duel-card.svg?s=${duelCardToken(left.value.report, right.value.report)}`,
        },
        { headers },
      );
    }
    const errors = (
      [
        [a, left],
        [b, right],
      ] as const
    ).flatMap(([domain, result]) => {
      if (result.status === "fulfilled") return [];
      const error = result.reason;
      return [
        {
          message: `${domain}: ${error instanceof ScanError ? error.message : "Scan unavailable. Please try again."}`,
          status: error instanceof ScanError ? error.status : 503,
          retry: error instanceof ScanError ? error.retryAfter : 0,
        },
      ];
    });
    const retry = Math.max(...errors.map((error) => error.retry));
    if (retry) headers["Retry-After"] = String(retry);
    return failure(errors.map((error) => error.message).join(" "), errors[0].status);
  } catch {
    return failure("The duel service is temporarily unavailable. Please try again later.", 503);
  }
}
