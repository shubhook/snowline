// Mock API responses matching the contract in ARCHITECTURE.md.
// The web app uses these when NEXT_PUBLIC_API_URL is empty.
import { STRETCHES, type RouteResponse, type StretchId, type Status } from "./shared";

const HT =
  "https://www.hindustantimes.com/cities/chandigarh-news/amid-heavy-snowfall-in-himachal-over-200-vehicles-stranded-near-atal-tunnel-evacuated-overnight-101796499986371.html";
const ETV =
  "https://www.etvbharat.com/en/state/over-400-vehicles-stranded-near-atal-tunnel-in-himachal-more-than-200-rescued-around-150-vehicles-still-stuck-near-rohtang-enn26120502506";

function frame(
  mode: "live" | "replay",
  asOf: string,
  verdict: RouteResponse["verdict"],
  reason: string,
  statuses: Record<StretchId, Status>,
  sourceUrl: string | null,
): RouteResponse {
  return {
    routeId: mode === "live" ? "manali-sissu" : "manali-sissu-replay",
    mode,
    asOf,
    departAt: asOf,
    verdict,
    reason,
    stretches: STRETCHES.map((s) => ({
      ...s,
      status: statuses[s.id],
      confidence: statuses[s.id] === "unknown" ? 0 : 0.8,
      reason: statuses[s.id] === "open" ? "No closure reported." : "Closed to tourist vehicles after heavy snow.",
      source: statuses[s.id] === "open" ? "weather" : "post",
      sourceUrl: statuses[s.id] === "open" ? null : sourceUrl,
      lastConfirmed: asOf,
    })),
  };
}

export const mockRoute: RouteResponse = frame(
  "live",
  "2026-12-05T10:00:00+05:30",
  "dont_go",
  "NH-3 closed from Solang Nala to Atal Tunnel after heavy snow.",
  { manali: "open", solang: "closed", "atal-south": "closed", "atal-north": "closed", sissu: "closed" },
  HT,
);

// Oldest first.
export const mockReplay: RouteResponse[] = [
  frame(
    "replay",
    "2026-12-04T07:00:00+05:30",
    "go_4x4",
    "Heavy snow forecast at the tunnel today. Go early, 4x4 only.",
    { manali: "open", solang: "open", "atal-south": "open", "atal-north": "open", sissu: "open" },
    null,
  ),
  frame(
    "replay",
    "2026-12-04T20:00:00+05:30",
    "dont_go",
    "5 km jam at Atal Tunnel, vehicles stuck in snow.",
    { manali: "open", solang: "closed", "atal-south": "closed", "atal-north": "closed", sissu: "closed" },
    ETV,
  ),
  frame(
    "replay",
    "2026-12-05T16:15:00+05:30",
    "dont_go",
    "Tourists allowed only up to Solang Nala. Tunnel closed to tourists.",
    { manali: "open", solang: "open", "atal-south": "closed", "atal-north": "closed", sissu: "closed" },
    ETV,
  ),
];

// Latest frame at or before t, or null if t is before the first frame.
export function mockReplayAt(t: string): RouteResponse | null {
  const ms = Date.parse(t);
  let found: RouteResponse | null = null;
  for (const f of mockReplay) if (Date.parse(f.asOf) <= ms) found = f;
  return found;
}
