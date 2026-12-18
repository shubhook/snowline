"use client";

import { useEffect, useRef, useState } from "react";
import { STRETCHES, type RouteResponse } from "@snowline/services/shared";
import { COLD_STEPS, NUMBERS, SHELTERS } from "../stuck-data";

type Point = { lat: number; lon: number };

function radians(degrees: number) {
  return degrees * Math.PI / 180;
}

function distanceKm(from: Point, to: Point) {
  const a = Math.sin(radians(to.lat - from.lat) / 2) ** 2
    + Math.cos(radians(from.lat)) * Math.cos(radians(to.lat))
      * Math.sin(radians(to.lon - from.lon) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, a)));
}

function nearest<T extends Point>(point: Point, places: readonly T[]) {
  return places
    .map((place) => ({ place, km: distanceKm(point, place) }))
    .sort((a, b) => a.km - b.km)[0];
}

export function StuckMode({ route }: { route: RouteResponse | null }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<Point | null>(null);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    if (!open || !navigator.geolocation) return;

    let active = true;
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (!active) return;
        setPosition({ lat: coords.latitude, lon: coords.longitude });
        setLocating(false);
      },
      () => {
        if (active) setLocating(false);
      },
      { timeout: 5000 },
    );
    return () => { active = false; };
  }, [open]);

  const restricted = route?.stretches.find(
    ({ status }) => status === "closed" || status === "4x4_only",
  );
  const fallback = restricted ?? STRETCHES[0];
  const point = position ?? fallback;
  const placeName = position ? nearest(position, STRETCHES).place.name : fallback.name;
  const { place: shelter, km } = nearest(point, SHELTERS);
  const message = `I'm stuck in snow near ${placeName}. Location: https://maps.google.com/?q=${point.lat},${point.lon}`;

  return (
    <>
      <button
        type="button"
        className="stuck-trigger"
        aria-haspopup="dialog"
        onClick={() => {
          setPosition(null);
          setLocating(Boolean(navigator.geolocation));
          setOpen(true);
          dialog.current?.showModal();
        }}
      >
        I&apos;m stuck
      </button>
      <dialog
        ref={dialog}
        className="stuck-panel"
        aria-labelledby="stuck-title"
        onClose={() => setOpen(false)}
      >
        <header>
          <h2 id="stuck-title">I&apos;m stuck</h2>
          <button type="button" onClick={() => dialog.current?.close()}>Close</button>
        </header>

        <section aria-labelledby="stuck-numbers">
          <h3 id="stuck-numbers">Emergency numbers</h3>
          <ul className="contacts">
            {NUMBERS.map(({ label, phone }) => (
              <li key={phone}>
                <a href={`tel:${phone}`}><span>{label}</span> <strong>{phone}</strong></a>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="stuck-shelter">
          <h3 id="stuck-shelter">Nearest shelter</h3>
          <div aria-live="polite">
            <p><strong>{shelter.name}</strong> · {km.toFixed(1)} km straight-line</p>
            <p className="location">
              {position ? "Using your device location." : `Approximate location: ${fallback.name}.`}
              {locating && " Checking device location…"}
            </p>
          </div>
          {shelter.phone && <a href={`tel:${shelter.phone}`}>Call {shelter.phone}</a>}
          <a className="share" href={`sms:?&body=${encodeURIComponent(message)}`}>
            Share location by SMS
          </a>
        </section>

        <section aria-labelledby="stuck-cold">
          <h3 id="stuck-cold">Stay warm and visible</h3>
          <ul className="steps">
            {COLD_STEPS.map((step) => <li key={step}>{step}</li>)}
          </ul>
        </section>
      </dialog>

      <style jsx>{`
        :global(body:has(.stuck-panel[open])) { overflow: hidden; }
        button, a { font: inherit; }
        button { cursor: pointer; }
        .stuck-trigger, .share {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-height: 2.75rem;
          border: 0;
          border-radius: 0.5rem;
          padding: 0.5rem 1rem;
          background: var(--red);
          color: white;
          font-weight: 700;
        }
        .stuck-trigger { margin-bottom: 1rem; }
        dialog {
          width: min(36rem, calc(100% - 2rem));
          max-height: calc(100% - 2rem);
          border: 1px solid var(--line);
          border-radius: 0.875rem;
          padding: 1.25rem;
          background: var(--surface);
          color: var(--ink);
          overscroll-behavior: contain;
        }
        dialog::backdrop { background: rgb(23 39 53 / 65%); }
        header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 1rem;
        }
        header button {
          min-height: 2.75rem;
          border: 1px solid var(--line);
          border-radius: 0.5rem;
          padding: 0.375rem 0.75rem;
          background: var(--surface);
          color: var(--ink);
        }
        section { margin-top: 1rem; }
        h3 { font-size: 1rem; }
        .contacts {
          margin: 0.5rem 0 0;
          padding: 0;
          list-style: none;
        }
        .contacts a {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.5rem;
          min-height: 2.75rem;
          border-bottom: 1px solid var(--line);
          color: var(--ink);
        }
        .contacts a strong { white-space: nowrap; }
        .contacts li:first-child a {
          border: 0;
          border-radius: 0.5rem;
          padding: 0 0.75rem;
          background: var(--red-bg);
          color: var(--red);
        }
        .location { font-size: 0.875rem; color: var(--muted); }
        .share {
          display: flex;
          margin-top: 0.75rem;
          background: var(--ink);
          text-decoration: none;
        }
        .steps { margin: 0.375rem 0 0; padding-left: 1.25rem; }
        .steps li + li { margin-top: 0.25rem; }
        @media (width < 600px) {
          dialog {
            width: 100%;
            height: 100%;
            max-width: none;
            max-height: none;
            margin: 0;
            border: 0;
            border-radius: 0;
          }
        }
      `}</style>
    </>
  );
}
