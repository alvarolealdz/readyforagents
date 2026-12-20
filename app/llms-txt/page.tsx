import { StandardLanding, standardMetadata } from "@/components/standard-landing";

const standard = {
  path: "/llms-txt",
  title: "llms.txt checker and generator",
  description:
    "Check whether your domain serves /llms.txt and create an editable draft with links to your documentation.",
} as const;

export const metadata = standardMetadata(standard);

export default function LlmsTxtPage() {
  return (
    <StandardLanding standard={standard}>
      <h2>What the checker looks for</h2>
      <p>
        The <a href="https://llmstxt.org/">llms.txt proposal</a> describes a Markdown index of a
        site’s useful resources. The scanner requests <code>/llms.txt</code> and looks for a text
        response. It gives full credit for a title, a blockquote summary, a section heading and a
        linked list item. Only the title is required by the proposal. A scan does not tell you
        whether any AI service reads or uses the file.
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
