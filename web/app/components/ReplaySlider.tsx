"use client";

import { useEffect, useState } from "react";
import { REPLAY_FROM, REPLAY_TO, toIstIso, type RouteResponse } from "@snowline/services/shared";
import { getReplay } from "../../lib/api";

const start = Date.parse(REPLAY_FROM);
const end = Date.parse(REPLAY_TO);
const initialTime = Date.parse("2026-12-04T07:00:00+05:30");
// firstOfficialClosure in eval/golden-dec4-6.json.
const firstStop = Date.parse("2026-12-04T16:00:00+05:30");
const stopPosition = ((firstStop - start) / (end - start)) * 100;

const istDate = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  weekday: "short",
  day: "numeric",
  month: "short",
});

export function ReplaySlider({
  onChange,
}: {
  onChange: (route: RouteResponse | null, t: string) => void;
}) {
  const [value, setValue] = useState(initialTime);
  const [error, setError] = useState(false);
  const timestamp = toIstIso(new Date(value));
  const label = `${istDate.format(value)}, ${timestamp.slice(11, 16)} IST`;

  useEffect(() => {
    let ignore = false;
    const timer = setTimeout(async () => {
      try {
        const route = await getReplay(timestamp);
        if (!ignore) onChange(route, timestamp);
      } catch {
        if (!ignore) setError(true);
      }
    }, 200);

    return () => {
      clearTimeout(timer);
      ignore = true;
    };
  }, [timestamp, onChange]);

  return (
    <div style={{ marginBottom: "1rem" }}>
      <label htmlFor="replay-time" style={{ fontWeight: 650 }}>
        <time dateTime={timestamp}>{label}</time>
      </label>
      <input
        id="replay-time"
        type="range"
        min={start}
        max={end}
        step={15 * 60_000}
        value={value}
        aria-label="Replay time (IST)"
        aria-valuetext={label}
        style={{ display: "block", width: "100%", minHeight: "1.5rem", margin: 0, accentColor: "var(--ink)" }}
        onChange={(event) => {
          setValue(event.target.valueAsNumber);
          setError(false);
        }}
      />
      <div style={{ paddingLeft: `${stopPosition}%`, color: "var(--muted)", fontSize: "0.875rem" }}>
        <span style={{ display: "block", borderLeft: "1px solid currentColor", height: "0.375rem" }} />
        <time dateTime={toIstIso(new Date(firstStop))} title="Fri 4 Dec, 16:00 IST">
          first reported stop
        </time>
      </div>
      {error && <p role="alert">Could not load replay conditions.</p>}
    </div>
  );
}
