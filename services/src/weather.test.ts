import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { putEvents } from "./db";
import forecast from "./fixtures/open-meteo-forecast.json";
import { STRETCHES } from "./shared";
import { pollWeather, toReadings } from "./weather";

vi.mock("./db", () => ({ putEvents: vi.fn() }));

const now = new Date("2026-12-17T04:50:27Z");
const stretchIds = ["manali", "solang", "atal-south", "atal-north", "sissu"];

describe("toReadings", () => {
  it("uses the current IST hour and returns all readings in route order", () => {
    const readings = toReadings(forecast, now);
    expect(readings.map(({ stretchId }) => stretchId)).toEqual(stretchIds);
    expect(readings[3]).toEqual({
      stretchId: "atal-north",
      snowfallNext6hCm: 0.2,
      snowfallNext24hCm: 0.2,
      snowfallPast24hCm: 24.2,
      tempC: -8.1,
      visibilityM: 15680,
    });
    expect(readings[0].snowfallNext24hCm).toBe(1.5);
  });

  it("counts null values as zero and defaults missing visibility to 10000", () => {
    const locations = forecast.map(({ hourly }, index) => {
      if (index !== 3) return { hourly };
      const currentIndex = hourly.time.indexOf("2026-12-17T10:00");
      return {
        hourly: {
          time: hourly.time,
          snowfall: hourly.snowfall.map((value, i) => i === currentIndex ? null : value),
          temperature_2m: hourly.temperature_2m.map((value, i) => i === currentIndex ? null : value),
          visibility: hourly.visibility.map((value, i) => i === currentIndex ? null : value),
        },
      };
    });
    expect(toReadings(locations, now)[3]).toMatchObject({
      snowfallNext6hCm: 0.1,
      snowfallNext24hCm: 0.1,
      tempC: 0,
      visibilityM: 0,
    });

    const archive = locations.map(({ hourly: { time, snowfall, temperature_2m } }) => ({
      hourly: { time, snowfall, temperature_2m },
    }));
    expect(toReadings(archive, now).map(({ visibilityM }) => visibilityM)).toEqual(
      Array(5).fill(10000),
    );
  });
});

describe("pollWeather", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("makes one request and writes five weather events", async () => {
    fetchMock.mockResolvedValue(Response.json(forecast));
    const url = "https://api.open-meteo.com/v1/forecast?"
      + `latitude=${STRETCHES.map(({ lat }) => lat)}&longitude=${STRETCHES.map(({ lon }) => lon)}`
      + "&hourly=snowfall,temperature_2m,visibility&past_days=1&forecast_days=2&timezone=Asia/Kolkata";
    const ts = "2026-12-17T10:20:27+05:30";
    const expected = toReadings(forecast, now).map(({ stretchId, ...weather }) => ({
      routeId: "manali-sissu",
      ts,
      source: "weather",
      stretchId,
      sk: `${ts}#weather#${stretchId}`,
      url,
      weather,
    }));

    expect(await pollWeather(now)).toEqual(expected);
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(url);
    expect(putEvents).toHaveBeenCalledExactlyOnceWith(expected);
    expect(expected).toHaveLength(5);
  });

  it("logs a rejected fetch and returns no events", async () => {
    fetchMock.mockRejectedValue(new Error("offline"));

    expect(await pollWeather(now)).toEqual([]);
    expect(console.error).toHaveBeenCalledOnce();
    expect(putEvents).not.toHaveBeenCalled();
  });

  it("logs an HTTP error and returns no events", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 503 }));

    expect(await pollWeather(now)).toEqual([]);
    expect(console.error).toHaveBeenCalledOnce();
    expect(putEvents).not.toHaveBeenCalled();
  });
});
