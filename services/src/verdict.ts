// S-202: deterministic verdict rules. See specs/S-202.md.
import type { FuseInput, StretchStatus, VerdictResult } from "./shared";

export function verdict(
  stretches: StretchStatus[],
  weather: FuseInput["weather"],
  departAt: string,
): VerdictResult {
  void stretches;
  void weather;
  void departAt;
  throw new Error("not implemented: S-202");
}
