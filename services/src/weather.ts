// S-102: poll Open-Meteo for every stretch. See specs/S-102.md.
import type { SignalEvent } from "./shared";

// Fetch the forecast for all 5 stretches, write one weather event per stretch, return them.
export async function pollWeather(now: Date): Promise<SignalEvent[]> {
  void now;
  throw new Error("not implemented: S-102");
}
