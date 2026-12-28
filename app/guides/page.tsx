import Link from "next/link";
import { standardMetadata } from "@/components/standard-landing";
import { platformGuides } from "@/lib/platform-guides";
import { GuideRescan, GuideSchema } from "./guide-layout";
import styles from "./guides.module.css";

const page = {
  path: "/guides",
  title: "Platform guides",
  description:
    "See what the Ready for Agents scanner checks and how to publish those signals on Next.js, Shopify, WordPress and Cloudflare.",
} as const;

export const metadata = standardMetadata(page);

export default function GuidesPage() {
  return (
    <article className={`prose ${styles.guide}`}>
      <h1>{page.title}</h1>
      <p className="lead">{page.description}</p>
      <ul className={styles.platforms}>
        {Object.entries(platformGuides).map(([slug, { name, summary }]) => (
          <li key={slug}>
            <h2>
              <Link href={`/guides/${slug}`}>{name}</Link>
            </h2>
            <p>{summary}</p>
          </li>
        ))}
      </ul>
      <p>
        The scanner reads public responses; it does not run tools or certify integrations. See the{" "}
        <Link href="/methodology">scoring methodology</Link> for the full rubric.
      </p>
      <GuideRescan />
      <GuideSchema {...page} />
    </article>
  );
}
