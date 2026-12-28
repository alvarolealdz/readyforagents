const nextDocs = "https://nextjs.org/docs/app";
const shopifyDev = "https://shopify.dev/docs";
const shopifyHelp = "https://help.shopify.com/en/manual";
const wordpressDocs = "https://developer.wordpress.org";
const cloudflareDocs = "https://developers.cloudflare.com";

export const guideVerified = { iso: "2026-12-28", display: "December 28, 2026" };

export const guideChecks = [
  {
    name: "Discovery",
    checks: [
      {
        id: "robots",
        title: "Robots & content signals",
        points: 8,
        target:
          "Return plain text at /robots.txt with a User-agent line. Earn 4 points if there is no blanket restriction for OAI-SearchBot, Claude-SearchBot or PerplexityBot, and 4 for a Content-Signal preference (search, ai-input or ai-train set to yes or no). Choose the policy you actually want; this is not a test of individual URLs.",
      },
      {
        id: "sitemap",
        title: "XML sitemap",
        points: 5,
        target:
          "Serve sitemap XML with a urlset or sitemapindex root and at least one loc element. The scan tries /sitemap.xml, then the first Sitemap URL in robots.txt if it starts on the homepage’s final HTTPS host.",
      },
      {
        id: "llms",
        title: "llms.txt",
        points: 8,
        target:
          "Serve plain text or Markdown with an H1, blockquote summary, H2 and a Markdown list link. A nonempty text file without that structure earns 4 points. If the root file falls short, the scan can try one same-host path ending in /llms.txt linked from the homepage with rel=describedby.",
      },
      {
        id: "links",
        title: "Agent link discovery",
        points: 4,
        target:
          "Declare rel=describedby, rel=api-catalog or a rel=alternate with type=text/markdown in a homepage Link header or HTML link element. The declaration earns the points; the scanner does not verify every linked document.",
      },
    ],
  },
  {
    name: "Content",
    checks: [
      {
        id: "markdown",
        title: "Clean Markdown",
        points: 9,
        target:
          "Serve an H1 and at least 30 trimmed characters as text/markdown or text/plain without an HTML document wrapper. The scanner tries GET / with Accept: text/markdown, then /index.md and /llms-full.txt.",
      },
      {
        id: "pricing",
        title: "Pricing in Markdown",
        points: 8,
        target:
          "Serve nonempty text/markdown or text/plain at /pricing.md, not an HTML page or a not-found message. The fallback is a homepage anchor to a same-host path ending in /pricing (with or without a trailing slash) that returns HTML with price-like text; it earns 4 points.",
      },
      {
        id: "html",
        title: "Readable server HTML",
        points: 5,
        target:
          "Return HTTP 200 and at least 120 characters of normalized text in the initial homepage body, excluding scripts, styles, noscript, templates and SVG. The scanner does not run browser JavaScript; a detected bot challenge makes this check not evaluable.",
      },
      {
        id: "schema",
        title: "Structured data",
        points: 3,
        target:
          "Include parseable application/ld+json in the initial homepage with an @type object, either by itself or in an array or @graph. Describe the entity that is actually on the page.",
      },
    ],
  },
  {
    name: "Protocols",
    checks: [
      {
        id: "mcp",
        title: "MCP discovery",
        points: 10,
        target:
          "If you run a remote MCP server, publish a v1 Server Card with the official v1 schema URI, namespaced name, description, version and an SSE or Streamable HTTP remote with a concrete HTTP(S) URL. Publish through the draft AI Catalog or a compatibility path. Legacy MCP cards earn no points; the scan never connects to the server.",
      },
      {
        id: "a2a",
        title: "A2A agent card",
        points: 8,
        target:
          "Publish a real A2A 1.0 card with name, description, version, a capabilities object, nonempty default input/output mode lists and skills with IDs, names, descriptions and tags arrays. At least one supported interface must declare protocolVersion 1.0 and JSONRPC or HTTP+JSON over HTTPS, or GRPC with host:port. A card with name, description, a skills array and a nonempty URL or supportedInterfaces list can earn 4 points. The scan does not contact the agent.",
      },
      {
        id: "api",
        title: "API catalog / OpenAPI",
        points: 4,
        target:
          "Publish JSON with a nonempty linkset at /.well-known/api-catalog, or advertise same-host HTTPS JSON describing an API with a homepage rel=service-desc link. The description needs openapi (a string) or swagger (2.0) and a paths value. YAML alone is not parsed.",
      },
      {
        id: "webmcp",
        title: "WebMCP",
        points: 3,
        target:
          "For a real browser tool, put a form with nonempty toolname and tooldescription attributes in the initial homepage, or register through document.modelContext or navigator.modelContext in an inline homepage script. This draft check only sees markup or script references, not external bundles, live registration or tool behavior.",
      },
    ],
  },
  {
    name: "Trust",
    checks: [
      {
        id: "https",
        title: "HTTPS & HSTS",
        points: 7,
        target:
          "Serve the homepage with a valid TLS certificate for 3 points and return Strict-Transport-Security with positive max-age for another 4. The scanner only visits HTTPS and does not test HTTP redirects.",
      },
      {
        id: "oauth",
        title: "OAuth discovery",
        points: 7,
        target:
          "If you operate an OAuth service here, serve JSON at /.well-known/oauth-protected-resource or /.well-known/oauth-authorization-server with a resource or issuer starting with https://. The scanner checks neither the declared endpoints nor the OAuth flow.",
      },
      {
        id: "security",
        title: "Security contact",
        points: 5,
        target:
          "Serve /.well-known/security.txt as text with a real mailto: or HTTPS Contact and a future Expires timestamp. Schedule a reminder to refresh it; this is not full RFC 9116 validation.",
      },
      {
        id: "payments",
        title: "Agentic payments (optional)",
        points: 6,
        target:
          "Only if you offer x402, return HTTP 402 on a sampled request with a base64 JSON PAYMENT-REQUIRED response header. It must declare x402Version: 2, an HTTP(S) resource.url and a nonempty accepts list with scheme, asset, payTo, CAIP-2 network, digits-only string amount and positive safe integer maxTimeoutSeconds. JSON metadata alone never scores. The scan does not pay.",
      },
    ],
  },
] as const;

