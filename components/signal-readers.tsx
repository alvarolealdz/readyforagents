import type { SignalReaders as ReaderEvidence } from "@/lib/types";

const month = new Intl.DateTimeFormat("en", { month: "short", year: "numeric", timeZone: "UTC" });

export function SignalReaders({ readers }: { readers: ReaderEvidence }) {
  return (
    <div className="signal-readers">
      <div className="signal-readers-heading">
        <strong>Real-world readers</strong>
        <span className={`reader-tier reader-tier-${readers.tier}`}>{readers.label}</span>
      </div>
      <p>{readers.summary}</p>
      <div className="signal-reader-source">
        <time dateTime={readers.asOf}>Evidence as of {month.format(new Date(readers.asOf))}</time>
        <a href={readers.sourceUrl} rel="noreferrer" target="_blank">
          {readers.sourceLabel} ↗
        </a>
      </div>
    </div>
  );
}
