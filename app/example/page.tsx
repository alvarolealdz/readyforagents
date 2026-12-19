import type { Metadata } from "next";
import { ReportView } from "@/components/report-view";
import { exampleReport } from "@/lib/example";
export const metadata: Metadata = { title: "Example readiness report", robots: { index: false } };
export default function ExamplePage() {
  return <ReportView report={exampleReport} demo />;
}
