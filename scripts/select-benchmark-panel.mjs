import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { gunzipSync } from "node:zlib";
import { createServer } from "vite";

const [metadataPath, csvPath, seed, output] = process.argv.slice(2);
if (!metadataPath || !csvPath || !seed || !output) {
  throw new Error(
    "Usage: node scripts/select-benchmark-panel.mjs SOURCE.json INPUT.csv[.gz] SEED OUTPUT.json",
  );
}
const source = JSON.parse(await readFile(metadataPath, "utf8"));
if (
  !["Tranco", "CrUX"].includes(source.name) ||
  ![
    "id",
    "url",
    "attribution",
    "license",
    "licenseUrl",
    "licenseEvidence",
    "releaseDate",
    "rankKind",
  ].every((field) => typeof source[field] === "string" && source[field].length > 0)
) {
  throw new Error(
    "Supply provenance, attribution and verified dataset reuse terms for the panel source.",
  );
}
const compressed = await readFile(csvPath);
const csv = csvPath.endsWith(".gz") ? gunzipSync(compressed) : compressed;
source.inputSha256 = createHash("sha256").update(compressed).digest("hex");

const vite = await createServer({
  server: { middlewareMode: true, ws: false, watch: null },
  appType: "custom",
  logLevel: "error",
});
try {
  const { selectPanel } = await vite.ssrLoadModule("/lib/benchmark-panel.ts");
  const panel = selectPanel(csv.toString("utf8"), source, seed);
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, `${JSON.stringify(panel, null, 2)}\n`, { flag: "wx" });
  console.log(
    panel.strata
      .map((s) => `${s.label}: ${s.planned} selected from ${s.eligible} eligible hostnames`)
      .join("\n"),
  );
} finally {
  await vite.close();
}
