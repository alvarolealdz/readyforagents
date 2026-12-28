import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyButton } from "@/components/copy-button";
import { standardMetadata } from "@/components/standard-landing";
import {
  guideCheckSources,
  guideChecks,
  guideVerified,
  isPlatformSlug,
  platformGuides,
} from "@/lib/platform-guides";
import { GuideRescan, GuideSchema } from "../guide-layout";
import styles from "../guides.module.css";

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(platformGuides).map((platform) => ({ platform }));
}

type Props = { params: Promise<{ platform: string }> };

async function getGuide(params: Props["params"]) {
  const { platform } = await params;
  if (!isPlatformSlug(platform)) notFound();
  const guide = platformGuides[platform];
  return {
    guide,
    page: {
      path: `/guides/${platform}` as const,
      title: `Ready for Agents on ${guide.name}`,
      description: guide.summary,
    },
  };
}

export async function generateMetadata({ params }: Props) {
  const { page } = await getGuide(params);
  return standardMetadata(page);
}

export default async function PlatformGuidePage({ params }: Props) {
  const { guide, page } = await getGuide(params);
  const { snippet } = guide;
  const docs: Record<string, { title: string; url: string }> = guide.docs;

  return (
    <article className={`prose ${styles.guide}`}>
      <p className={styles.back}>
        <Link href="/guides">All platform guides</Link>
      </p>
      <h1>{page.title}</h1>
      <p>
        Last verified: <time dateTime={guideVerified.iso}>{guideVerified.display}</time>
      </p>
      <p className="lead">{guide.intro}</p>
      <p>
        Use the checks that fit your site. Don’t publish placeholder cards or enable OAuth or
        payments to raise a score. The <Link href="/methodology">scoring methodology</Link> lists
        the underlying specifications and scan limits.
      </p>
      <nav aria-label="On this page" className={styles.contents}>
        <ul>
          {guideChecks.map(({ name }) => (
            <li key={name}>
              <a href={`#${name.toLowerCase()}`}>{name}</a>
            </li>
          ))}
          <li>
            <a href="#example">Code example</a>
          </li>
          <li>
            <a href="#re-scan">Re-scan</a>
          </li>
        </ul>
      </nav>
      {guideChecks.map(({ name, checks }) => (
        <section key={name} id={name.toLowerCase()} className={styles.guideSection}>
          <h2>{name}</h2>
          <ul className={styles.checks}>
            {checks.map(({ id, title, points, target }) => {
              const step = guide.steps[id];
              const sources = [
                ...(guideCheckSources[id] ?? []),
                ...step.docs.map((key) => docs[key]),
              ];
              return (
                <li key={id} id={id}>
                  <div className={styles.checkTitle}>
                    <h3>{title}</h3>
                    <span>{points} pts</span>
                  </div>
                  <p>{step.text}</p>
                  <p>
                    <strong>What scores:</strong> {target}
                  </p>
                  <ul aria-label={`${title} documentation`} className={styles.sources}>
                    {sources.map(({ title, url }) => (
                      <li key={url}>
                        <a href={url}>{title}</a>
                      </li>
                    ))}
                  </ul>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <section id="example" className={styles.guideSection}>
        <h2>{snippet.title}</h2>
        <p>{snippet.context}</p>
        <pre>
          <code>{snippet.code}</code>
        </pre>
        <CopyButton text={snippet.code}>Copy example</CopyButton>
      </section>
      <GuideRescan />
      <GuideSchema {...page} />
    </article>
  );
}
