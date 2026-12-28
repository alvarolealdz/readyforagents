import { StandardLanding, standardMetadata } from "@/components/standard-landing";

const standard = {
  path: "/llms-txt",
  title: "llms.txt checker and generator",
  description:
    "Check whether your domain serves /llms.txt and create an editable draft with links to your documentation.",
} as const;

const questions = [
  {
    question: "Does llms.txt need a summary and links?",
    answer:
      "Only the H1 title is required by the llms.txt proposal. This checker gives full credit when a text response also has a blockquote summary, a section heading and a linked list item.",
  },
  {
    question: "Does the checker show whether AI services read my file?",
    answer:
      "No. It checks the published file. It does not follow its links or tell you whether any AI service reads it.",
  },
];

export const metadata = standardMetadata(standard);

export default function LlmsTxtPage() {
  return (
    <StandardLanding standard={standard} questions={questions}>
      <h2>What the checker looks for</h2>
      <p>
        The <a href="https://llmstxt.org/">llms.txt proposal</a> describes a Markdown index of a
        site’s useful resources. The scanner tries <code>/llms.txt</code> and can also follow a
        same-host <code>rel="describedby"</code> homepage link to a scoped index, such as{" "}
        <code>/docs/llms.txt</code>. It gives full credit for a text response with a title, a
        blockquote summary, a section heading and a linked list item. Links can be absolute or
        relative, with an optional <code>Base URL</code>. Only the title is required by the
        proposal. The scanner does not follow the links or tell you whether any AI service reads the
        file.
      </p>
      <h2>See a published file</h2>
      <p>
        The <a href="https://llmstxt.org/llms.txt">proposal site’s own llms.txt</a> puts its summary
        below the title and groups its Markdown links under a Docs heading. It links to the proposal
        and the Python library documentation rather than listing every page on the site.
      </p>
      <h2>Generate a draft and publish it</h2>
      <p>
        From your scan report, generate the <code>llms.txt</code> template in the file drafts
        section. It starts with your detected page title, description and same-site links when
        available. Keep only useful links, prefer Markdown destinations where you have them, and
        publish the file at <code>/llms.txt</code>. Re-scan after publishing.
      </p>
    </StandardLanding>
  );
}
