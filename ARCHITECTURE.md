# Architecture

One route (Manali to Sissu via Atal Tunnel), five stretches, two Lambdas, two DynamoDB tables, one HTTP API, one Next.js app.

The TypeScript source of truth for every type below is [services/src/shared.ts](services/src/shared.ts). If this file and `shared.ts` disagree, `shared.ts` wins, and the PR that caused the drift fixes this file.

## Data flow

```
EventBridge (every 10 min)
  -> Lambda tick (services/src/tick.ts)
       1. pollWeather(now)   Open-Meteo forecast, 5 stretches     -> events table
       2. pollRoads(now)     Lahaul-Spiti road table, on change    -> events table
       3. queryEvents(last 24 h) -> fuseInputFromEvents() -> FuseInput
       4. fuse(input)        one LLM call: Gemini 3.5 Flash-Lite, Groq on failure -> FuseOutput
       5. verdict(...)       deterministic rules                   -> VerdictResult
       6. putStatus(item)                                          -> status table
       7. maybeAlert(prev, item)  SNS if the verdict got worse

Browser (Next.js on Amplify)
  -> HTTP API Gateway
       GET /route       -> Lambda api (services/src/api.ts) -> newest status item, live route
       GET /replay?t=   -> Lambda api -> newest replay status item with ts <= t

Replay and eval (no AWS needed for eval)
  eval/golden-dec4-6.json (signals) + eval/replay-weather.json
       -> replayInputAt(golden, t) -> fuse -> verdict
       eval:  compare with golden checkpoints, print score   (pnpm eval)
       replay:build:  write one status item per hour, Dec 4-6, under routeId manali-sissu-replay
```

Rules:
- The fuse agent only reads the `FuseInput` it is given and returns `FuseOutput`. It never fetches, scrapes or writes. That keeps it testable offline.
- The verdict is plain code, not the LLM. Same input, same verdict.
- Every timestamp is ISO 8601 with the `+05:30` offset (`toIstIso()` in `shared.ts`). Sort keys compare as strings, so mixing offsets breaks queries.
- Live posts ingestion (police and DDMA posts) is out of scope for the hackathon. Posts enter only through the replay file. Live mode uses weather and the road table.

## Stretches

`STRETCHES` in `shared.ts`, in route order. Coordinates are approximate; S-102 checks them.

| id | name | lat, lon | road it stands for |
|---|---|---|---|
| `manali` | Manali | 32.2396, 77.1887 | Manali town to Palchan |
| `solang` | Solang Nala | 32.3166, 77.1563 | Palchan to Solang Nala |
| `atal-south` | Atal Tunnel South Portal | 32.3638, 77.1332 | Solang Nala to the South Portal via Dhundi |
| `atal-north` | Atal Tunnel North Portal | 32.4392, 77.1641 | The tunnel and the North Portal |
| `sissu` | Sissu | 32.4688515, 77.1323276 | North Portal to Sissu |

Status values: `open`, `4x4_only`, `closed`, `unknown`. UI colours: green, amber, red, grey.
Verdict values: `go`, `go_4x4`, `dont_go`.

## DynamoDB

Both tables are on-demand, created by [infra/lib/stack.ts](infra/lib/stack.ts). Code uses the helpers in [services/src/db.ts](services/src/db.ts).

Route ids: `manali-sissu` (live) and `manali-sissu-replay` (replay of Dec 4-6, status table only).

### `snowline-events`: raw signals

| attribute | type | notes |
|---|---|---|
| `routeId` | S, partition key | `manali-sissu` (replay signals are never stored here; replay reads the golden file directly) |
| `sk` | S, sort key | `${ts}#${source}#${id}`, for example `2026-12-05T10:00:00+05:30#weather#atal-south` |
| `ts` | S | when the signal was observed |
| `source` | S | `weather`, `roads` or `post` |
| `stretchId` | S | weather only |
| `text` | S | roads and post only: the raw text the agent reads |
| `url` | S | where it came from |
| `weather` | M | weather only: `WeatherReading` |

`WeatherReading`: `{ snowfallNext6hCm, snowfallNext24hCm, snowfallPast24hCm, tempC, visibilityM }`.

One extra item holds the road poller's state: `routeId = manali-sissu`, `sk = state#roads`, attributes `hash` and `text`. Its sort key starts with a letter, so time-range queries never return it.

Query pattern: all signals for a route in a time window, `sk BETWEEN from AND to~`.

### `snowline-status`: one item per fuse run

