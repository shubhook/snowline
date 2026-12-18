"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { toIstIso, type RouteResponse } from "@snowline/services/shared";
import { getRoute } from "../lib/api";
import { ReplaySlider } from "./components/ReplaySlider";
import { RouteCard } from "./components/RouteCard";
import { StretchStrip } from "./components/StretchStrip";
import { StuckMode } from "./components/StuckMode";

const RouteMap = dynamic(() => import("./components/RouteMap"), { ssr: false });

export default function Home() {
  const [departure, setDeparture] = useState(() => toIstIso(new Date()).slice(0, 16));
  const [liveRoute, setLiveRoute] = useState<RouteResponse | null>(null);
  const [error, setError] = useState(false);
  const [replaying, setReplaying] = useState(false);
  const [replayRoute, setReplayRoute] = useState<RouteResponse | null>(null);
  const [noReplayData, setNoReplayData] = useState(false);
  const route = replaying ? replayRoute : liveRoute;
  const showNoData = replaying && noReplayData;

  const updateReplay = useCallback((result: RouteResponse | null) => {
    if (result) setReplayRoute(result);
    setNoReplayData(result === null);
  }, []);

  useEffect(() => {
    if (replaying || !departure) return;

    let ignore = false;
    getRoute(departure + ":00+05:30").then(
      (result) => {
        if (!ignore) {
          setLiveRoute(result);
          setError(false);
        }
      },
      () => {
        if (!ignore) {
          setLiveRoute(null);
          setError(true);
        }
      },
    );
    return () => {
      ignore = true;
    };
  }, [departure, replaying]);

  return (
    <main className="route-page">
      <header className="route-header">
        <div>
          <p className="site-name">Snowline</p>
          <h1>Manali to Sissu</h1>
          <p>Via Atal Tunnel</p>
        </div>
        {!replaying && (
          <label className="departure">
            Departure time (IST)
            <input
              type="datetime-local"
              value={departure}
              onChange={(event) => {
                setDeparture(event.target.value);
                setError(false);
              }}
            />
          </label>
        )}
      </header>

      <div role="group" aria-label="Route mode" style={{ display: "flex", gap: "0.5rem", marginBottom: "1rem" }}>
        <button
          type="button"
          aria-pressed={!replaying}
          style={{ fontWeight: replaying ? 400 : 700 }}
          onClick={() => {
            setReplaying(false);
            setReplayRoute(null);
            setNoReplayData(false);
          }}
        >
          Live
        </button>
        <button
          type="button"
          aria-pressed={replaying}
          style={{ fontWeight: replaying ? 700 : 400 }}
          onClick={() => setReplaying(true)}
        >
          Replay Dec 4-6
        </button>
      </div>
      <StuckMode route={showNoData ? null : route} />
      {replaying && <ReplaySlider onChange={updateReplay} />}
      {showNoData && <p role="status" style={{ marginBottom: "0.75rem" }}>No data before this time</p>}
      {!replaying && error && <p role="alert">Could not load route conditions.</p>}
      {!replaying && !route && !error && (
        <p role="status">{departure ? "Loading route conditions…" : "Choose a departure time."}</p>
      )}
      {route && (
        <>
          <div style={showNoData ? { filter: "grayscale(1)" } : undefined}>
            <RouteCard route={route} />
          </div>
          {!showNoData && (
            <>
              <RouteMap stretches={route.stretches} />
              <StretchStrip stretches={route.stretches} asOf={route.asOf} />
            </>
          )}
        </>
      )}
    </main>
  );
}
