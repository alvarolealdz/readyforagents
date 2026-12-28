import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { createServer } from "vite";

const REFERENCE_SITES = [
  { domain: "resend.com", category: "Developer tools" },
  { domain: "supabase.com", category: "Developer tools" },
  { domain: "netlify.com", category: "Developer tools" },
  { domain: "neon.tech", category: "Developer tools" },
  { domain: "vercel.com", category: "Developer tools" },
  { domain: "mintlify.com", category: "Developer tools" },
  { domain: "linear.app", category: "SaaS" },
  { domain: "huggingface.co", category: "AI" },
  { domain: "github.com", category: "Developer tools" },
  { domain: "cloudflare.com", category: "Infrastructure" },
  { domain: "modelcontextprotocol.io", category: "AI standards" },
  { domain: "stripe.com", category: "Payments" },
  { domain: "cursor.com", category: "AI" },
  { domain: "slack.com", category: "SaaS" },
  { domain: "anthropic.com", category: "AI" },
  { domain: "shopify.com", category: "Commerce" },
  { domain: "notion.so", category: "SaaS" },
  { domain: "openai.com", category: "AI" },
  { domain: "wikipedia.org", category: "Reference" },
  { domain: "nytimes.com", category: "Media" },
];

const server = await createServer({
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "error",
});

try {
  const { scanDomain } = await server.ssrLoadModule("/lib/scanner/index.ts");
  const { blockScore, RUBRIC_VERSION } = await server.ssrLoadModule("/lib/types.ts");
  const entries = [];

  for (const site of REFERENCE_SITES) {
    const report = await scanDomain(site.domain);
    const blockById = Object.fromEntries(
      report.blocks.map((block) => [block.id, blockScore(block)]),
    );
    const notEvaluableChecks = report.blocks
      .flatMap((block) => block.checks)
      .filter((check) => check.status === "not-evaluable").length;

    entries.push({
      domain: report.domain,
      category: site.category,
      score: report.score,
      blocks: {
        discovery: blockById.discovery ?? 0,
        content: blockById.content ?? 0,
        protocols: blockById.protocols ?? 0,
        trust: blockById.trust ?? 0,
      },
      notEvaluableChecks,
      scannedAt: report.scannedAt,
    });
    console.log(
      `${String(report.score).padStart(3)}  ${report.domain.padEnd(24)} (${site.category}) ne=${notEvaluableChecks}`,
    );
  }

  entries.sort((a, b) => b.score - a.score || a.domain.localeCompare(b.domain));

  const dataset = {
    rubricVersion: RUBRIC_VERSION,
    scannedAt: new Date().toISOString().slice(0, 10),
    sampleSize: entries.length,
    note: `On-demand scans of a fixed set of public websites using Ready for Agents Rubric v${RUBRIC_VERSION}. Scores reflect public signals observed on the scan date; bot challenges and access limits can leave checks unevaluable.`,
    sites: entries,
  };

  const outPath = path.resolve("data/reference-benchmarks.json");
  await mkdir(path.dirname(outPath), { recursive: true });
  await writeFile(outPath, `${JSON.stringify(dataset, null, 2)}\n`, "utf8");
  console.log(`Wrote ${entries.length} real benchmark scans to ${outPath}`);
} finally {
  await server.close();
}
