import type { Metadata } from "next";
import { ReportView } from "@/components/report-view";
import { exampleReport } from "@/lib/example";
import { publicAlternates } from "@/lib/seo";
export const metadata: Metadata = {
  title: "Example public signal report",
  description:
    "Explore a sample Ready for Agents report and try editable file drafts without scanning a website.",
  alternates: publicAlternates("/example"),
};
export default function ExamplePage() {
  return <ReportView report={exampleReport} demo />;
}
