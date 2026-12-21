# Ready for Agents

Portfolio-wide workflow and visual rules live in the Devin global rule `portfolio-rules`. Use PR → CI → exact-SHA Chief Anti Slop Officer → authorized merge.

Next.js App Router, React, strict TypeScript, plain CSS, Vercel. No database, paid LLM or account system. DM Sans; accent `#1d4ed8`.

- Node 22 (`.nvmrc`), `npm ci`, `npm run dev`.
- Checks: `npm run lint`, `npm test`, `npm run typecheck`, `npm run build`.
- No pre-commit hooks; GitHub Actions runs the checks. Build needs no secrets.
- Production (including local `npm run start`) needs stable random `REPORT_SIGNING_KEY` (>=32 characters) solely for dated badge signatures. Generate a throwaway local key for acceptance tests, never commit it; rotating it invalidates issued badges. Only development/test mode has a non-production fallback.
- A shared `/report/<domain>` link runs a bounded scan when opened in a browser. Never depend on memory surviving cold starts; disclose that cooldown/cache/limits are best-effort per instance. Badges carry the signed score and do not scan.
- Preserve HTTPS/443, DNS-pinned public IPv4, two redirect hops, 1 MB/response, 4 s per request including its redirects, 8 s network budget, <=24 wire requests and <=6 concurrent. No JS execution, credentials, MCP initialization, tools or payments. Label draft standards and structural-only detection honestly.
- Budgets per instance: 10 new scans/IP/UTC hour, 10-minute domain cooldown, 100 new scans/UTC day and 1,000/month. They reset on cold starts; no global/durable guarantee. Monitor free platform caps, never upgrade or evade limits. No cron or manual preview/redeploy.

## Weekly methodology review

Each week, verify `app/methodology/page.tsx` against `lib/scanner/`, `lib/types.ts`, `lib/generators.ts`, the report and badge routes, `lib/store.ts`, `data/reference-benchmarks.json` and the linked standards or proposals. Correct any drift and prepend a dated summary to `lib/methodology.ts`; that date sets “Last reviewed.” If there was no drift, say so in the entry. Keep the review date separate from the benchmark scan date.

## Weekly numbers

Before any internal production browsing, set and verify the opt-out in each browser profile as described in [the analytics guide](docs/analytics.md#monday-read). If it cannot be verified, use local or CI. Report weeks when internal visits cannot be separated as unavailable.

Qualified user = someone who completes a domain scan **and sees the report**. The report’s actual visible page view is normalized to `/completed-scan` in free Vercel Web Analytics; failed/unfinished scans, examples and badge loads do not qualify. A shared-link visitor qualifies only after its scan succeeds. No extra custom event or invented view is sent. At [Web Analytics](https://vercel.com/alvarolealdz-1944s-projects/readyforagents/analytics), select the previous full UTC Monday–Sunday week: read all-path **Visitors** and **Page Views**, then filter **Page = `/completed-scan`** and read **Visitors** as qualified users. Repeat for the preceding full week. These are approximate anonymous visitors, not verified or perfectly cross-day-deduplicated people. Never sum daily uniques; say unavailable if collection/range is unavailable. No prelaunch baseline exists. Export each Monday (free reporting window: one month). Details: [docs/analytics.md](docs/analytics.md).

Hosting consumption estimates, cache policy and DNS: [docs/hosting.md](docs/hosting.md).

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
