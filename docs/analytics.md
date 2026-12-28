# Free usage measurement

Qualified user = someone who completes a domain scan and then sees its report, or sees a duel after both scans complete. Shared report and duel URLs run their scans on open; their visitors qualify only if the result becomes visible. Warm-instance cooldown results count as completed results. Examples, error/loading states, abandoned scans, badges and duel card loads do not qualify.

`ReportTracker` mounts only once a real report or duel has rendered successfully. When the result is present and document visibility is `visible`, it sends that **single actual page view** under normalized path **`/completed-scan`**. Rescanning the same duel pair without navigating does not send another page view. The app-level tracker skips domain-specific report and duel routes, so there is no double-counted synthetic view and no paid custom event. Other routes, including the duel form, use their actual paths. Normalizing avoids sending scanned domains to analytics. Hidden results wait for visibility. Free Vercel Web Analytics provides approximate Visitors and Page Views without analytics cookies; blockers and privacy-preserving visitor identifiers limit accuracy and cross-day deduplication. Do not describe these as verified people.

## Monday read

Before internal production checks (including QA and automation), open a fresh tab with `?internal=1` in every browser profile and confirm `internal-traffic=1` in this site's localStorage. If only sessionStorage holds the marker, use that same tab. If neither store holds it, use local or CI instead: the exclusion survives in-app navigation in the marked document but not a fresh unmarked load. To restore measurement, close existing site tabs and clear the site's stored data before opening an unmarked URL; `?internal=0` does nothing. Browsers that report WebDriver are also excluded, but not all automation reports it. Visits recorded before a verified exclusion cannot be reliably separated; report affected weeks as unavailable.

1. Open [Vercel Web Analytics](https://vercel.com/alvarolealdz-1944s-projects/readyforagents/analytics), production.
2. Select the previous complete UTC Monday–Sunday week. Record all-path **Visitors** and **Page Views**.
3. Filter **Page = `/completed-scan`**. Its **Visitors** is qualified users (approximate); its **Page Views** is completed report or duel views, not users.
4. Repeat for the preceding complete week. Never sum daily unique visitor counts into weekly uniques.

Hobby currently includes 50,000 events/month across the team, no paid overages, no custom events and a one-month reporting window ([source](https://vercel.com/docs/analytics/limits-and-pricing)). Never enable Plus or upgrade. Capture weekly values each Monday. If the range is unavailable or collection unverified, report **unavailable**, not zero. A prelaunch baseline does not exist. Never seed test traffic into production analytics; local/CI runs do not collect production views. No database, receipt tables or historical SQL reconstruction are used.