| attribute | type | notes |
|---|---|---|
| `routeId` | S, partition key | |
| `ts` | S, sort key | time of the fuse run (replay: the simulated time) |
| `stretches` | L | 5 `StretchStatus` maps, route order |
| `verdict` | S | `go`, `go_4x4`, `dont_go` |
| `reason` | S | one line |
| `weather` | L | the `FuseInput.weather` this run saw; `/route` reuses it to recompute the verdict for another departure time |
| `model` | S | for example `gemini-3.5-flash-lite`, `groq/llama-3.3-70b` |
| `latencyMs` | N | fuse call time |

Query patterns: newest (`ScanIndexForward=false, Limit=1`), and newest at or before `t` (`ts <= :t`, same options).

## Fuse agent

`fuse(input: FuseInput): Promise<{ output: FuseOutput; model: string; latencyMs: number }>` in `services/src/fuse.ts`.

### Input (`FuseInput`)

```json
{
  "routeId": "manali-sissu-replay",
  "now": "2026-12-05T10:00:00+05:30",
  "stretches": [
    { "id": "manali", "name": "Manali", "lat": 32.2396, "lon": 77.1887 },
    { "id": "solang", "name": "Solang Nala", "lat": 32.3166, "lon": 77.1563 },
    { "id": "atal-south", "name": "Atal Tunnel South Portal", "lat": 32.3638, "lon": 77.1332 },
    { "id": "atal-north", "name": "Atal Tunnel North Portal", "lat": 32.4392, "lon": 77.1641 },
    { "id": "sissu", "name": "Sissu", "lat": 32.4688515, "lon": 77.1323276 }
  ],
  "signals": [
    {
      "ts": "2026-12-04T20:00:00+05:30",
      "source": "post",
      "text": "Traffic jam of nearly 5 km inside Atal Tunnel and on both sides, between the tunnel and Solang Nala. Over 400 vehicles stuck.",
      "url": "https://english.dainikjagranmpcg.com/national/atal-tunnel-rescue-1000-vehicles-evacuated-amid-heavy-snowfall/article-49281"
    },
    {
      "ts": "2026-12-05T10:00:00+05:30",
      "source": "post",
      "text": "NH-3 closed from Manali to Atal Tunnel. Atal Tunnel, Rohtang, Shinku La and Baralacha closed to tourists.",
      "url": "https://www.hindustantimes.com/cities/chandigarh-news/amid-heavy-snowfall-in-himachal-over-200-vehicles-stranded-near-atal-tunnel-evacuated-overnight-101796499986371.html"
    }
  ],
  "weather": [
    { "stretchId": "atal-south", "ts": "2026-12-05T10:00:00+05:30", "snowfallNext6hCm": 7.9, "snowfallNext24hCm": 11.4, "snowfallPast24hCm": 5.7, "tempC": -6.1, "visibilityM": 800 }
  ]
}
```

`signals` holds roads and post signals from the last 24 hours, oldest first. `weather` holds the newest reading per stretch (up to 5).

### Output (`FuseOutput`)

The LLM must return exactly this JSON: all 5 stretches, route order.

```json
{
  "stretches": [
    { "id": "manali", "status": "open", "confidence": 0.7, "reason": "No closure reported in Manali town.", "source": "none", "sourceUrl": null, "lastConfirmed": null },
    { "id": "solang", "status": "closed", "confidence": 0.85, "reason": "NH-3 closed from Manali to Atal Tunnel.", "source": "post", "sourceUrl": "https://www.hindustantimes.com/...", "lastConfirmed": "2026-12-05T10:00:00+05:30" },
    { "id": "atal-south", "status": "closed", "confidence": 0.9, "reason": "Tunnel closed to tourists after a 5 km jam.", "source": "post", "sourceUrl": "https://www.hindustantimes.com/...", "lastConfirmed": "2026-12-05T10:00:00+05:30" },
    { "id": "atal-north", "status": "closed", "confidence": 0.9, "reason": "Tunnel closed to tourists.", "source": "post", "sourceUrl": "https://www.hindustantimes.com/...", "lastConfirmed": "2026-12-05T10:00:00+05:30" },
    { "id": "sissu", "status": "unknown", "confidence": 0.3, "reason": "No report for the Sissu side since last night.", "source": "none", "sourceUrl": null, "lastConfirmed": null }
  ]
}
```

`fuse()` validates the reply. A missing stretch, unknown status or bad JSON becomes `unknown` with confidence 0 for that stretch; it never throws for a bad model reply. It throws only if both Gemini and Groq fail.

## Verdict

