# Snowline: build plan

> Reference copy from P0. Where this file and the root docs (PRD.md, ARCHITECTURE.md, AGENTS.md, specs/) disagree, the root docs win. Changes made in P0:
> - The fuse agent is one LLM call over REST (Gemini, Groq backup), not Strands Agents. It needs no tools because its input is handed to it.
> - One scheduled Lambda `tick` polls weather and roads, runs fuse and the verdict, stores status and sends alerts. One more Lambda serves the API. No separate poller, ingest or fuse Lambdas.
> - The verdict is plain code (S-202). The LLM only sets stretch statuses.
> - Live posts ingestion is cut (no spec covered it). Posts enter only through the replay file.
> - Replay reads the golden file directly instead of loading it into the events table. `replay:build` (S-203) writes replay status items for `/replay`.
> - Eval gate: an absolute floor `EVAL_MIN_SCORE` (0 now, 80 from P2) instead of "no more than 2 points below main", which needs a second LLM run per PR and is noisy.
> - "Diff stays inside the spec's files" is a PR checklist item, not a CI check. CI checks that the PR title names a task id.
> - Amazon Location: the API key is created by hand in the console; the route line is drawn straight between the 5 stretch points.

Window: Dec 17, 8:00 AM IST to Dec 20, 11:59 PM IST. Submit by Dec 20, 8:00 PM (4h buffer).
Demo: Manali to Atal Tunnel to Sissu. Replay of the Dec 4-6 jam, plus live mode.

## What it does (one screen)
1. Pick route and departure time.
2. Verdict: Go / Go with 4x4 / Don't go, with a one-line reason.
3. Stretch strip: Manali, Solang, Atal South Portal, North Portal, Sissu. Each coloured, with confidence, source and "last confirmed" time.
4. Replay slider: drag through Dec 4-6, watch the verdict flip before the jam.
5. "I'm stuck" mode: nearest shelter, police and DDMA numbers, fuel and cold-safety steps, share-location SMS.

## Architecture (AWS, $0 AI)
| Piece | Job |
|---|---|
| EventBridge, every 10 min | Starts the pollers |
| Lambda poll-weather | Open-Meteo snowfall, temp, visibility per stretch |
| Lambda poll-roads | Scrapes the Lahaul-Spiti table, stores changes with a time |
| Lambda ingest-posts | Admin and police posts (replay file in demo) |
| DynamoDB events | Raw signals: source, time, stretch |
| Lambda fuse (Strands Agents + Gemini 3.5 Flash-Lite free tier, Groq backup) | Signals to status + confidence + reason per stretch, then verdict |
| DynamoDB status | Latest per stretch, with history for replay |
| API Gateway + Lambda | GET /route, GET /replay?t= |
| Amazon Location | Map and route line |
| SNS | "Your route just turned red" alert |
| Amplify | Next.js frontend |

Rule: the agent only reads stored signals and writes status. It never scrapes. That keeps it testable.

## Phases
| Phase | When (IST) | Done when |
|---|---|---|
| P0 Prep | Tonight | Specs, AGENTS.md, rubric, golden replay file. No app code |
| P1 Spine | Dec 17 | Repo, CI, pollers write to DynamoDB, replay loader, eval harness runs (even scoring 0) |
| P2 Brain | Dec 18 | fuse agent outputs status per stretch, replay eval >= 80% |
| P3 Face | Dec 19 | UI, map, replay slider, stuck mode, SNS alert |
| P4 Ship | Dec 20 | Amplify deploy, README, 2-min demo video, submit |

## Task specs (one per PR)
Each spec: id, goal, files it may touch, acceptance criteria, out of scope.

| ID | Lane | Task |
|---|---|---|
| S-101 | infra | Repo scaffold, CDK/SAM stack, CI workflow |
| S-102 | data | poll-weather for 5 stretch coordinates |
| S-103 | data | poll-roads scraper with change detection |
| S-104 | data | Replay loader: golden file into events |
| S-105 | eval | Eval harness: score fuse output vs golden timeline |
| S-201 | agent | fuse agent: prompt, tools, output schema |
| S-202 | agent | Verdict rules (thresholds, 4x4 logic, 4 pm cutoff) |
| S-203 | api | /route and /replay endpoints |
| S-301 | ui | Route card + stretch strip |
| S-302 | ui | Map with Amazon Location |
| S-303 | ui | Replay slider |
| S-304 | ui | Stuck mode |
| S-305 | alerts | SNS route alert |
| S-401 | ship | Deploy, README, demo script |

Lanes run in parallel: data, agent, UI each get a T3 Code thread, branch + PR. You merge.

