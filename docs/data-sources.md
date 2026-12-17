# Snowline: data sources (checked 2026-12-16, IST)

## 1. Weather (live and history): Open-Meteo, free, no key
- Forecast: https://api.open-meteo.com/v1/forecast?latitude=32.39&longitude=77.15&hourly=snowfall,temperature_2m,visibility&daily=snowfall_sum&timezone=Asia/Kolkata
- History: https://archive-api.open-meteo.com/v1/archive?latitude=32.39&longitude=77.15&start_date=2026-12-04&end_date=2026-12-06&daily=snowfall_sum&timezone=Asia/Kolkata
- Tested. Grid point near Atal Tunnel (3,904 m): Dec 4 = 20.8 cm, Dec 5 = 12.2 cm, Dec 6 = 0.3 cm snowfall.

## 2. Official road status: Lahaul-Spiti district site
- https://hplahaulspiti.nic.in/road-status/
- Plain HTML table, 4 corridors. On Dec 16: Delhi to Manali Open, Manali to Keylong Open, Keylong to Kaza Closed, Keylong to Leh Open.
- No timestamp on the page. Coarse, but official. Poll it and record when it changes.

## 3. Admin and police posts (the text the agent parses)
- DDMA Kullu (Facebook): "North Portal of Atal Tunnel is blocked by snowfall. Hence all vehicles shall be stopped at South portal till it's clearance." https://www.facebook.com/ddmakullu/posts/traffic-advisory-atal-tunnelas-per-the-information-received-light-snowfall-has-s/1477138821269154/
- HP Police road status posts (Facebook): https://www.facebook.com/himachalpradeshpolice/
- X: @TTRHimachal (HP Traffic, Tourist & Railways Police), @HPSDMA
- X search needs a browser sign-in from this side. Not pulled yet.

## 4. Replay corpus for the Dec 4-6 jam (news, with times)
| When (IST) | What | Source |
|---|---|---|
| Dec 4, late night | Hundreds stranded inside and around Atal Tunnel | Facebook / chdlife |
| Dec 5 | 60 cm at Rohtang, 45 cm Gramphu, ~30 cm around the tunnel. NH-3 closed Manali to Atal Tunnel. NH-305 Larji to Jalori 4x4 only. Atal Tunnel, Rohtang, Shinku La, Baralacha closed to tourists. 200+ evacuated overnight | https://www.hindustantimes.com/cities/chandigarh-news/amid-heavy-snowfall-in-himachal-over-200-vehicles-stranded-near-atal-tunnel-evacuated-overnight-101796499986371.html |
| Dec 5 | Tunnel reopened, 100-150 still stuck, ~5 km jam both sides | https://www.etvbharat.com/en/state/over-400-vehicles-stranded-near-atal-tunnel-in-himachal-more-than-200-rescued-around-150-vehicles-still-stuck-near-rohtang-enn26120502506 |
| Dec 5-6 | ~800 vehicles rescued after a 30-hour operation | Instagram DgmiScBi1x0 |
| Dec 10, 11:56 | Ban beyond Gulaba toward Rohtang. Atal Tunnel 4x4 only, till 4 pm, for 3 days. Lahaul entry needs hotel booking slip | https://indianexpress.com/article/india/manali-travel-advisory-atal-tunnel-4pm-limit-rohtang-pass-ban-lahaul-rules-10999414/ |
| Dec 13 | 212 roads closed in HP, 152 in Lahaul-Spiti | Facebook / VoccalHimachal |
| Dec 4 | Blog round-up, 1000+ vehicles, BRO ops, 4x4 rules | https://awarabanjara.in/postcards/manali-atal-tunnel-snowfall-traffic-update-december-4-2026 |

## Verdict
Enough to build. No public API for road status, so:
- Live: poll the Lahaul-Spiti page + Open-Meteo + admin/police posts. The agent turns posts into a status per stretch with time and confidence.
- Demo: replay Dec 4-6 from the table above, matched against Open-Meteo's real snowfall for those days.
