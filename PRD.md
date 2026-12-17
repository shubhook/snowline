# Snowline: PRD

Go / no-go and stuck-in-snow copilot for one hill road: Manali to Sissu via Atal Tunnel.
AWS Winter hackathon (WeMakeDevs), Dec 17-20, 2026. Submit by Dec 20, 8:00 PM IST.

## The user

A tourist in Manali with a car, often a hatchback or sedan, planning a day trip to Sissu or Lahaul in winter. They check Instagram reels, a hotel owner, maybe the police Facebook page. Nobody gives them one answer for "should I drive up today, and until when".

## The moment

Friday, Dec 4, 2026. Snow was forecast for Manali, Solang and Sissu. Cars drove up anyway. By about 4 pm, vehicles were skidding near Dhundi and the South Portal. By 8 pm a 5 km jam stood inside and on both sides of the tunnel, with 400+ vehicles stuck. Tourists spent the night in their cars. Police and BRO evacuated vehicles through the night and all of Saturday; outlets report 200 to 1,000+ vehicles brought out. The tunnel then closed to tourists for 48 hours.

Every signal was public before the jam: the IMD forecast, Open-Meteo snowfall, police posts restricting 2WD cars. No one put them together into "don't go".

## What Snowline does (one screen)

1. Pick the route and a departure time.
2. Verdict: Go / Go with 4x4 / Don't go, with a one-line reason.
3. Stretch strip: Manali, Solang Nala, Atal South Portal, North Portal, Sissu. Each coloured, with confidence, source and "last confirmed" time.
4. Replay slider: drag through Dec 4-6 and watch the verdict turn red before the jam.
5. "I'm stuck" mode: nearest shelter, police and DDMA numbers, fuel and cold-safety steps, a share-location SMS.
6. Alert: "Your route just turned red" via SNS.

## Demo scene (2 minutes)

1. Open Snowline in replay mode at Dec 4, 7:00 AM. Verdict: Go with 4x4, snow forecast.
2. Drag to 1:00 PM. Verdict flips to Don't go, about 3 hours before the first reported stop at 4 pm. The stretch strip shows why.
3. Drag to 8:00 PM. Solang, both portals and Sissu are red, with the police post as the source.
4. Tap "I'm stuck": shelter, numbers, cold-safety steps, share location.
5. Drag to Dec 5, 4:15 PM: Solang turns green again (tourists allowed up to Solang Nala) while the tunnel stays red.
6. Switch to live mode: today's real status from Open-Meteo and the Lahaul-Spiti road table.
7. Show the CI eval score on the golden timeline.

## In scope

- One route, five fixed stretches.
- Live: Open-Meteo weather and the Lahaul-Spiti road status table, polled every 10 minutes.
- Replay: Dec 4-6 from the golden file, scored by the eval harness in CI.
- Fuse agent: LLM turns signals into a status per stretch. Verdict: plain code rules.
- Web app, map, replay slider, stuck mode, SNS alert, Amplify deploy.

## Out of scope

- Other routes, user-drawn routes, turn-by-turn navigation.
- Live scraping of Facebook, X or Instagram posts. Posts enter only via the replay file.
- User accounts, login, saved trips, payments.
- Native mobile apps, offline mode, push notifications beyond SNS.
- Crowd reports from users.
- Paid AI. Gemini free tier, Groq as backup.
