import { StandardLanding, standardMetadata } from "@/components/standard-landing";

const standard = {
  path: "/agent-card",
  title: "A2A agent card validator and generator",
  description:
    "Check the structure of your public agent-card.json and draft a card for an Agent2Agent (A2A) server you already operate.",
} as const;

export const metadata = standardMetadata(standard);

export default function AgentCardPage() {
  return (
    <StandardLanding standard={standard}>
      <h2>What the validator checks</h2>
      <p>
        An agent card tells A2A clients what an agent does and how to reach it. The scanner looks
        for inline or linked cards in an AI Catalog and also tries{" "}
        <code>/.well-known/agent-card.json</code>. It checks for an A2A 1.0 card shape: identity,
        capabilities, input and output modes, skills and a recognized interface (JSONRPC, HTTP+JSON
        or GRPC). This is a structural check, not full conformance testing. It does not connect to
        declared endpoints or test that skills work.
      </p>
      <h2>See an example in the specification</h2>
      <p>
        The{" "}
        <a href="https://a2a-protocol.org/v1.0.0/specification/#85-sample-agent-card">
          A2A 1.0 sample agent card
        </a>{" "}
        lists a route-planning skill separately from the bindings and URLs in{" "}
        <code>supportedInterfaces</code>. It is a reference example, not a live agent to test.
      </p>
      <h2>Generate a draft for your agent</h2>
      <p>
        Open the file drafts in your report and select <code>agent-card.json</code>. Replace the
        endpoint, skill and release placeholders. Confirm the binding, protocol version,
        capabilities and modes against your running agent before publishing the JSON at{" "}
        <code>/.well-known/agent-card.json</code>. A card does not create an A2A server.
      </p>
    </StandardLanding>
  );
}
