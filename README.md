# Snowline

Snowline helps winter drivers decide whether and when to drive from Manali to Sissu via Atal Tunnel.
It gives a departure-time verdict, shows the evidence for each of five stretches, and replays the December 4–6 snowstorm.

**Live app:** [main.d1ma25m250b1m5.amplifyapp.com](https://main.d1ma25m250b1m5.amplifyapp.com)

## December 4, 2026

Snow was in the forecast as drivers headed toward Atal Tunnel.
By about 4 pm, vehicles were skidding near Dhundi and the South Portal.
By 8 pm, a 5 km jam had left more than 400 vehicles stuck. [Read the story and demo scene](PRD.md).

## Screenshot

![Snowline replay for December 4, 8 pm, with a Don't go verdict and the route map](docs/screenshot.png)

## How it works

Pick a departure time to see Go, Go with 4x4, or Don’t go. Each stretch shows its status, confidence, source, and last confirmation time. The replay slider shows how these changed during the storm. Stuck mode (S-304) shows nearby shelter, police and DDMA contacts, fuel and cold-safety steps, and a share-location SMS.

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

AWS services used are EventBridge, Lambda, DynamoDB, API Gateway, SNS, Amplify Hosting, and Amazon Location Service for the map. The fuse agent uses Gemini 3.5 Flash-Lite with Groq as a fallback. Deterministic rules produce the final verdict. [Architecture and API contract](ARCHITECTURE.md)

To receive demo alerts after deployment, subscribe and confirm the email.

```sh
aws sns subscribe --topic-arn "$ALERT_TOPIC_ARN" --protocol email --notification-endpoint you@example.com
```

Use the deployed stack’s `AlertTopicArn` as `ALERT_TOPIC_ARN`.

## Eval

The harness compares predictions to the [golden timeline](eval/golden-dec4-6.json). The score weights stretch-status accuracy and route-verdict accuracy equally.

| Metric | Latest result | What it measures |
| --- | --- | --- |
| `EVAL_SCORE` | 81 | Combined score out of 100 |
| Status accuracy | 68.75% | Share of checkpoint/stretch pairs with the expected status |
| Verdict accuracy | 93.75% | Share of checkpoints with the expected verdict |
| Early-warning hours | 0 | Time from the first predicted Don’t go to the first official closure in the golden file |

These figures are from a local `pnpm eval` run on December 20, 2026 with `gemini-3.5-flash-lite`. Scores vary between runs, and four runs that day scored between 79 and 83. The first predicted Don't go came at 4 pm on December 4, the same time as the first official closure, so this run gave no early warning. The harness skips scoring without `GEMINI_API_KEY` or `GROQ_API_KEY`.

## Run locally

From the repo root with Node.js 24 and pnpm 9 installed:

```sh
pnpm install
pnpm dev
```

Open [localhost:3000](http://localhost:3000). Live and replay views use mock data by default. Set `NEXT_PUBLIC_API_URL` to a deployed API URL before starting the app to use real data.

```sh
pnpm --filter @snowline/web build
pnpm typecheck
pnpm lint
pnpm test
pnpm eval
```

## Team

Snowline was built for the WeMakeDevs AWS Winter hackathon. The two-person team split the work between data, backend and eval, and infrastructure, web, alerts and delivery. [Team responsibilities](docs/build-plan.md#team-of-two)

## Data sources

- [Open-Meteo](https://open-meteo.com/) for live weather and historical replay weather.
- [Lahaul-Spiti district road status](https://hplahaulspiti.nic.in/road-status/) for live road reports.
- [Himachal Pradesh Police](https://www.facebook.com/himachalpradeshpolice/), [DDMA Kullu](https://www.facebook.com/ddmakullu/posts/traffic-advisory-atal-tunnelas-per-the-information-received-light-snowfall-has-s/1477138821269154/), and [news coverage](docs/data-sources.md) for replay context.

**Licence:** [MIT](LICENSE)
