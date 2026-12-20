"use client";

import { useEffect, useRef } from "react";
import { LngLatBounds, Map, Popup, setWorkerUrl, type GeoJSONSource } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { RouteStretch } from "@snowline/services/shared";

const key = process.env.NEXT_PUBLIC_LOCATION_API_KEY;
const region = process.env.NEXT_PUBLIC_AWS_REGION || "ap-south-1";

const statuses = {
  open: { severity: 0, color: "#166146", label: "Open" },
  unknown: { severity: 1, color: "#465561", label: "Unknown" },
  "4x4_only": { severity: 2, color: "#a86500", label: "4x4 only" },
  closed: { severity: 3, color: "#b1293b", label: "Closed" },
};

function routeData(stretches: RouteStretch[]) {
  const points = stretches.map(({ id, lon, lat, status }) => ({
    type: "Feature" as const,
    geometry: { type: "Point" as const, coordinates: [lon, lat] },
    properties: { id, color: statuses[status].color },
  }));

  const lines = stretches.slice(1).map((stretch, index) => {
    const from = statuses[stretches[index].status];
    const to = statuses[stretch.status];
    return {
      type: "Feature" as const,
      geometry: {
        type: "LineString" as const,
        coordinates: [points[index].geometry.coordinates, points[index + 1].geometry.coordinates],
      },
      properties: { color: from.severity > to.severity ? from.color : to.color },
    };
  });

  return { type: "FeatureCollection" as const, features: [...lines, ...points] };
}

export default function RouteMap({ stretches }: { stretches: RouteStretch[] }) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<Map | null>(null);
  const latestStretches = useRef(stretches);

  useEffect(() => {
    if (!key || !container.current) return;

    // Next.js does not bundle the MapLibre worker, so copy:map-worker puts it in public/dist/.
    setWorkerUrl(new URL("/dist/maplibre-gl-worker.mjs", window.location.href).href);
    const instance = new Map({
      container: container.current,
      style: `https://maps.geo.${region}.amazonaws.com/v2/styles/Standard/descriptor?key=${encodeURIComponent(key)}`,
    });
    map.current = instance;

    const popup = new Popup();
    function showStretch(stretch: RouteStretch) {
      const content = document.createElement("div");
      const name = document.createElement("strong");
      name.textContent = stretch.name;
      const details = document.createElement("div");
      details.textContent = `${statuses[stretch.status].label}: ${stretch.reason}`;
      content.append(name, details);
      popup.setLngLat([stretch.lon, stretch.lat]).setDOMContent(content).addTo(instance);
    }

    instance.once("load", () => {
      const current = latestStretches.current;
      instance.addSource("route", { type: "geojson", data: routeData(current) });
      instance.addLayer({
        id: "route-lines",
        source: "route",
        type: "line",
        filter: ["==", ["geometry-type"], "LineString"],
        paint: { "line-color": ["get", "color"], "line-width": 5 },
      });
      instance.addLayer({
        id: "route-points",
        source: "route",
        type: "circle",
        filter: ["==", ["geometry-type"], "Point"],
        paint: {
          "circle-color": ["get", "color"],
          "circle-radius": 8,
          "circle-stroke-color": "#fff",
          "circle-stroke-width": 2,
        },
      });
      instance.on("click", "route-points", (event) => {
        const id = event.features?.[0]?.properties.id;
        const stretch = latestStretches.current.find((item) => item.id === id);
        if (stretch) showStretch(stretch);
      });
      instance.on("mouseenter", "route-points", () => { instance.getCanvas().style.cursor = "pointer"; });
      instance.on("mouseleave", "route-points", () => { instance.getCanvas().style.cursor = ""; });

      const bounds = new LngLatBounds();
      for (const { lon, lat } of current) bounds.extend([lon, lat]);
      if (!bounds.isEmpty()) instance.fitBounds(bounds, { padding: 40, duration: 0 });
    });

    return () => {
      popup.remove();
      instance.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    latestStretches.current = stretches;
    map.current?.getSource<GeoJSONSource>("route")?.setData(routeData(stretches));
  }, [stretches]);

  if (!key) {
    return <div style={{ border: "1px solid", padding: 16 }}>Map needs NEXT_PUBLIC_LOCATION_API_KEY</div>;
  }

  return <div ref={container} role="region" aria-label="Route map" style={{ height: 400 }} />;
}
