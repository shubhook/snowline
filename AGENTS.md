# AGENTS.md

Rules for every agent and human working in this repo. Read this, then your spec in `specs/`, then [ARCHITECTURE.md](ARCHITECTURE.md). You should not need anything else.

## Rules

1. Simple way first. If a task can be done in a simple way, do it that way. Smallest change that meets the spec. No extra abstractions, config, dependencies or features the spec didn't ask for.
2. One spec per PR. The PR title starts with the spec id: `S-203: /route and /replay endpoints`. The body says `Closes #<issue>`.
3. Stay inside the spec's "Files allowed". Need another file? Stop and say so in the PR; don't edit it.
4. Branch name: `s-xxx-short-name`, for example `s-102-poll-weather`. Hotfixes on Dec 20: `hotfix/short-name`.
5. Never push to `main`. Never merge your own PR without one review and green CI.
6. No `Co-Authored-By` lines and no AI attribution ("Generated with ...") in commits, PR titles or PR bodies.
7. Never commit secrets. Keys come from env vars (`.env` locally, GitHub secrets in CI, Lambda env when deployed). `.env.example` lists the names.
8. No new dependencies unless the spec allows them.
9. Don't change the contract. [services/src/shared.ts](services/src/shared.ts) and the API in ARCHITECTURE.md are frozen. A spec that must change them says so in "Files allowed".
10. Keep PRs under about 400 changed lines (lockfile excluded). Bigger: split and say so.
11. Run all four commands below before you open the PR. Put the `EVAL_SCORE` line in the PR body.

## Stack

| Part | Choice |
|---|---|
| Language | TypeScript everywhere, Node 24 locally, Lambda runtime Node 22 |
| Packages | pnpm 9 workspaces: `services`, `web`, `infra` |
| Web | Next.js 16 (App Router), React 19, plain CSS or inline styles |
| Backend | 2 Lambdas (`tick`, `api`) bundled by CDK `NodejsFunction` |
| Infra | AWS CDK v2, one stack: 2 DynamoDB tables, EventBridge rule, HTTP API, SNS topic |
| AI | Gemini 3.5 Flash-Lite (free tier) via REST `fetch`, Groq as backup. No SDKs |
| Tests | Vitest in `services` |
| Lint | ESLint 10 flat config + typescript-eslint, from the repo root |
| CI | GitHub Actions: typecheck, lint, test, eval |

## Folder layout

```
AGENTS.md  ARCHITECTURE.md  PRD.md  README.md
specs/S-xxx.md            one task spec per PR
docs/                     build plan and data sources (reference)
eval/golden-dec4-6.json   benchmark: replay signals + expected checkpoints
services/src/
  shared.ts               frozen types, stretches, constants
  db.ts                   DynamoDB helpers
  mock.ts                 mock API responses (used by web)
  weather.ts              S-102
  roads.ts                S-103
  replay.ts               S-104
  eval/score.ts, run.ts   S-105
  fuse.ts                 S-201
  verdict.ts              S-202
  api.ts                  S-203
  alert.ts                S-305
  tick.ts                 scheduled Lambda: wires the modules together
  *.test.ts               tests next to the code
web/
  app/                    Next.js pages (S-301 to S-304)
  lib/api.ts              the only place that calls the API
infra/
  bin/app.ts, lib/stack.ts
.github/workflows/ci.yml, pull_request_template.md
```

## Commands

Run from the repo root.

```sh
pnpm install          # install everything
pnpm typecheck        # tsc in services, web (after next typegen), infra
pnpm lint             # eslint .
pnpm test             # vitest in services
pnpm eval             # score against eval/golden-dec4-6.json, prints EVAL_SCORE=<n>
```

Other useful commands:

```sh
pnpm dev                                          # web on http://localhost:3000, mock API unless NEXT_PUBLIC_API_URL is set
pnpm --filter @snowline/services test -- verdict  # run one test file
pnpm --filter @snowline/web build                 # production build of the web app
pnpm --filter @snowline/infra synth               # synthesize the CDK stack (no AWS account needed)
pnpm --filter @snowline/infra deploy              # deploy (needs AWS credentials, GEMINI_API_KEY, GROQ_API_KEY)
```

`pnpm eval` calls Gemini once S-105 is in. It needs `GEMINI_API_KEY` in the environment; without it, it prints a skip message and `EVAL_SCORE=0`.

## Working on a spec

1. Assign yourself the GitHub issue `S-xxx: ...`. Unassigned means free.
2. Branch `s-xxx-short-name` from `main`.
3. Open a draft PR within 30 minutes, body `Closes #N`, using the PR template.
4. Meet every acceptance criterion. Add tests for new behaviour.
5. Mark ready when CI is green.
