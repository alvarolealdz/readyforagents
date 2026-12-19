import Link from "next/link";
export default function NotFound() {
  return (
    <section className="empty-state">
      <span className="eyebrow">404</span>
      <h1>Nothing to check here.</h1>
      <p>This page doesn’t exist. Start with a public domain instead.</p>
      <Link href="/" className="button button-primary">
        Check a website →
      </Link>
    </section>
  );
}
