export const challengePage =
  "<!doctype html><html><head><title>Just a moment...</title></head><body><h1>Checking your browser</h1><p>Enable JavaScript and cookies to continue.</p></body></html>";

export const brandedChallengePage =
  "<!doctype html><html><head><title>Example Security</title></head><body><header>Example Brand</header><main><h1>Verify you are human</h1><p>Complete the verification to continue.</p></main></body></html>";

export const remoteCard = {
  $schema: "https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json",
  name: "com.example/fixture",
  description: "Synthetic discovery fixture. No server is started or contacted.",
  version: "1.0.0",
  remotes: [{ type: "streamable-http", url: "https://example.com/mcp" }],
};

export const paymentRequired = {
  x402Version: 2,
  resource: { url: "https://example.com/data" },
  accepts: [
    {
      scheme: "exact",
      network: "eip155:8453",
      amount: "1000",
      asset: "0x0000000000000000000000000000000000000000",
      payTo: "merchant",
      maxTimeoutSeconds: 60,
    },
  ],
};
