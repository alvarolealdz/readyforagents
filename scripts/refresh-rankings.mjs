import { writeFile } from "node:fs/promises";
import { createServer } from "vite";

const panel = {
  ai: [
    "openai.com",
    "anthropic.com",
    "huggingface.co",
    "cursor.com",
    "perplexity.ai",
    "mistral.ai",
    "cohere.com",
    "replicate.com",
    "groq.com",
    "together.ai",
    "elevenlabs.io",
    "runwayml.com",
    "scale.com",
    "wandb.ai",
    "langchain.com",
    "llamaindex.ai",
    "deepmind.google",
  ],
  devtools: [
    "resend.com",
    "supabase.com",
    "netlify.com",
    "neon.tech",
    "vercel.com",
    "mintlify.com",
    "github.com",
    "cloudflare.com",
    "sentry.io",
    "posthog.com",
    "planetscale.com",
    "fly.io",
    "railway.com",
    "render.com",
    "clerk.com",
    "prisma.io",
    "datadoghq.com",
  ],
  saas: [
    "linear.app",
    "notion.so",
    "slack.com",
    "stripe.com",
    "figma.com",
    "shopify.com",
    "hubspot.com",
    "intercom.com",
    "airtable.com",
    "loom.com",
    "miro.com",
    "calendly.com",
    "zapier.com",
    "webflow.com",
    "retool.com",
    "atlassian.com",
  ],
};

const server = await createServer({
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "error",
});

try {
  const { scanDomain } = await server.ssrLoadModule("/lib/scanner/index.ts");
  const { blockScore, RUBRIC_VERSION } = await server.ssrLoadModule("/lib/types.ts");
  const sites = [];
  const failures = [];

  for (const [sector, domains] of Object.entries(panel)) {
    for (const domain of domains) {
      try {
        const report = await scanDomain(domain);
        const blocks = Object.fromEntries(
          report.blocks.map((block) => [block.id, blockScore(block)]),
        );
        const notEvaluableChecks = report.blocks
          .flatMap((block) => block.checks)
          .filter((check) => check.status === "not-evaluable").length;
        sites.push({
          domain: report.domain,
          sector,
          score: report.score,
          blocks,
          notEvaluableChecks,
          scannedAt: report.scannedAt,
        });
        console.log(`${report.score}  ${report.domain} (${sector}) ne=${notEvaluableChecks}`);
      } catch (error) {
        failures.push(new Error(`Could not scan ${domain}`, { cause: error }));
        console.error(`${domain}: ${error.message}`);
      }
    }
  }

  if (failures.length) throw new AggregateError(failures, "Rankings snapshot was not updated.");
  const scannedAt = sites[0].scannedAt.slice(0, 10);
  sites.sort((a, b) => b.score - a.score || a.domain.localeCompare(b.domain));

  const dataset = { rubricVersion: RUBRIC_VERSION, scannedAt, sites };
  const output = new URL("../data/sector-rankings.json", import.meta.url);
  await writeFile(output, `${JSON.stringify(dataset, null, 2)}\n`);
  console.log(`Wrote ${sites.length} observed ranking scans to ${output.pathname}`);
} finally {
  await server.close();
}
