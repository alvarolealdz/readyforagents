// Shape recognizers only. No declared endpoint, package, agent or payment is invoked.
const object = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);
const text = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;
const strings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.length > 0 && value.every(text);

function httpUrl(value: unknown, httpsOnly = false): boolean {
  if (!text(value) || !/^https?:\/\//i.test(value) || /\s|[{}]/.test(value)) return false;
  try {
    const url = new URL(value);
    return (
      (httpsOnly ? url.protocol === "https:" : ["http:", "https:"].includes(url.protocol)) &&
      !!url.hostname &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

function agentInterface(value: unknown): boolean {
  if (!object(value) || value.protocolVersion !== "1.0") return false;
  if (
    typeof value.protocolBinding === "string" &&
    ["JSONRPC", "HTTP+JSON"].includes(value.protocolBinding)
  )
    return httpUrl(value.url, true);
  if (value.protocolBinding !== "GRPC" || !text(value.url)) return false;
  // A2A 1.0 gRPC addresses use hostname:port, not an HTTPS URL.
  if (!/^(?:[a-z0-9.-]+|\[[a-f0-9:]+\]):\d{1,5}$/i.test(value.url)) return false;
  try {
    const url = new URL(`https://${value.url}`);
    return !!url.hostname && Number(value.url.slice(value.url.lastIndexOf(":") + 1)) > 0;
  } catch {
    return false;
  }
}

export function validAgentCard(value: unknown): boolean {
  return (
    object(value) &&
    text(value.name) &&
    text(value.description) &&
    text(value.version) &&
    Array.isArray(value.supportedInterfaces) &&
    value.supportedInterfaces.some(agentInterface) &&
    object(value.capabilities) &&
    strings(value.defaultInputModes) &&
    strings(value.defaultOutputModes) &&
    Array.isArray(value.skills) &&
    value.skills.length > 0 &&
    value.skills.every(
      (skill: unknown) =>
        object(skill) &&
        ["id", "name", "description"].every((key) => text(skill[key])) &&
        Array.isArray(skill.tags) &&
        skill.tags.every(text),
    )
  );
}

export function validAgentSkills(value: unknown): boolean {
  return (
    object(value) &&
    Array.isArray(value.skills) &&
    value.skills.length > 0 &&
    value.skills.every(
      (skill: unknown) =>
        object(skill) && text(skill.name) && text(skill.description) && text(skill.url),
    )
  );
}

export function validServerCard(value: unknown): boolean {
  return (
    object(value) &&
    value.$schema === "https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json" &&
    text(value.name) &&
    /^[a-zA-Z0-9.-]+\/[a-zA-Z0-9._-]+$/.test(value.name) &&
    text(value.description) &&
    text(value.version) &&
    Array.isArray(value.remotes) &&
    value.remotes.some(
      (remote: unknown) =>
        object(remote) &&
        typeof remote.type === "string" &&
        ["sse", "streamable-http"].includes(remote.type) &&
        httpUrl(remote.url),
    )
  );
}

export const cardTypes = {
  mcp: "application/mcp-server-card+json",
  a2a: "application/a2a-agent-card+json",
} as const;
export const validCard = { mcp: validServerCard, a2a: validAgentCard };

export function legacyServerCard(value: unknown): boolean {
  return (
    object(value) &&
    value.kind === "product" &&
    text(value.name) &&
    text(value.description) &&
    text(value.version) &&
    value.transport === "streamable-http" &&
    httpUrl(value.url)
  );
}

export function catalogCardEntries(
  value: Record<string, unknown> | null,
  kind: keyof typeof cardTypes,
): Record<string, unknown>[] {
  if (!Array.isArray(value?.entries)) return [];
  return value.entries.filter(
    (entry: unknown): entry is Record<string, unknown> =>
      object(entry) &&
      text(entry.identifier) &&
      entry.type === cardTypes[kind] &&
      Object.hasOwn(entry, "url") !== Object.hasOwn(entry, "data") &&
      (text(entry.url) || object(entry.data)),
  );
}

export function validPaymentRequired(value: unknown): boolean {
  return (
    object(value) &&
    value.x402Version === 2 &&
    object(value.resource) &&
    httpUrl(value.resource.url) &&
    Array.isArray(value.accepts) &&
    value.accepts.length > 0 &&
    value.accepts.every(
      (entry: unknown) =>
        object(entry) &&
        ["scheme", "asset", "payTo"].every((key) => text(entry[key])) &&
        text(entry.network) &&
        /^[-a-z0-9]{3,8}:[-_a-zA-Z0-9]{1,32}$/.test(entry.network) &&
        text(entry.amount) &&
        /^\d+$/.test(entry.amount) &&
        typeof entry.maxTimeoutSeconds === "number" &&
        Number.isSafeInteger(entry.maxTimeoutSeconds) &&
        entry.maxTimeoutSeconds > 0,
    )
  );
}
