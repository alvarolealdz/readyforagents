import { duelCardSvg, readDuelCardToken } from "@/lib/signed-duel";
import { CACHE_HEADERS } from "@/lib/types";

export async function GET(request: Request) {
  try {
    const token = new URL(request.url).searchParams.get("s") ?? "";
    return new Response(duelCardSvg(readDuelCardToken(token)), {
      headers: {
        ...CACHE_HEADERS,
        "Content-Type": "image/svg+xml; charset=utf-8",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  } catch {
    return new Response("Invalid or expired duel card.", {
      status: 400,
      headers: { "Cache-Control": "no-store" },
    });
  }
}
