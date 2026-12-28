import { ScanForm } from "@/components/scan-form";
import { SITE_URL } from "@/lib/types";
import styles from "./guides.module.css";

export function GuideSchema({
  path,
  title,
  description,
}: {
  path: string;
  title: string;
  description: string;
}) {
  return (
    <script
      type="application/ld+json"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: first-party JSON-LD with HTML delimiters escaped.
      dangerouslySetInnerHTML={{
        __html: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: title,
          description,
          url: `${SITE_URL}${path}`,
          inLanguage: "en",
        }).replace(/</g, "\\u003c"),
      }}
    />
  );
}

export function GuideRescan() {
  return (
    <section id="re-scan" aria-labelledby="rescan-heading" className={styles.guideSection}>
      <h2 id="rescan-heading">Re-scan your site</h2>
      <p>
        Once your changes are public, enter your domain. A scan can reuse a recent result for up to
        10 minutes on the same instance. If the report says it reused a result, wait for the
        cooldown before checking again.
      </p>
      <ScanForm />
    </section>
  );
}