type CheckId = (typeof guideChecks)[number]["checks"][number]["id"];
type Doc = { title: string; url: string };
type Guide = {
  name: string;
  summary: string;
  intro: string;
  docs: Record<string, Doc>;
  steps: Record<CheckId, { text: string; docs: string[] }>;
  snippet: { title: string; context: string; code: string };
};

export const platformGuides = {
  nextjs: {
    name: "Next.js",
    summary: "Publish root files, metadata and headers with the App Router.",
    intro:
      "Start with App Router metadata files and public assets. Use a Route Handler only where you need to control the response or serve a dynamic endpoint. Examples assume the application serves the root of the public domain.",
    docs: {
      files: {
        title: "Next.js public folder",
        url: `${nextDocs}/api-reference/file-conventions/public-folder`,
      },
      robots: {
        title: "robots.txt convention",
        url: `${nextDocs}/api-reference/file-conventions/metadata/robots`,
      },
      sitemap: {
        title: "Sitemap convention",
        url: `${nextDocs}/api-reference/file-conventions/metadata/sitemap`,
      },
      routes: { title: "Route Handlers", url: `${nextDocs}/api-reference/file-conventions/route` },
      headers: {
        title: "next.config headers",
        url: `${nextDocs}/api-reference/config/next-config-js/headers`,
      },
      components: {
        title: "Server and Client Components",
        url: `${nextDocs}/getting-started/server-and-client-components`,
      },
      schema: { title: "Next.js JSON-LD guide", url: `${nextDocs}/guides/json-ld` },
    },
    steps: {
      robots: {
        text: "Use app/robots.txt with a literal Content-Signal line, or generate it with app/robots.ts. If your Next.js version supports rules.other, put Content-Signal there in the relevant user-agent group. Use one robots route, not both, and inspect the rendered file.",
        docs: ["robots"],
      },
      sitemap: {
        text: "Create app/sitemap.ts to generate entries from your content, or check in app/sitemap.xml. Verify /sitemap.xml on the deployed host.",
        docs: ["sitemap"],
      },
      llms: {
        text: "Put llms.txt in public/ and check that /llms.txt returns the file rather than your app’s fallback page.",
        docs: ["files"],
      },
      links: {
        text: "Add a homepage Link response header in next.config.ts, as shown below. Preserve other Link relations you already publish.",
        docs: ["headers"],
      },
      markdown: {
        text: "Put index.md in public/ and check its deployed Content-Type. If the host serves it as a download, set the Markdown Content-Type with a Route Handler at app/index.md/route.ts instead; do not use both at the same path.",
        docs: ["files", "routes"],
      },
      pricing: {
        text: "Start with public/pricing.md, sourced from the same pricing information as your page. If you generate it instead, return the text and Content-Type from app/pricing.md/route.ts.",
        docs: ["files", "routes"],
      },
      html: {
        text: "Render the homepage explanation and key links in app/page.tsx on the server. Keep browser-only widgets separate so the public text does not depend on a client effect.",
        docs: ["components"],
      },
      schema: {
        text: "Render the JSON-LD script in the homepage or its layout. Follow the Next.js guidance for safely serializing values, including escaping <.",
        docs: ["schema"],
      },
      mcp: {
        text: "Serve /.well-known/ai-catalog.json from public/.well-known/ with an MCP entry for your real card. Alternatively, /.well-known/mcp/server-card.json is a scanner compatibility path, not a protocol requirement.",
        docs: ["files"],
      },
      a2a: {
        text: "Place your card at public/.well-known/agent-card.json or serve it from app/.well-known/agent-card.json/route.ts if it is generated.",
        docs: ["files", "routes"],
      },
      api: {
        text: "Serve the catalog at the well-known path with a Route Handler, or publish your OpenAPI JSON in public/ and add its service-desc relation to the homepage Link header.",
        docs: ["files", "routes", "headers"],
      },
      webmcp: {
        text: "Render a working declarative form in the server output of app/page.tsx. A registration placed only in an external client bundle does not count for this check.",
        docs: ["components"],
      },
      https: {
        text: "Configure HTTPS at deployment. Once the public hostname is HTTPS-only, set HSTS at the TLS terminator or with next.config headers if Next.js owns the response; confirm the header at the public hostname.",
        docs: ["headers"],
      },
      oauth: {
        text: "Expose the metadata from the component that runs OAuth. If Next.js owns the public path, serve that metadata with a Route Handler or a file in public/.well-known/.",
        docs: ["routes", "files"],
      },
      security: {
        text: "Add public/.well-known/security.txt, then check that your host deploys the dot-directory and serves it as plain text.",
        docs: ["files"],
      },
      payments: {
        text: "For an existing x402 integration, let its payment middleware or Route Handler issue the real 402 with its header. The scan tests a bounded set of paths, including /.well-known/x402, not arbitrary paid endpoints.",
        docs: ["routes"],
      },
    },
    snippet: {
      title: "Advertise /llms.txt with a homepage header",
      context:
        "After publishing public/llms.txt, merge this headers entry into next.config.ts. If you already set Link at /, combine the relations in that value.",
      code: `import type { NextConfig } from "next";

const config: NextConfig = {
  async headers() {
    return [
      {
        source: "/",
        headers: [{ key: "Link", value: '</llms.txt>; rel="describedby"' }],
      },
    ];
  },
};

export default config;`,
    },
  },
  shopify: {
    name: "Shopify",
    summary:
      "Use Liquid and app proxies, and see which root paths need a different storefront setup.",
    intro:
      "These steps apply to Shopify-hosted Online Store themes. App proxies publish under a configured prefix and subpath, not at arbitrary root or well-known URLs. If you need those paths, use a storefront whose public routing you control, such as a separately hosted headless storefront. Shopify does not support enabling the Cloudflare proxy on DNS records that point to Shopify.",
    docs: {
      robots: {
        title: "Customize robots.txt.liquid",
        url: `${shopifyDev}/storefronts/themes/seo/robots-txt`,
      },
      sitemap: {
        title: "Shopify sitemap",
        url: `${shopifyHelp}/promoting-marketing/seo/find-site-map`,
      },
      proxy: {
        title: "Shopify app proxies",
        url: `${shopifyDev}/apps/build/online-store/app-proxies`,
      },
      theme: {
        title: "Liquid theme layouts",
        url: `${shopifyDev}/storefronts/themes/architecture/layouts`,
      },
      sections: {
        title: "Liquid sections",
        url: `${shopifyDev}/storefronts/themes/architecture/sections`,
      },
      schema: {
        title: "Liquid structured_data filter",
        url: `${shopifyDev}/api/liquid/filters/structured_data`,
      },
      tls: {
        title: "Shopify secure connections",
        url: `${shopifyHelp}/domains/managing-domains/secure-connections`,
      },
      dns: {
        title: "Shopify’s Cloudflare DNS guidance",
        url: `${shopifyHelp}/domains/add-a-domain/connecting-domains/connecting-to-cloudflare`,
      },
      headless: {
        title: "Shopify headless storefronts",
        url: `${shopifyDev}/storefronts/headless/overview`,
      },
    },
    steps: {
      robots: {
        text: "Edit templates/robots.txt.liquid in the published theme. Preserve Shopify’s default groups and sitemap unless you intend to change them; add your Content-Signal preference and check the rendered response.",
        docs: ["robots"],
      },
      sitemap: {
        text: "Use Shopify’s automatically generated /sitemap.xml on the public store domain. Verify that the store is open to the public and the response is XML, not a password page.",
        docs: ["sitemap"],
      },
      llms: {
        text: "Serve a child route such as /apps/agent-docs/llms.txt from your app proxy with text/plain or text/markdown (not application/liquid). Advertise the actual installed path as describedby in the theme head. The scanner can discover this scoped file without a root route.",
        docs: ["proxy", "theme"],
      },
      links: {
        text: "In the <head> of layout/theme.liquid, add a describedby link to the scoped llms.txt, as shown below.",
        docs: ["theme", "proxy"],
      },
      markdown: {
        text: "A Markdown file at an app-proxy URL is not a substitute for this probe. Serve /index.md, /llms-full.txt or a negotiated homepage from a public storefront whose routing you control; Liquid does not configure those responses.",
        docs: ["theme", "proxy", "headless"],
      },
      pricing: {
        text: "For the native storefront, link from the homepage to a real pricing page ending in /pricing, for example /pages/pricing, with visible prices in its HTML. Full points require serving /pricing.md from routing you control; the app-proxy prefix does not count.",
        docs: ["theme", "sections", "proxy", "headless"],
      },
      html: {
        text: "Put store and product explanations in Liquid homepage sections, not only in widgets injected by scripts. Verify the public homepage returns content without a storefront password prompt.",
        docs: ["sections", "theme"],
      },
      schema: {
        text: "Keep the theme’s accurate JSON-LD, or add a typed store description to the homepage layout. Shopify’s structured_data filter is for product and article objects; it is not a store-wide schema generator.",
        docs: ["schema", "theme"],
      },
      mcp: {
        text: "If you operate a remote MCP server, serve the draft AI Catalog from an app-proxy child route and advertise it with rel=ai-catalog in the theme head. Include the actual remote server’s v1 card or an entry linking to it.",
        docs: ["proxy", "theme"],
      },
      a2a: {
        text: "Include the real agent’s A2A card in the same advertised draft AI Catalog or link to it from an entry there. An unadvertised app-proxy card is not the probed well-known path.",
        docs: ["proxy", "theme"],
      },
      api: {
        text: "Serve your API’s OpenAPI JSON through a child route of the app proxy and put a service-desc link to that same-host URL in the theme head. No custom well-known path is needed for this fallback.",
        docs: ["proxy", "theme"],
      },
      webmcp: {
        text: "Add a working form to a Liquid homepage section and render the two attributes in the initial HTML. Do not mark a checkout or account action as a browser tool just to earn points.",
        docs: ["sections", "theme"],
      },
      https: {
        text: "Wait for Shopify to provision TLS on the connected store domain and verify the live HSTS header. HSTS is a response setting, not a Liquid tag. Do not proxy Shopify records merely to add that header.",
        docs: ["tls", "dns"],
      },
      oauth: {
        text: "A Shopify app’s own OAuth endpoints do not advertise OAuth at the scanned storefront host. If you run OAuth there, use a storefront whose routing you control for the exact discovery path; a prefixed app proxy does not replace it.",
        docs: ["proxy", "headless"],
      },
      security: {
        text: "Publish a real security contact on the store for visitors even if you cannot serve the required path. The check needs /.well-known/security.txt on the scanned host; a Shopify page or app-proxy file elsewhere is not a substitute.",
        docs: ["proxy", "headless"],
      },
      payments: {
        text: "Shopify checkout is not x402. If you run a real x402 service on a storefront you control, expose its 402 response on a sampled path such as /.well-known/x402. A 402 only on an otherwise unprobed app-proxy endpoint will not be seen.",
        docs: ["proxy", "headless"],
      },
    },
    snippet: {
      title: "Link to your app proxy’s llms.txt",
      context:
        "Add this inside the head of layout/theme.liquid. Replace the example href with your store’s installed app-proxy path and confirm that its llms.txt returns raw text.",
      code: `<link rel="describedby" href="/apps/agent-docs/llms.txt">`,
    },
  },
  wordpress: {
    name: "WordPress",
    summary:
      "Use your theme, core sitemap and hosting document root without fighting permalink rewrites.",
    intro:
      "These steps are for self-hosted WordPress. Paths are relative to the public web document root, which may not be the WordPress installation directory. If your managed host does not allow root files, plugins or server rules, ask the host which paths and headers it can serve before changing WordPress.",
    docs: {
      robots: {
        title: "WordPress robots_txt filter",
        url: `${wordpressDocs}/reference/hooks/robots_txt/`,
      },
      sitemap: {
        title: "WordPress core sitemaps",
        url: `${wordpressDocs}/reference/classes/wp_sitemaps/`,
      },
      head: { title: "WordPress wp_head hook", url: `${wordpressDocs}/reference/hooks/wp_head/` },
      files: {
        title: "WordPress Apache and .htaccess handbook",
        url: `${wordpressDocs}/advanced-administration/server/web-server/httpd/`,
      },
      templates: {
        title: "WordPress theme template hierarchy",
        url: `${wordpressDocs}/themes/templates/template-hierarchy/`,
      },
      rewrite: {
        title: "WordPress rewrite rules",
        url: `${wordpressDocs}/reference/functions/add_rewrite_rule/`,
      },
      redirect: {
        title: "WordPress template_redirect hook",
        url: `${wordpressDocs}/reference/hooks/template_redirect/`,
      },
      json: {
        title: "WordPress wp_json_encode function",
        url: `${wordpressDocs}/reference/functions/wp_json_encode/`,
      },
      tls: {
        title: "WordPress HTTPS handbook",
        url: `${wordpressDocs}/advanced-administration/security/https/`,
      },
      headers: {
        title: "Apache response headers",
        url: "https://httpd.apache.org/docs/2.4/mod/mod_headers.html",
      },
    },
    steps: {
      robots: {
        text: "Edit the physical robots.txt if your host serves one. Otherwise use the robots_txt filter in a site plugin, preserving the core or SEO plugin’s sitemap and exclusions. Check the final text rather than assuming which source served it.",
        docs: ["robots", "files"],
      },
      sitemap: {
        text: "Use core’s /wp-sitemap.xml when enabled, or your SEO plugin’s working XML index. Ensure the first Sitemap line in robots.txt names that public same-host HTTPS URL.",
        docs: ["sitemap", "robots"],
      },
      llms: {
        text: "Put llms.txt in the document root, not in the Media Library. If your host does not serve it directly, route it explicitly and return plain text before theme rendering.",
        docs: ["files", "rewrite"],
      },
      links: {
        text: "Use the wp_head action on the front page to print a describedby link to your public file. See the example below.",
        docs: ["head"],
      },
      markdown: {
        text: "Serve a physical /index.md with text/markdown or text/plain. If the host rewrites it to a WordPress page, reserve the path at the web server or register an exact rewrite with a raw response; a theme-rendered page does not qualify.",
        docs: ["files", "rewrite", "redirect"],
      },
      pricing: {
        text: "Place pricing.md alongside your root Markdown file. If you cannot publish it, make a public /pricing page with prices in the page content and link it from the homepage.",
        docs: ["files", "templates"],
      },
      html: {
        text: "Use a front-page block or theme template to render the actual site description in the initial body. Check the generated HTML instead of relying on a script-driven widget.",
        docs: ["templates"],
      },
      schema: {
        text: "Keep an accurate SEO plugin’s JSON-LD or emit a typed script using wp_head and wp_json_encode with HTML-safe flags. Check the homepage output before adding a duplicate entity.",
        docs: ["head", "json"],
      },
      mcp: {
        text: "Host the draft AI Catalog in the document root’s .well-known directory or advertise it with rel=ai-catalog via wp_head. Point it to your real remote Server Card or include the card inline.",
        docs: ["files", "head"],
      },
      a2a: {
        text: "Put agent-card.json in the public .well-known directory or include your real A2A card in the advertised catalog. Check that a host rule does not block access to .well-known.",
        docs: ["files", "head"],
      },
      api: {
        text: "Serve the exact /.well-known/api-catalog path via the server or register an explicit rewrite. Alternatively, output a service-desc link via wp_head to same-host OpenAPI JSON; an ordinary WordPress REST index is not an OpenAPI description.",
        docs: ["rewrite", "head", "files"],
      },
      webmcp: {
        text: "Render the declarative attributes on a working form in the front-page template. Check the actual HTML if a block or plugin sanitizes custom attributes.",
        docs: ["templates"],
      },
      https: {
        text: "Install or enable a public certificate through your host. Once the site works over HTTPS, enable HSTS at the host or proxy; on Apache you can use mod_headers on the HTTPS virtual host.",
        docs: ["tls", "headers"],
      },
      oauth: {
        text: "Use your OAuth provider’s actual discovery JSON. If the service runs on this host, map its metadata to the exact well-known URL with the host or an explicit WordPress rewrite, not a theme template.",
        docs: ["files", "rewrite"],
      },
      security: {
        text: "Put security.txt under the public .well-known directory. Check for a dot-directory restriction or rewrite and confirm you receive the raw text rather than a theme page.",
        docs: ["files"],
      },
      payments: {
        text: "If a service on this host uses x402, route a sampled path to that service and preserve the origin’s 402 status and PAYMENT-REQUIRED header through the proxy or host. A WordPress checkout plugin alone is not this signal.",
        docs: ["files", "headers"],
      },
    },
    snippet: {
      title: "Advertise a root llms.txt from the front page",
      context:
        "Put this in a site plugin’s PHP code after publishing /llms.txt. Keep the file at the root of the public domain, even if WordPress is installed in a subdirectory.",
      code: `add_action( 'wp_head', function () {
    if ( is_front_page() ) {
        echo '<link rel="describedby" href="/llms.txt">' . "\\n";
    }
} );`,
    },
  },
  cloudflare: {
    name: "Cloudflare",
    summary: "Serve exact paths with Workers or your origin, and verify the response at the edge.",
    intro:
      "Keep existing application content at the origin where possible. Use Workers static assets for a Worker-hosted site, or a Worker route on an existing proxied hostname for a path the origin cannot serve. Inspect the final public response; asset routing, bot policies and edge headers can change what the scanner receives.",
    docs: {
      assets: { title: "Workers static assets", url: `${cloudflareDocs}/workers/static-assets/` },
      routing: {
        title: "Worker routes",
        url: `${cloudflareDocs}/workers/configuration/routing/routes/`,
      },
      order: {
        title: "Worker and asset routing order",
        url: `${cloudflareDocs}/workers/static-assets/routing/worker-script/`,
      },
      response: {
        title: "Workers Response API",
        url: `${cloudflareDocs}/workers/runtime-apis/response/`,
      },
      rewriter: {
        title: "Workers HTMLRewriter",
        url: `${cloudflareDocs}/workers/runtime-apis/html-rewriter/`,
      },
      headers: {
        title: "Modify response header rules",
        url: `${cloudflareDocs}/rules/transform/response-header-modification/`,
      },
      robots: {
        title: "Cloudflare managed robots.txt",
        url: `${cloudflareDocs}/bots/additional-configurations/managed-robots-txt/`,
      },
      crawl: {
        title: "AI Crawl Control crawler actions",
        url: `${cloudflareDocs}/ai-crawl-control/features/manage-ai-crawlers/`,
      },
      bots: {
        title: "Cloudflare Bot Fight Mode",
        url: `${cloudflareDocs}/bots/get-started/bot-fight-mode/`,
      },
      edge: {
        title: "Cloudflare edge certificates",
        url: `${cloudflareDocs}/ssl/edge-certificates/`,
      },
      hsts: {
        title: "Cloudflare HSTS settings",
        url: `${cloudflareDocs}/ssl/edge-certificates/additional-options/http-strict-transport-security/`,
      },
    },
    steps: {
      robots: {
        text: "Publish robots.txt at your origin or as a Worker asset. If Bot Preference Sync is active, Cloudflare may prepend managed directives and Content Signals based on your policy; inspect the merged file. AI Crawl Control’s allow/block enforcement is separate from this text score.",
        docs: ["assets", "robots", "crawl"],
      },
      sitemap: {
        text: "Pass through your origin sitemap or deploy sitemap.xml as an asset. Check that the requested path returns XML rather than an SPA fallback.",
        docs: ["assets", "order"],
      },
      llms: {
        text: "Deploy llms.txt as a static asset or return it from a Worker with a plain-text Content-Type. Test the public URL to make sure a fallback is not serving HTML.",
        docs: ["assets", "response"],
      },
      links: {
        text: "Add a Link header to the homepage with a Modify Response Header rule using Add static, which keeps existing Link values. Alternatively, use HTMLRewriter to append a link in the head.",
        docs: ["headers", "rewriter"],
      },
      markdown: {
        text: "Serve a public /index.md from your origin or a Worker that returns the correct content type, as shown below. If you rely on a Worker to override a matching static asset, configure the Worker to run first for that path.",
        docs: ["routing", "order", "response"],
      },
      pricing: {
        text: "Serve /pricing.md as an asset or an exact Worker response with an explicit Markdown MIME type. Keep the text in sync with real pricing rather than deriving it from a browser-only widget.",
        docs: ["assets", "response"],
      },
      html: {
        text: "Serve meaningful HTML from your origin or Worker assets. If the scanner reports a challenge, review security events and verify the policy for your public pages. Basic Bot Fight Mode is not skippable with WAF custom rules; do not weaken private or protected routes for a score.",
        docs: ["assets", "bots"],
      },
      schema: {
        text: "Put JSON-LD into your origin HTML or static homepage. If the Worker owns the transform, insert safely serialized JSON-LD in the head with HTMLRewriter and avoid duplicating existing markup.",
        docs: ["assets", "rewriter"],
      },
      mcp: {
        text: "Serve the real v1 Server Card through /.well-known/ai-catalog.json or advertise that draft catalog with a homepage Link header. A Worker can publish the JSON without being the MCP backend.",
        docs: ["response", "headers"],
      },
      a2a: {
        text: "Serve the valid card at /.well-known/agent-card.json from the origin or return it directly on that Worker path. Verify the response is JSON, not an asset fallback.",
        docs: ["response", "order"],
      },
      api: {
        text: "Return the catalog JSON from /.well-known/api-catalog, or advertise same-host OpenAPI JSON in the homepage Link header using rel=service-desc.",
        docs: ["response", "headers"],
      },
      webmcp: {
        text: "Render your real form and tool attributes in the origin or static asset homepage HTML. If you transform markup at the edge, ensure the actual form and its behavior still work in supported browsers.",
        docs: ["assets", "rewriter"],
      },
      https: {
        text: "Confirm the edge certificate is active, then enable HSTS under SSL/TLS → Edge Certificates when you can keep the host on HTTPS. A positive max age is enough for the check; preload and includeSubDomains are not required.",
        docs: ["edge", "hsts"],
      },
      oauth: {
        text: "Pass through the real service metadata from your origin or serve it from exact Worker paths. Do not invent an issuer just because the Worker can return JSON.",
        docs: ["routing", "response"],
      },
      security: {
        text: "Publish the text file at your origin or return it from a Worker at /.well-known/security.txt with text/plain and no application shell.",
        docs: ["routing", "response"],
      },
      payments: {
        text: "For a real x402 service, keep its 402 status and PAYMENT-REQUIRED header intact when proxying an observed request. Do not replace it with a JSON-only discovery file or count AI crawler charging as a successful x402 probe without inspecting the response.",
        docs: ["routing", "response", "crawl"],
      },
    },
    snippet: {
      title: "Serve a clean Markdown twin from a Worker",
      context:
        "For an existing proxied origin, configure a Worker route for /index.md on your hostname. Replace the example copy with your homepage summary. The Worker forwards other requests if it is attached to a wider origin route.",
      code: `export default {
  fetch(request) {
    if (request.method === "GET" && new URL(request.url).pathname === "/index.md") {
      return new Response(
        "# Example product\\n\\nA short, accurate summary of what this site provides.\\n",
        { headers: { "Content-Type": "text/markdown; charset=utf-8" } },
      );
    }
    return fetch(request);
  },
};`,
    },
  },
} satisfies Record<string, Guide>;

export type PlatformSlug = keyof typeof platformGuides;

export function isPlatformSlug(value: string): value is PlatformSlug {
  return Object.hasOwn(platformGuides, value);
}
