# Hosting envelope

Before MVP: empty Vercel project, no working app. After: home/example/methodology/privacy, public artifacts and report shells are static/ISR. Report shells cache for one hour; opening one in a browser explicitly calls the scan POST. Shared reports are re-run links, not durable records. A warm instance may reuse its ten-minute result.

Uncached work is the explicit scan POST and cold badge requests. Each scan has <=24 wire GETs, <=6 concurrent, <=1 MB/response, <=4 seconds/request and <=8 seconds total network wait; parsing is bounded. No LLM or database calls. At 1,000 scans/month this means <=24,000 outbound fetches and <=8,000 seconds network wait (not active CPU). Shared-link opens can add scans, so measure actual traffic. The 10/IP/hour, 100/day and 1,000/month budgets are **per instance**, reset on cold starts, and cannot guarantee fleet-wide caps. Monitor Vercel Hobby CPU/invocations; stop at platform limits, never upgrade or evade them. No cron.

Badges use a compact HMAC-signed domain/score/time token. They require no report cache or scan, use one-hour CDN cache plus one-day stale allowance, and expire after 30 days on origin validation (a cached badge may outlive that slightly). They represent the dated scan, not a continuously updated score. Keep `REPORT_SIGNING_KEY` stable and secret; rotating it invalidates all existing badges. The report URL is clean and carries no token.

Vercel project `readyforagents`, team `team_D55P2PrFzO8wa5QDvxfWpB4E`, Node 22, Git production deployment. No manual preview/redeploy. Owner set Namecheap nameservers to `ns1.vercel-dns.com` and `ns2.vercel-dns.com`; Vercel must host the DNS zone. Apex `readyforagents.dev`, `www` 308 redirects to apex. Verify actual DNS and HTTPS, not merely Vercel’s ownership flag.
