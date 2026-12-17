// Frozen contract types. ARCHITECTURE.md documents every type here.
// Changing this file changes the contract: only S-101 may edit it, or a spec
// that lists it under "Files allowed".

export type StretchId = "manali" | "solang" | "atal-south" | "atal-north" | "sissu";
export type Status = "open" | "4x4_only" | "closed" | "unknown";
export type Verdict = "go" | "go_4x4" | "dont_go";
export type SignalSource = "weather" | "roads" | "post";

export interface Stretch {
  id: StretchId;
  name: string;
  lat: number;
  lon: number;
}

// Route order, Manali first. Coordinates are approximate (S-102 checks them).
export const STRETCHES: Stretch[] = [
  { id: "manali", name: "Manali", lat: 32.2396, lon: 77.1887 },
  { id: "solang", name: "Solang Nala", lat: 32.3166, lon: 77.1563 },
  { id: "atal-south", name: "Atal Tunnel South Portal", lat: 32.3638, lon: 77.1332 },
  { id: "atal-north", name: "Atal Tunnel North Portal", lat: 32.4392, lon: 77.1641 },
  { id: "sissu", name: "Sissu", lat: 32.4688515, lon: 77.1323276 },
];

export const ROUTE_ID = "manali-sissu";
export const REPLAY_ROUTE_ID = "manali-sissu-replay";
export const REPLAY_FROM = "2026-12-04T00:00:00+05:30";
export const REPLAY_TO = "2026-12-07T00:00:00+05:30";

export interface WeatherReading {
  snowfallNext6hCm: number;
  snowfallNext24hCm: number;
  snowfallPast24hCm: number;
  tempC: number;
  visibilityM: number;
}

// One item in the DynamoDB `events` table.
export interface SignalEvent {
  routeId: string;
  sk: string; // `${ts}#${source}#${id}`
  ts: string; // ISO 8601 with +05:30 offset
  source: SignalSource;
  stretchId?: StretchId; // weather only
  text?: string; // roads and post only
  url?: string;
  weather?: WeatherReading; // weather only
}

// Input to fuse(). Built from the events table (live) or the golden file (replay, eval).
export interface FuseInput {
  routeId: string;
  now: string;
  stretches: Stretch[];
  signals: { ts: string; source: "roads" | "post"; text: string; url?: string }[];
  weather: ({ stretchId: StretchId; ts: string } & WeatherReading)[];
}

export interface StretchStatus {
  id: StretchId;
  status: Status;
  confidence: number; // 0..1
  reason: string; // one short sentence
  source: SignalSource | "none";
  sourceUrl: string | null;
  lastConfirmed: string | null; // ts of the newest signal that supports the status
}

export interface FuseOutput {
  stretches: StretchStatus[]; // always all 5, in route order
}

export interface VerdictResult {
  verdict: Verdict;
  reason: string;
}

// One item in the DynamoDB `status` table: one fuse run.
export interface StatusItem extends VerdictResult {
  routeId: string;
  ts: string;
  stretches: StretchStatus[];
  weather: FuseInput["weather"]; // the weather fuse saw; /route reuses it to recompute the verdict
  model: string;
  latencyMs: number;
}

// API: GET /route and GET /replay?t= both return RouteResponse.
export interface RouteStretch extends StretchStatus {
  name: string;
  lat: number;
  lon: number;
}

export interface RouteResponse extends VerdictResult {
  routeId: string;
  mode: "live" | "replay";
  asOf: string; // ts of the status item used
  departAt: string;
  stretches: RouteStretch[];
}

export interface ApiError {
  error: string;
}

// eval/golden-dec4-6.json
export interface GoldenSignal {
  id: string;
  t: string;
  source: "roads" | "post";
  text: string;
  url: string;
  inferredTime: boolean;
}

export interface GoldenCheckpoint {
  id: string;
  t: string;
  expected: { stretches: Record<StretchId, Status>; verdict: Verdict };
  facts: string;
  sources: string[];
  inferred: boolean;
  inferredNote?: string;
}

export interface Golden {
  route: string;
  timezone: string;
  notes: string[];
  firstOfficialClosure: { t: string; source: string; note: string };
  signals: GoldenSignal[];
  checkpoints: GoldenCheckpoint[];
}

// ISO 8601 in IST, e.g. 2026-12-05T10:00:00+05:30. Use this for every ts.
export function toIstIso(d: Date): string {
  const ist = new Date(d.getTime() + 330 * 60_000);
  return ist.toISOString().slice(0, 19) + "+05:30";
}
