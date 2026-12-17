import type { RouteResponse, Verdict } from "@snowline/services/shared";

const verdicts = {
  go: { label: "Go", tone: "green" },
  go_4x4: { label: "Go with 4x4", tone: "amber" },
  dont_go: { label: "Don't go", tone: "red" },
} satisfies Record<Verdict, { label: string; tone: string }>;

const istDate = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  weekday: "short",
  day: "numeric",
  month: "short",
});
const istTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function RouteCard({ route }: { route: RouteResponse }) {
  const { label, tone } = verdicts[route.verdict];
  const asOf = new Date(route.asOf);

  return (
    <section className="route-card" data-tone={tone} aria-label="Route verdict" aria-live="polite">
      {route.mode === "replay" && <p className="pill">Replay</p>}
      <h2>{label}</h2>
      <p className="route-reason">{route.reason}</p>
      <p>
        As of <time dateTime={route.asOf}>{istDate.format(asOf)}, {istTime.format(asOf)} IST</time>
      </p>
    </section>
  );
}
