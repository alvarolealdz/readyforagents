import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import * as z from "zod";
import { clientIp } from "./request-origin";
import { runScan } from "./scan-service";
import { getStore } from "./store";
import { blockScore, SITE_URL } from "./types";

// Titles, excerpts and evidence from scanned sites are left out: they are untrusted text.
const output = z.object({
  domain: z.string(),
  score: z.number().int().min(0).max(100),
  band: z.string(),
  reportUrl: z.url(),
  scannedAt: z.string(),
  cached: z.boolean(),
  blocks: z.array(z.object({ label: z.string(), score: z.number(), max: z.number() })),
  checks: z.array(
    z.object({
      id: z.string(),
      label: z.string(),
      status: z.enum(["pass", "partial", "fail", "not-evaluable"]),
      points: z.number(),
      max: z.number(),
    }),
  ),
});

function createServer(ip: string) {
  let scanInvoked = false;
  const server = new McpServer({ name: "readyforagents", version: "1.0.0" });
  server.registerTool(
    "scan_site",
    {
      title: "Scan a site for agent readiness signals",
      description:
        "Run a bounded, read-only scan of a public HTTPS domain and return its 0-100 public signal score, check statuses and report link. It does not test whether an agent can use the site. Results may be reused for ten minutes; free rate limits apply.",
      inputSchema: z.object({
        domain: z.string().max(253).describe("Public domain, for example example.com"),
      }),
      outputSchema: output,
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async ({ domain }) => {
      if (scanInvoked) {
        return {
          content: [{ type: "text", text: "Only one scan_site call is allowed per HTTP request." }],
          isError: true,
        };
      }
      scanInvoked = true;
      try {
        const { report, cached } = await runScan(domain, ip, getStore());
        const result = {
          domain: report.domain,
          score: report.score,
          band: report.band,
          reportUrl: `${SITE_URL}/report/${report.domain}`,
          scannedAt: report.scannedAt,
          cached,
          blocks: report.blocks.map((block) => ({
            label: block.label,
            score: blockScore(block),
            max: block.checks.reduce((sum, check) => sum + check.max, 0),
          })),
          checks: report.blocks.flatMap((block) =>
            block.checks.map(({ id, label, status, points, max }) => ({
              id,
              label,
              status,
              points,
              max,
            })),
          ),
        };
        return {
          content: [
            {
              type: "text",
              text: `${result.domain}: ${result.score}/100 (${result.band}) public signal score, scanned ${result.scannedAt}.\nReport: ${result.reportUrl}\nOpening the report runs a scan or reuses a recent result. This link is not a permanent snapshot.`,
            },
            { type: "text", text: JSON.stringify(result) },
          ],
          structuredContent: result,
        };
      } catch (error) {
        return {
          content: [{ type: "text", text: (error as Error).message }],
          isError: true,
        };
      }
    },
  );
  return server;
}

// A fresh server per request and no subscription streams: nothing is held between calls.
export const mcpHandler = createMcpHandler(
  ({ requestInfo }) => createServer(requestInfo ? clientIp(requestInfo) : "unknown"),
  { maxRequestBodySize: 16_384, maxSubscriptions: 0 },
);
