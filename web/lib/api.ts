// The only place the web app talks to the backend.
// NEXT_PUBLIC_API_URL empty: returns the mock from services/src/mock.ts.
import { mockReplayAt, mockRoute } from "@snowline/services/mock";
import type { RouteResponse } from "@snowline/services/shared";

const API = process.env.NEXT_PUBLIC_API_URL ?? "";

export async function getRoute(departAt?: string): Promise<RouteResponse> {
  if (!API) return mockRoute;
  const q = departAt ? `?depart=${encodeURIComponent(departAt)}` : "";
  const res = await fetch(`${API}/route${q}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`GET /route ${res.status}`);
  return res.json();
}

// null when t is before the first replay status (API returns 404).
export async function getReplay(t: string): Promise<RouteResponse | null> {
  if (!API) return mockReplayAt(t);
  const res = await fetch(`${API}/replay?t=${encodeURIComponent(t)}`, { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /replay ${res.status}`);
  return res.json();
}