Models (Claude Pro at ~50%, no reset before the hackathon):
- No Astra 6.3 (too costly).
- No Luna.
- Build: GPT-6.2-Sol for every spec. Effort per task: low for scaffold, README, PR template, copy; medium for pollers, API, UI pieces; high for the fuse agent, verdict rules and eval harness.
- Free spare lane: OpenCode Big Pickle, only for throwaway or low-risk tasks.
- Sol fails the same spec twice: rewrite the spec tighter first, then retry once on GPT-6.2-Astra low.
- Review: Opus, run by you, on each PR before merge. Feed it the spec + rubric + CI eval score, not the whole repo.
- Specs and the golden file tonight: written outside Claude so Opus budget is saved for review.

## The benchmark (your Greptile)
Golden file: eval/golden-dec4-6.json. About 15 timestamped checkpoints from the news timeline, each with expected status per stretch and expected verdict. Example: Dec 5 10:00, NH-3 Manali-Atal = Closed, verdict = Don't go.

CI prints on every PR:
- Status accuracy per stretch vs golden
- Verdict accuracy
- Early warning: hours before the first official closure that the verdict went red
- fuse p95 latency

### Gate
Blocking:
- Typecheck, lint, unit tests
- Eval score can't drop more than 2 points vs main; from P2 on, must be >= 80%
- PR names a task id; diff stays inside that spec's files

Advisory (comments, never blocks):
- AI review against the rubric (CodeRabbit, free for public repos as far as I know, check; or a T3 Code reviewer thread)
- UI PRs need a screenshot

### Rubric
1. Meets every acceptance criterion in the spec?
2. Adds anything the spec didn't ask for, or is there a simpler way? Reject or simplify.
3. Tests or eval cases for new behaviour?
4. Hardcoded secrets, keys or URLs that should be config?
5. Under about 400 changed lines? Else split.

Escape hatch: on Dec 20, hotfix/ branches skip the advisory review. Tests and eval still must pass.

## Tonight (P0)
- [ ] Golden replay file from the news timeline
- [ ] AGENTS.md: stack, layout, do it the simple way if one exists, one spec per PR, no co-author lines, never push to main
- [ ] 14 specs as markdown in specs/
- [ ] PR template with task id + checklist
- [ ] Fix Builder Center student verification

## Docs (each is its own file at the repo root unless a folder is shown; all written tonight except DEMO.md)
| File | What's in it |
|---|---|
| PRD.md | One page: the user, the moment (Dec 5 jam), the demo scene, in scope, out of scope |
| AGENTS.md | Rules (simple way first, one spec per PR, no co-author, never push to main), stack, folder layout, commands to run tests and eval |
| ARCHITECTURE.md | Data flow, DynamoDB schemas, the fuse agent's input and output JSON |
| specs/S-xxx.md | 14 task specs: goal, files allowed, acceptance criteria, out of scope, owner, model + effort |
| eval/golden-dec4-6.json | The benchmark: ~15 timestamped checkpoints with expected status per stretch and verdict |
| .github/pull_request_template.md | Task id, what changed, eval score, screenshot (UI), checklist |
| DEMO.md | 2-min video script (written Dec 19) |

## Team of two
| Person | Owns | Specs |
|---|---|---|
| Shubham | Data, agent, eval | S-102 to S-105, S-201, S-202, S-203 |
| Teammate | Infra, UI, alerts, ship | S-101, S-301 to S-305, S-401 |

Contracts first: ARCHITECTURE.md fixes the API JSON tonight, so UI builds against a mock while the backend is built.

## Who's on what (GitHub Issues, nothing else)
- Tonight: one issue per spec, titled `S-xxx: task`, body links specs/S-xxx.md.
- Claim = assign yourself before starting. No assignee = free. Assigned = hands off.
- Open a draft PR within 30 min of starting, body says `Closes #N`. Merge closes the issue.
- One task in progress per person at a time.
- Stuck or dropping it: unassign and comment why.
- Whole board: the repo's Issues tab, filter by assignee.

## Pipeline (per task)
1. Owner opens a T3 Code thread on GPT-6.2-Sol (effort from the spec), pastes the spec.
2. Agent works on branch `s-xxx-short-name`, opens a PR.
3. CI runs typecheck, lint, tests, replay eval and posts the score.
4. Review: the other person reads it against the rubric. Shubham runs Opus on agent, eval and API PRs only, to save Claude.
5. Owner merges after CI is green and one review. Never push to main.

## Rhythm (IST)
- 9:00 AM: 10-min sync. Pick today's specs.
- 2:00 PM: integration check on main, demo path runs end to end?
- 9:00 PM: 10-min sync. Cut anything at risk.
- Dec 20, 4:00 PM: feature freeze. Only hotfix/ branches after.
