// Scheduled Lambda (EventBridge, every 10 min): poll, fuse, store, alert.
import { latestStatus, putStatus, queryEvents } from "./db";
import { fuse, fuseInputFromEvents } from "./fuse";
import { maybeAlert } from "./alert";
import { pollRoads } from "./roads";
import { ROUTE_ID, toIstIso, type StatusItem } from "./shared";
import { verdict } from "./verdict";
import { pollWeather } from "./weather";

export async function handler(): Promise<void> {
  const now = new Date();
  const nowIso = toIstIso(now);
  await Promise.all([pollWeather(now), pollRoads(now)]);

  const from = toIstIso(new Date(now.getTime() - 24 * 3600_000));
  const input = fuseInputFromEvents(ROUTE_ID, nowIso, await queryEvents(ROUTE_ID, from, nowIso));
  const { output, model, latencyMs } = await fuse(input);
  const item: StatusItem = {
    routeId: ROUTE_ID,
    ts: nowIso,
    stretches: output.stretches,
    weather: input.weather,
    ...verdict(output.stretches, input.weather, nowIso),
    model,
    latencyMs,
  };

  const prev = await latestStatus(ROUTE_ID);
  await putStatus(item);
  await maybeAlert(prev, item);
}
