// S-103: scrape the Lahaul-Spiti road status table. See specs/S-103.md.
import type { SignalEvent } from "./shared";

// Fetch the table; if it changed since the last poll, write and return one roads event, else null.
export async function pollRoads(now: Date): Promise<SignalEvent | null> {
  void now;
  throw new Error("not implemented: S-103");
}
