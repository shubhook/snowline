// S-104: turn the golden file into fuse input and into replay events. See specs/S-104.md.
import type { FuseInput, Golden } from "./shared";

// Fuse input as it would have looked at time t: golden signals with ts <= t (last 24 h)
// plus replay weather for t.
export function replayInputAt(golden: Golden, t: string): FuseInput {
  void golden;
  void t;
  throw new Error("not implemented: S-104");
}
