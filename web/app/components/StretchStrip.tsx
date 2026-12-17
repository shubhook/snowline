import type { RouteStretch, Status } from "@snowline/services/shared";

const statuses = {
  open: { label: "Open", tone: "green" },
  "4x4_only": { label: "4x4 only", tone: "amber" },
  closed: { label: "Closed", tone: "red" },
  unknown: { label: "Unknown", tone: "grey" },
} satisfies Record<Status, { label: string; tone: string }>;

function confirmation(lastConfirmed: string, asOf: string) {
  const minutes = Math.max(0, Math.floor((Date.parse(asOf) - Date.parse(lastConfirmed)) / 60_000));
  if (minutes === 0) return "confirmed at update";
  if (minutes < 60) return `confirmed ${minutes} min ago`;
  return `confirmed ${Math.floor(minutes / 60)} h ago`;
}

export function StretchStrip({ stretches, asOf }: { stretches: RouteStretch[]; asOf: string }) {
  return (
    <section aria-labelledby="stretch-heading">
      <h2 id="stretch-heading" className="stretch-heading">Route stretches</h2>
      <ol className="stretch-strip" role="list">
        {stretches.map((stretch) => {
          const { label, tone } = statuses[stretch.status];
          return (
            <li key={stretch.id} className="stretch" data-tone={tone}>
              <h3>{stretch.name}</h3>
              <p className="pill">{label}</p>
              <p className="stretch-meta">{Math.round(stretch.confidence * 100)}% confidence</p>
              <p className="stretch-reason">{stretch.reason}</p>
              <p className="stretch-meta">
                {stretch.lastConfirmed ? (
                  <time dateTime={stretch.lastConfirmed}>{confirmation(stretch.lastConfirmed, asOf)}</time>
                ) : "no report"}
              </p>
              {stretch.sourceUrl && (
                <a href={stretch.sourceUrl} aria-label={`Source for ${stretch.name}`}>Source</a>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
