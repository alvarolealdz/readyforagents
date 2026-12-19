import { badgeSvg } from "@/lib/badge";
import { normalizeDomain } from "@/lib/domain";
import { readBadgeToken } from "@/lib/signed-badge";
import { getStore } from "@/lib/store";
import { CACHE_HEADERS } from "@/lib/types";

export async function GET(request: Request, context: { params: Promise<{ domain: string }> }) {
  const raw = (await context.params).domain.replace(/\.svg$/, "");
  let domain: string;
  try {
    domain = normalizeDomain(raw);
    if (domain !== raw) throw new Error("invalid");
  } catch {
    return new Response("Invalid domain", { status: 400 });
  }
  try {
    const token = new URL(request.url).searchParams.get("s");
    const score = token
      ? readBadgeToken(token, domain)
      : ((await getStore().get(domain))?.score ?? null);
    return new Response(badgeSvg(score), {
      headers: {
        ...CACHE_HEADERS,
        "Content-Type": "image/svg+xml",
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      },
    });
  } catch {
    return new Response("Invalid, expired or unavailable report", {
      status: 400,
      headers: { "Cache-Control": "no-store" },
    });
  }
}
