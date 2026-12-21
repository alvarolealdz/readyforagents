# Free usage measurement

Qualified user = someone who completes a domain scan and then sees its report. A shared `/report/<domain>` URL runs a scan on open; its visitor qualifies only if that scan succeeds and the report becomes visible. Warm-instance cooldown results count as completed results. Examples, error/loading states, abandoned scans and badge loads do not qualify.

`ReportTracker` mounts only inside a successfully rendered real report. After document visibility is `visible`, it sends that **single actual page view** under normalized path **`/completed-scan`**. The app-level tracker skips report routes, so there is no double-counted synthetic view and no paid custom event. Other routes use their actual paths. Normalizing avoids sending scanned domains to analytics. Hidden reports wait for visibility. Free Vercel Web Analytics provides approximate Visitors and Page Views without analytics cookies; blockers and privacy-preserving visitor identifiers limit accuracy and cross-day deduplication. Do not describe these as verified people.

## Monday read

Before checking production, open a URL with `?internal=1` in every internal browser profile (including QA and automated checks). This browser-specific opt-out persists until site data is cleared or a URL with `?internal=0` is opened. Analytics also drops events from browsers that report WebDriver automation, but not all automated browsers do. Earlier visits and visits from browsers that weren't opted out cannot be separated reliably; report affected weeks as unavailable rather than including internal visits.

1. Open [Vercel Web Analytics](https://vercel.com/alvarolealdz-1944s-projects/readyforagents/analytics), production.
2. Select the previous complete UTC Monday–Sunday week. Record all-path **Visitors** and **Page Views**.
3. Filter **Page = `/completed-scan`**. Its **Visitors** is qualified users (approximate); its **Page Views** is completed report views, not users.
4. Repeat for the preceding complete week. Never sum daily unique visitor counts into weekly uniques.

Hobby currently includes 50,000 events/month across the team, no paid overages, no custom events and a one-month reporting window ([source](https://vercel.com/docs/analytics/limits-and-pricing)). Never enable Plus or upgrade. Capture weekly values each Monday. If the range is unavailable or collection unverified, report **unavailable**, not zero. A prelaunch baseline does not exist. Never seed test traffic into production analytics; local/CI runs do not collect production views. No database, receipt tables or historical SQL reconstruction are used.
