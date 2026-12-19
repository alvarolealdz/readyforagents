// Shared with the client. URL canonicalization is followed by DNS validation on the server.
export function normalizeDomain(input: string): string {
  if (typeof input !== "string" || input.length > 300 || !input.trim()) {
    throw new Error("Enter a public domain, for example example.com.");
  }
  let parsed: URL;
  try {
    parsed = new URL(input.includes("://") ? input.trim() : `https://${input.trim()}`);
  } catch {
    throw new Error("Enter a valid domain, for example example.com.");
  }
  if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.port) {
    throw new Error("Use a public HTTPS domain without credentials or a custom port.");
  }
  const host = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (
    host.length > 253 ||
    !host.includes(".") ||
    /^\d+(\.\d+)*$/.test(host) ||
    host.split(".").some((label) => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)) ||
    /\.(local|localhost|internal|test|invalid|example|onion)$/.test(host)
  ) {
    throw new Error("Use a public domain name, not an IP address or local hostname.");
  }
  return host;
}
