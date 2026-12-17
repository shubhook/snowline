"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { toIstIso, type RouteResponse } from "@snowline/services/shared";
import { getRoute } from "../lib/api";
import { RouteCard } from "./components/RouteCard";
import { StretchStrip } from "./components/StretchStrip";

const RouteMap = dynamic(() => import("./components/RouteMap"), { ssr: false });

export default function Home() {
  const [departure, setDeparture] = useState(() => toIstIso(new Date()).slice(0, 16));
  const [route, setRoute] = useState<RouteResponse | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!departure) return;

    let ignore = false;
    getRoute(departure + ":00+05:30").then(
      (result) => {
        if (!ignore) {
          setRoute(result);
          setError(false);
        }
      },
      () => {
        if (!ignore) {
          setRoute(null);
          setError(true);
        }
      },
    );
    return () => {
      ignore = true;
    };
  }, [departure]);

  return (
    <main className="route-page">
      <header className="route-header">
        <div>
          <p className="site-name">Snowline</p>
          <h1>Manali to Sissu</h1>
          <p>Via Atal Tunnel</p>
        </div>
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
      </header>

      {error && <p role="alert">Could not load route conditions.</p>}
      {!route && !error && (
        <p role="status">{departure ? "Loading route conditions…" : "Choose a departure time."}</p>
      )}
      {route && (
        <>
          <RouteCard route={route} />
          <RouteMap stretches={route.stretches} />
          <StretchStrip stretches={route.stretches} asOf={route.asOf} />
        </>
      )}
    </main>
  );
}
