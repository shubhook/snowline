import { putEvents } from "./db";
import { ROUTE_ID, STRETCHES, toIstIso, type SignalEvent, type StretchId, type WeatherReading } from "./shared";

interface HourlyForecast {
  time: string[];
  snowfall: (number | null)[];
  temperature_2m: (number | null)[];
  visibility?: (number | null)[];
}

const HOUR_MS = 3_600_000;

function round(value: number): number {
  return Number(value.toFixed(1));
}

export function toReadings(locations: unknown[], now: Date): ({ stretchId: StretchId } & WeatherReading)[] {
  const currentHour = toIstIso(now).slice(0, 13) + ":00";
  const hourStart = Date.parse(currentHour + "+05:30");

  return STRETCHES.map(({ id }, index) => {
    const { hourly } = locations[index] as { hourly: HourlyForecast };
    let snowfallNext6hCm = 0;
    let snowfallNext24hCm = 0;
    let snowfallPast24hCm = 0;

    hourly.time.forEach((time, i) => {
      const hoursFromNow = (Date.parse(time + "+05:30") - hourStart) / HOUR_MS;
      const snowfall = hourly.snowfall[i] ?? 0;
      if (hoursFromNow >= -24 && hoursFromNow < 0) snowfallPast24hCm += snowfall;
      if (hoursFromNow >= 0 && hoursFromNow < 6) snowfallNext6hCm += snowfall;
      if (hoursFromNow >= 0 && hoursFromNow < 24) snowfallNext24hCm += snowfall;
    });

    const currentIndex = hourly.time.indexOf(currentHour);
    return {
      stretchId: id,
      snowfallNext6hCm: round(snowfallNext6hCm),
      snowfallNext24hCm: round(snowfallNext24hCm),
      snowfallPast24hCm: round(snowfallPast24hCm),
      tempC: round(hourly.temperature_2m[currentIndex] ?? 0),
      visibilityM: round(hourly.visibility ? (hourly.visibility[currentIndex] ?? 0) : 10000),
    };
  });
}

const forecastUrl = "https://api.open-meteo.com/v1/forecast?"
  + `latitude=${STRETCHES.map(({ lat }) => lat).join(",")}&longitude=${STRETCHES.map(({ lon }) => lon).join(",")}`
  + "&hourly=snowfall,temperature_2m,visibility&past_days=1&forecast_days=2&timezone=Asia/Kolkata";

export async function pollWeather(now: Date): Promise<SignalEvent[]> {
  try {
    const response = await fetch(forecastUrl);
    if (!response.ok) throw new Error(`Open-Meteo returned HTTP ${response.status}`);

    const locations: unknown = await response.json();
    if (!Array.isArray(locations) || locations.length !== STRETCHES.length) {
      throw new Error("Expected one Open-Meteo location per stretch");
    }

    const ts = toIstIso(now);
    const events = toReadings(locations, now).map<SignalEvent>(({ stretchId, ...weather }) => ({
      routeId: ROUTE_ID,
      ts,
      source: "weather",
      stretchId,
      sk: `${ts}#weather#${stretchId}`,
      url: forecastUrl,
      weather,
    }));
    await putEvents(events);
    return events;
  } catch (error) {
    console.error("Weather poll failed", error);
    return [];
  }
}
