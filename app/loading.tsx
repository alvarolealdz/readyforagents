export default function Loading() {
  return (
    <div className="empty-state" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <p>Loading the report…</p>
    </div>
  );
}
