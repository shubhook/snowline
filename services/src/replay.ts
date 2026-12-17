import replayWeather from "../../eval/replay-weather.json";
import { REPLAY_ROUTE_ID, STRETCHES, type FuseInput, type Golden } from "./shared";
import { toReadings } from "./weather";

export function replayInputAt(golden: Golden, t: string): FuseInput {
  const now = new Date(t);
  const earliest = now.getTime() - 24 * 60 * 60 * 1000;
  const signals = golden.signals
    .filter((signal) => {
      const time = Date.parse(signal.t);
      return time > earliest && time <= now.getTime();
    })
    .sort((a, b) => Date.parse(a.t) - Date.parse(b.t))
    .map(({ t: ts, source, text, url }) => ({ ts, source, text, url }));

  // The archive is observed weather, so the replay forecast is perfect.
  const weather = toReadings(replayWeather, now).map((reading) => ({ ...reading, ts: t }));

  return { routeId: REPLAY_ROUTE_ID, now: t, stretches: STRETCHES, signals, weather };
}