`verdict(stretches, weather, departAt): VerdictResult` in `services/src/verdict.ts`. The rules and thresholds are in [specs/S-202.md](specs/S-202.md). Output: `{ "verdict": "dont_go", "reason": "Atal Tunnel South Portal closed: tunnel closed to tourists." }`.

## API contract (frozen)

Base URL: the `ApiUrl` output of the CDK stack. The web app reads it from `NEXT_PUBLIC_API_URL`; when that is empty it uses [services/src/mock.ts](services/src/mock.ts), which follows this contract and is typechecked against it.

CORS: any origin, `GET` only. All bodies are JSON. Errors are `{ "error": "message" }`.

### `GET /route?depart=<ISO>`

`depart` is optional and defaults to now. The verdict is recomputed for `depart` from the newest live status item (the 4 pm rule depends on it). Stretch statuses are not recomputed.

- 200: `RouteResponse`, `mode: "live"`.
- 400: `depart` is not a valid date.
- 503: no status item yet.

### `GET /replay?t=<ISO>`

`t` is required, between `REPLAY_FROM` (2026-12-04T00:00:00+05:30) and `REPLAY_TO` (2026-12-07T00:00:00+05:30). Returns the newest replay status item with `ts <= t`, with `departAt = t`.

- 200: `RouteResponse`, `mode: "replay"`.
- 400: `t` missing, not a date, or outside the window.
- 404: no replay status at or before `t`.

### `RouteResponse` example

```json
{
  "routeId": "manali-sissu-replay",
  "mode": "replay",
  "asOf": "2026-12-04T20:00:00+05:30",
  "departAt": "2026-12-04T20:30:00+05:30",
  "verdict": "dont_go",
  "reason": "5 km jam at Atal Tunnel, vehicles stuck in snow.",
  "stretches": [
    { "id": "manali", "name": "Manali", "lat": 32.2396, "lon": 77.1887, "status": "open", "confidence": 0.8, "reason": "No closure reported.", "source": "weather", "sourceUrl": null, "lastConfirmed": "2026-12-04T20:00:00+05:30" },
    { "id": "solang", "name": "Solang Nala", "lat": 32.3166, "lon": 77.1563, "status": "closed", "confidence": 0.8, "reason": "Jam between the tunnel and Solang Nala.", "source": "post", "sourceUrl": "https://www.etvbharat.com/...", "lastConfirmed": "2026-12-04T20:00:00+05:30" },
    { "id": "atal-south", "name": "Atal Tunnel South Portal", "lat": 32.3638, "lon": 77.1332, "status": "closed", "confidence": 0.9, "reason": "Vehicles stuck near the South Portal.", "source": "post", "sourceUrl": "https://www.etvbharat.com/...", "lastConfirmed": "2026-12-04T20:00:00+05:30" },
    { "id": "atal-north", "name": "Atal Tunnel North Portal", "lat": 32.4392, "lon": 77.1641, "status": "closed", "confidence": 0.9, "reason": "5 km jam inside the tunnel.", "source": "post", "sourceUrl": "https://www.etvbharat.com/...", "lastConfirmed": "2026-12-04T20:00:00+05:30" },
    { "id": "sissu", "name": "Sissu", "lat": 32.4688515, "lon": 77.1323276, "status": "closed", "confidence": 0.6, "reason": "Jam on the Lahaul side of the tunnel.", "source": "post", "sourceUrl": "https://www.etvbharat.com/...", "lastConfirmed": "2026-12-04T20:00:00+05:30" }
  ]
}
```

`stretches` always has 5 entries in route order. `sourceUrl` and `lastConfirmed` may be null.

## Eval

`pnpm eval` runs [services/src/eval/run.ts](services/src/eval/run.ts) against [eval/golden-dec4-6.json](eval/golden-dec4-6.json) and prints `EVAL_SCORE=<0-100>` plus the details in `EvalReport` (`services/src/eval/score.ts`). Scoring is defined in [specs/S-105.md](specs/S-105.md). CI fails if the score is below `EVAL_MIN_SCORE` (0 now, 80 from P2).

## Deploy

- Backend: `GEMINI_API_KEY=... GROQ_API_KEY=... pnpm --filter @snowline/infra deploy` (needs AWS credentials and a one-time `cdk bootstrap`). Region defaults to `ap-south-1`.
- Frontend: Amplify Hosting connected to the GitHub repo, app root `web`, env `NEXT_PUBLIC_API_URL` = the stack's `ApiUrl`.
- Keys live only in the deployer's shell and in Lambda env vars. Never in the repo.
