// S-201: the fuse agent. Signals in, status per stretch out. See specs/S-201.md.
import type { FuseInput, FuseOutput, SignalEvent } from "./shared";

// Build fuse input from stored events (live mode). Pure, no I/O.
export function fuseInputFromEvents(routeId: string, now: string, events: SignalEvent[]): FuseInput {
  void routeId;
  void now;
  void events;
  throw new Error("not implemented: S-201");
}

// One LLM call (Gemini, Groq on failure). Never scrapes, never writes.
export async function fuse(input: FuseInput): Promise<{ output: FuseOutput; model: string; latencyMs: number }> {
  void input;
  throw new Error("not implemented: S-201");
}
