import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Analytics } from "@/components/analytics";
import { ResourcesNav } from "@/components/resources-nav";
import "@fontsource/dm-sans/400.css";
import "@fontsource/dm-sans/500.css";
import "@fontsource/dm-sans/600.css";
import "@fontsource/dm-sans/700.css";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://readyforagents.dev"),
  title: {
    default: "Ready for Agents: Check your website’s public agent signals",
    template: "%s · Ready for Agents",
  },
  description:
    "See which public discovery files, readable pages and protocol metadata we detect. Get a 0–100 checklist score, editable drafts and a shareable report. Free, no signup.",
  openGraph: {
    type: "website",
    siteName: "Ready for Agents",
    locale: "en_US",
    images: [
      { url: "/brand/social-logo.png", width: 256, height: 256, alt: "Ready for Agents logo" },
    ],
  },
  twitter: {
    card: "summary",
    images: [{ url: "/brand/social-logo.png", alt: "Ready for Agents logo" }],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <div className="site-shell">
          <header className="site-header">
            <Link href="/" className="wordmark" aria-label="Ready for Agents home">
              <Image
                src="/brand/readyforagents-logo.webp"
                alt=""
                width={840}
                height={163}
                className="brand-logo"
                loading="eager"
                unoptimized
              />
            </Link>
            <nav aria-label="Main navigation">
              <Link href="/example" className="nav-example">
                Example report
              </Link>
              <ResourcesNav />
              <Link href="/blog">Blog</Link>
            </nav>
          </header>
          <main id="main" tabIndex={-1}>
            {children}
          </main>
          <footer className="site-footer">
            <div>
              <Link href="/" className="footer-brand" aria-label="Ready for Agents home">
                <Image
                  src="/brand/readyforagents-logo.webp"
                  alt=""
                  width={840}
                  height={163}
                  className="brand-logo"
                  unoptimized
                />
              </Link>
              <span>Public signals. Practical next steps.</span>
            </div>
            <nav aria-label="Footer navigation">
              <Link href="/methodology">Methodology</Link>
              <Link href="/guides">Platform guides</Link>
              <Link href="/benchmarks">Benchmarks</Link>
              <Link href="/rankings">Rankings</Link>
              <Link href="/duel">Duel</Link>
              <Link href="/webmcp-route-tests">WebMCP Route Tests</Link>
              <Link href="/blog">Blog</Link>
              <Link href="/privacy">Privacy</Link>
              <a
                href="https://github.com/alvarolealdz/readyforagents"
                target="_blank"
                rel="noreferrer"
              >
                Source ↗
              </a>
              <a href="https://mcpdistrict.com" target="_blank" rel="noreferrer">
                MCP District ↗
              </a>
            </nav>
          </footer>
        </div>
        {process.env.VERCEL_ENV === "production" && <Analytics />}
      </body>
    </html>
  );
}
