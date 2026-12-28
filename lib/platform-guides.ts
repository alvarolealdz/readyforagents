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
          "Serve nonempty plain text or Markdown. For 8 points, include an H1, a blockquote summary, an H2 and a Markdown list link resolving to an HTTP(S) URL. Otherwise a nonempty text file earns 4 points. If the root file does not earn full points, the scanner can try one same-host HTTPS path ending in /llms.txt advertised in the homepage Link header or HTML head with rel=describedby or rel=llms-txt. The llms.txt proposal itself requires only the H1.",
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
          "For 9 points, return HTTP 200 with clean Markdown, Content-Type: text/markdown and Accept listed in Vary when GET / sends Accept: text/markdown. Keep the HTML homepage for browsers. A clean HTTP 200 homepage response served as text/plain, or as text/markdown without Vary: Accept, earns 5 points. A clean HTTP 200 fallback at /index.md or /llms-full.txt served as text/markdown or text/plain also earns 5. Start a heading line with a hash sign (#), then a space and the title. Use at least 30 trimmed characters and omit any HTML document wrapper. The scanner does not detect Setext H1 headings (titles underlined with =). The scanner tries /llms-full.txt only if the homepage and /index.md do not qualify and the scan budget allows.",
      },
      {
        id: "pricing",
        title: "Pricing in Markdown",
        points: 8,
        target:
          "For 8 points, serve nonempty text/markdown or text/plain at /pricing.md, not an HTML page or a not-found message. For 4 points, link from the initial homepage HTML to your same-host HTTPS pricing page at a path ending in /pricing, with or without a trailing slash. The scanner follows the first matching link and looks for visible price text such as $15 or 15 USD in a paragraph, list item, level-two or level-three heading, or table cell.",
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
          "Include a parseable application/ld+json script in the initial homepage HTML with an object containing an @type property, either at the top level or inside an array or @graph. Describe the entity actually on the page.",
      },
    ],
  },
  {
    name: "Protocols",
    checks: [
      {
        id: "mcp",
        title: "MCP discovery",
        points: 8,
        target:
          "If you run a remote MCP server, publish a card using the experimental MCP Server Card v1 format. Set $schema to https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json and include a namespaced name, description, version and an SSE or Streamable HTTP remote with a concrete HTTP(S) URL. In the draft AI Catalog, give the entry an identifier and type application/mcp-server-card+json, with either data containing the full card or url pointing to it. Serve the catalog at /.well-known/ai-catalog.json or advertise it on the homepage with rel=ai-catalog. The scanner also tries compatibility paths such as /.well-known/mcp/server-card.json. Legacy card formats earn no points, and the scanner never connects to the server.",
      },
      {
        id: "a2a",
        title: "A2A agent card",
        points: 7,
        target:
          'Publish a real A2A 1.0 card at /.well-known/agent-card.json or advertise it in the draft AI Catalog with an identifier, type application/a2a-agent-card+json and inline data or a url pointing to the card. A2A 1.0 requires an absolute HTTPS URL for each production interface, including gRPC. For 7 points, the scanner looks for a nonempty name, description and version, a capabilities object, nonempty default input and output mode lists, and at least one skill. Every skill must have a nonempty ID, name and description and a tags array. The scanner also needs at least one interface with protocolVersion: "1.0"; it recognizes JSONRPC and HTTP+JSON with an HTTPS URL, but its current GRPC recognizer only accepts bare host:port. Keep the spec-compliant HTTPS URL: a gRPC-only card with that URL can receive 4 points. Partial credit requires a name, description, skills array and either a nonempty URL or a nonempty supported interfaces list. The scanner does not contact the agent.',
      },
      {
        id: "agentSkills",
        title: "Agent Skills Discovery",
        points: 3,
        target:
          "If you publish Agent Skills, return HTTP 200 with a JSON object at /.well-known/agent-skills/index.json. For 3 points, include a nonempty skills array and nonempty name, description and url strings in every entry. Follow the discovery draft for the full format, including the top-level $schema and each entry’s type and digest. The scanner checks only the index shape; it does not validate the full draft schema, follow skill URLs, download artifacts or run instructions.",
      },
      {
        id: "api",
        title: "API catalog / OpenAPI",
        points: 4,
        target:
          "Publish JSON with a nonempty linkset array at /.well-known/api-catalog, or link to same-host HTTPS API description JSON on the homepage with rel=service-desc. The scanner uses the first matching HTTP Link header declaration, or the first matching HTML link if there is no header match. The JSON must include an openapi string or the swagger string 2.0, and a truthy paths value. The scanner does not parse YAML or validate the full API description.",
      },
      {
        id: "webmcp",
        title: "WebMCP",
        points: 3,
        target:
          "The scanner awards 3 points for an initial homepage form with nonempty toolname and tooldescription attributes. It also counts an inline homepage script referencing document.modelContext or the legacy navigator.modelContext. Chrome removed navigator.modelContext in version 152. An inline script can also qualify if it references window.toolManager (or self.toolManager or globalThis.toolManager) and names registerTool in the same script. window.toolManager is in the December 24, 2026 Community Group draft; check which API your target browser exposes. The scanner does not run scripts, load bundles or verify that a tool works.",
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
const aiCatalogDoc = { title: "AI Catalog draft", url: "https://ai-catalog.io/spec/" };

export const guideCheckSources: Partial<Record<CheckId, readonly Doc[]>> = {
  llms: [{ title: "llms.txt proposal", url: "https://llmstxt.org/" }],
  markdown: [
    {
      title: "RFC 9110 §12: Content Negotiation",
      url: "https://www.rfc-editor.org/rfc/rfc9110.html#section-12",
    },
    {
      title: "RFC 9110 §8.3: Content-Type",
      url: "https://www.rfc-editor.org/rfc/rfc9110.html#section-8.3",
    },
    {
      title: "CommonMark §4.2: ATX headings",
      url: "https://spec.commonmark.org/0.31.2/#atx-headings",
    },
    {
      title: "CommonMark §4.3: Setext headings",
      url: "https://spec.commonmark.org/0.31.2/#setext-headings",
    },
  ],
  pricing: [{ title: "Published pricing.md example", url: "https://resend.com/pricing.md" }],
  schema: [
    {
      title: "JSON-LD 1.1: specifying the type",
      url: "https://www.w3.org/TR/json-ld11/#specifying-the-type",
    },
  ],
  mcp: [
    {
      title: "MCP Server Card discovery draft",
      url: "https://github.com/modelcontextprotocol/ext-server-card/blob/main/docs/discovery.md",
    },
    {
      title: "MCP Server Card v1 field reference",
      url: "https://github.com/modelcontextprotocol/ext-server-card/blob/main/schema.ts",
    },
    {
      title: "MCP Server Card schema source",
      url: "https://github.com/modelcontextprotocol/ext-server-card/blob/main/schema.json",
    },
    aiCatalogDoc,
  ],
  a2a: [
    {
      title: "A2A 1.0 §4.4.6: AgentInterface",
      url: "https://a2a-protocol.org/v1.0.0/specification/#446-agentinterface",
    },
    {
      title: "A2A 1.0 §4.4.5: AgentSkill",
      url: "https://a2a-protocol.org/v1.0.0/specification/#445-agentskill",
    },
    aiCatalogDoc,
  ],
  agentSkills: [
    {
      title: "Agent Skills Discovery draft: index format",
      url: "https://github.com/cloudflare/agent-skills-discovery-rfc#discovery-index",
    },
    { title: "Agent Skills specification", url: "https://agentskills.io/specification" },
  ],
  api: [
    { title: "RFC 9727 §4", url: "https://www.rfc-editor.org/rfc/rfc9727.html#section-4" },
    { title: "OpenAPI specification", url: "https://spec.openapis.org/oas/latest.html" },
  ],
  webmcp: [
    {
      title: "WebMCP Community Group draft: ToolManager (December 24, 2026)",
      url: "https://webmachinelearning.github.io/webmcp/#tool-manager-interface",
    },
    {
      title: "Chrome WebMCP API updates: document.modelContext (December 14, 2026)",
      url: "https://developer.chrome.com/docs/ai/webmcp/updates",
    },
    {
      title: "WebMCP declarative attributes",
      url: "https://github.com/webmachinelearning/webmcp/blob/main/declarative-api-explainer.md",
    },
  ],
  payments: [
    {
      title: "x402 v2",
      url: "https://github.com/x402-foundation/x402/blob/main/specs/x402-specification-v2.md",
    },
  ],
};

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
      robotsVersion: {
        title: "Next.js robots.txt version history",
        url: `${nextDocs}/api-reference/file-conventions/metadata/robots#version-history`,
      },
      signals: { title: "Content Signals", url: "https://contentsignals.org/" },
      sitemap: {
        title: "Sitemap convention",
        url: `${nextDocs}/api-reference/file-conventions/metadata/sitemap`,
      },
      routes: { title: "Route Handlers", url: `${nextDocs}/api-reference/file-conventions/route` },
      headers: {
        title: "next.config headers",
        url: `${nextDocs}/api-reference/config/next-config-js/headers`,
      },
      rewrites: {
        title: "Next.js rewrites: header matching",
        url: `${nextDocs}/api-reference/config/next-config-js/rewrites#header-cookie-and-query-matching`,
      },
      components: {
        title: "Server and Client Components",
        url: `${nextDocs}/getting-started/server-and-client-components`,
      },
      schema: { title: "Next.js JSON-LD guide", url: `${nextDocs}/guides/json-ld` },
    },
    steps: {
      robots: {
        text: "Use app/robots.txt with a literal Content-Signal line, or generate it with app/robots.ts. In Next.js 16.3 or later, put Content-Signal in the other field of the relevant user-agent rule. Use one robots route, not both, and inspect the rendered file.",
        docs: ["robots", "robotsVersion", "signals"],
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
        text: "Use a header-matched beforeFiles rewrite in next.config.ts from / to a Markdown Route Handler for requests that accept text/markdown. Return text/markdown from the handler and include Accept in Vary for both homepage variants. Keep app/page.tsx for ordinary browser requests. For the static fallback, use public/index.md if it has the right Content-Type, or use app/index.md/route.ts instead, not both.",
        docs: ["rewrites", "routes", "headers", "files"],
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
      agentSkills: {
        text: "Put the index at public/.well-known/agent-skills/index.json, or use app/.well-known/agent-skills/index.json/route.ts to generate it with Response.json(). Use one route, not both. Check the deployed response in case your host blocks dot directories.",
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
      hsts: {
        title: "Shopify HSTS",
        url: `${shopifyHelp}/domains/managing-domain-ownership/transferring-shopify-domains#http-strict-transport-security-hsts`,
      },
      pages: { title: "Shopify pages", url: `${shopifyHelp}/online-store/add-edit-pages` },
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
        text: "Liquid cannot negotiate the homepage or publish the root Markdown files. On a storefront whose routing you control, negotiate the homepage for full credit or publish /index.md or /llms-full.txt for partial credit. A Markdown file at an app-proxy URL is not a substitute.",
        docs: ["theme", "proxy", "headless"],
      },
      pricing: {
        text: "For a native storefront, link from the homepage to a public page such as /pages/pricing and put real pricing in a paragraph or list item in the page content. This can earn 4 points. An app-proxy child path is not a substitute for the /pricing.md probe.",
        docs: ["pages", "theme", "sections", "proxy", "headless"],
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
        text: "If you operate a remote MCP server, serve the draft AI Catalog as JSON from an app-proxy child route and advertise it with rel=ai-catalog in the theme head. Give the real v1 Server Card its own MCP entry, inline or linked.",
        docs: ["proxy", "theme"],
      },
      a2a: {
        text: "Include the real agent’s A2A card in the same advertised draft AI Catalog or link to it from an entry there. An unadvertised app-proxy card is not the probed well-known path.",
        docs: ["proxy", "theme"],
      },
      agentSkills: {
        text: "A theme or prefixed app proxy cannot serve this exact well-known path on a Shopify-hosted storefront. If you use a headless storefront and control routing for its public domain, serve the index there at /.well-known/agent-skills/index.json. The scanner does not look for the index in an advertised catalog or at an app-proxy URL.",
        docs: ["proxy", "headless"],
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
        text: "Wait for Shopify to provision TLS on the connected store domain, then verify Strict-Transport-Security in the public response. Shopify enables HSTS on its storefronts; it is not a Liquid setting. Leave Cloudflare DNS records that point to Shopify set to DNS only.",
        docs: ["tls", "hsts", "dns"],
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
        title: "WordPress core sitemap URL",
        url: `${wordpressDocs}/reference/classes/wp_sitemaps_index/get_index_url/`,
      },
      sitemapRewrite: {
        title: "WordPress permalink rewrites",
        url: `${wordpressDocs}/reference/classes/wp_rewrite/rewrite_rules/`,
      },
      signals: { title: "Content Signals", url: "https://contentsignals.org/" },
      paragraph: {
        title: "WordPress Paragraph block",
        url: "https://wordpress.org/documentation/article/paragraph-block/",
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
        text: "If your host serves a physical /robots.txt, edit that file. If WordPress serves the public /robots.txt, use the robots_txt filter in a site plugin and preserve the sitemap and exclusions. If neither serves the root URL, configure it at the host. Add your Content-Signal preference to the response you actually serve.",
        docs: ["robots", "files", "signals"],
      },
      sitemap: {
        text: "Use the public URL for your core or SEO plugin sitemap index. WordPress core uses /wp-sitemap.xml with pretty permalinks and /?sitemap=index with plain permalinks, relative to the site's home URL. If /sitemap.xml does not serve the index, make the first Sitemap line in /robots.txt point to the working same-host HTTPS URL.",
        docs: ["sitemap", "sitemapRewrite", "robots"],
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
        text: "For full credit, have the web server return clean Markdown with Content-Type: text/markdown for homepage requests that accept Markdown, and include Accept in Vary for both variants. Otherwise serve a physical /index.md with Content-Type: text/markdown or text/plain for partial credit. If the host rewrites that path to WordPress, reserve it at the web server or add an exact rewrite with a raw response; a theme-rendered page does not qualify.",
        docs: ["files", "rewrite", "redirect"],
      },
      pricing: {
        text: "Publish pricing.md in the public document root. If your host cannot serve it there, link from the homepage to a public page at /pricing and put real prices in a Paragraph block or List block.",
        docs: ["files", "paragraph", "templates"],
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
        text: "Host the draft AI Catalog in the document root’s .well-known directory or advertise it with rel=ai-catalog via wp_head. Give your real v1 Server Card its own MCP entry, inline or linked.",
        docs: ["files", "head"],
      },
      a2a: {
        text: "Put agent-card.json in the public .well-known directory or include your real A2A card in the advertised catalog. Check that a host rule does not block access to .well-known.",
        docs: ["files", "head"],
      },
      agentSkills: {
        text: "Put the index in the public document root at .well-known/agent-skills/index.json. If your host blocks dot directories or sends the path to WordPress, ask it to serve the exact URL or use an exact rewrite that returns raw JSON without the theme.",
        docs: ["files", "rewrite", "redirect"],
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
      markdown: {
        title: "Cloudflare Markdown for Agents",
        url: `${cloudflareDocs}/fundamentals/reference/markdown-for-agents/`,
      },
      cacheControl: {
        title: "Cloudflare Cache-Control",
        url: `${cloudflareDocs}/cache/concepts/cache-control/`,
      },
      cacheRules: {
        title: "Cloudflare Cache Rules settings",
        url: `${cloudflareDocs}/cache/how-to/cache-rules/settings/`,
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
      payPerCrawl: {
        title: "Cloudflare Pay Per Crawl responses",
        url: `${cloudflareDocs}/ai-crawl-control/features/pay-per-crawl/use-pay-per-crawl-as-ai-owner/crawl-pages/`,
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
        text: "If Markdown for Agents is enabled, request / with Accept: text/markdown and check the body, Content-Type and Vary against the full-credit rules below. If it qualifies, no Worker is needed. For your own origin or Worker negotiation, return Vary: Accept on both variants. If / is cached by Cloudflare, configure a Cache Rule to honor Vary: Accept or bypass edge caching for /; the default cache does not vary on Accept. Test both request headers on the public hostname to verify they still return different representations with caching enabled. Alternatively, serve /index.md for partial credit. If a matching Worker static asset would take precedence, use assets.run_worker_first on the relevant path.",
        docs: ["markdown", "cacheControl", "cacheRules", "routing", "order", "response"],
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
        text: "Publish a draft AI Catalog with an MCP entry for your real v1 Server Card at /.well-known/ai-catalog.json, or advertise the catalog with a homepage Link header. A Worker can publish the JSON without being the MCP backend.",
        docs: ["response", "headers"],
      },
      a2a: {
        text: "Serve the valid card at /.well-known/agent-card.json from the origin or return it directly on that Worker path. Verify the response is JSON, not an asset fallback.",
        docs: ["response", "order"],
      },
      agentSkills: {
        text: "Serve /.well-known/agent-skills/index.json from your origin or Worker static assets, or return Response.json(index) on that exact Worker path. Set assets.run_worker_first for the path if a matching static asset would otherwise take precedence.",
        docs: ["assets", "response", "order"],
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
        text: "If you already offer x402, preserve the origin’s 402 status and PAYMENT-REQUIRED header on the requests the scanner samples. JSON discovery metadata alone does not score. Cloudflare Pay Per Crawl documents a separate 402 response with crawler-price; that response does not by itself satisfy x402.",
        docs: ["routing", "response", "payPerCrawl"],
      },
    },
    snippet: {
      title: "Serve a Markdown fallback from a Worker",
      context:
        "For an existing proxied origin, attach this Worker to your-hostname/index.md and replace the example text with your homepage summary. If you attach it to a wider origin route, fetch(request) passes other requests through to the origin. For a Worker-hosted static site, use your existing asset binding for other paths instead.",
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
