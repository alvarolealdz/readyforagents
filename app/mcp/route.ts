import { mcpHandler } from "@/lib/mcp";
import { isSameOriginRequest } from "@/lib/request-origin";

export const runtime = "nodejs";
export const maxDuration = 30;

async function handle(request: Request) {
  const response = isSameOriginRequest(request)
    ? await mcpHandler.fetch(request)
    : Response.json({ error: "Cross-origin browser requests are not allowed." }, { status: 403 });
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export { handle as DELETE, handle as GET, handle as POST };
