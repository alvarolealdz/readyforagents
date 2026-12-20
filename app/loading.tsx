import { PendingStatus } from "@/components/pending-status";

export default function Loading() {
  return (
    <div className="empty-state">
      <output>
        <PendingStatus label="Loading the page…" />
      </output>
    </div>
  );
}
