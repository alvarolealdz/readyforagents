import { PendingStatus } from "@/components/pending-status";

export default function LoadingReport() {
  return (
    <div className="empty-state">
      <output>
        <PendingStatus />
      </output>
    </div>
  );
}
