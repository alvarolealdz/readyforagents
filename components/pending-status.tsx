export function PendingStatus({ label = "Checking public signals…" }: { label?: string }) {
  return (
    <span className="pending-status">
      <span className="spinner" aria-hidden="true" />
      {label}
    </span>
  );
}
