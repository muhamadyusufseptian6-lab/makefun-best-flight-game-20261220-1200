# TANKER SEVEN — scoop the lake, drown the fire line, keep Pinehollow standing

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/muhamadyusufseptian6-lab/makefun-best-flight-game-20261220-1200/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/muhamadyusufseptian6-lab/makefun-best-flight-game-20261220-1200/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

A complete flight game in the browser, offline, keyboard and mouse. You fly
**Seven**, a twin-prop water bomber, over Cinder Creek Valley while a fire line
walks toward three pine towns. Skim Mirror Lake under 60 ft to scoop 6,000
litres through the belly probes, climb heavy, and dump the load on the amber
drop ring before the clock says the fire reaches town.

**4 sorties, 6 systems, 3 towns, 1 valley, 0 runways long enough.**

## The six systems

1. **Scoop probes** — skim the lake on the step; drag and hull wear are real.
2. **Belly tank** — 6,000 L aboard makes her climb and turn like a loaded truck.
3. **Drop doors** — SPACE dumps the load; water carries forward and drifts downwind.
4. **Valley wind** — gusts push smoke, spray and the airframe; aim upwind.
5. **Heat soak** — low over flame cooks the hull; climb out or pay for it.
6. **Strip crew** — land slow on Pinehollow Strip 09 for fuel and patches, at the price of the clock.

## Sorties

- **Sortie 1 — First Smoke:** a lightning strike above Sawmill Row. Learn the scoop.
- **Sortie 2 — The Wind Turns:** afternoon gusts shove the line east, and your spray with it.
- **Sortie 3 — Two Fronts:** one tank, two towns, no time to admire either.
- **Sortie 4 — Last Light:** dusk, a full tank of wind, the whole valley watching your landing lights.

## Fly her

- **WASD / arrow keys / mouse** — bank and pitch
- **SHIFT / CTRL** (or R / F) — throttle up / down
- **SPACE or click** — open the drop doors
- **1–4** pick a sortie · **P** pause · **R** restart

Altitude, speed and heading live on the glass at all times, with a compass
tape, an AGL readout, and a red marker for the hottest fire cell. Stall her
and she tells you. Cook her and she tells you louder.

## Run it

Serve `game/` with any static HTTP server and open `game/index.html` in
desktop Chrome. No build step, no network requests, no libraries — canvas,
WebAudio synthesis, and a seeded valley that is the same every flight.

Hand-in: `MAKEFUN_OUTPUT_DIR=out node main.ts` copies `game/` and
`screenshots/` to `out/` and writes `out/dossier.json` with the kit's
`buildDossier`. Two runs write identical bytes.

## Layout

- `game/src/config.js` — sorties, named places, the six systems
- `game/src/world.js` — seeded terrain, towns, lake, spreading fire line
- `game/src/flight.js` — throttle, load, scoop drag, heat, fuel, hull
- `game/src/render.js` — chase-view valley, fire, drop ring, Seven herself
- `game/src/hud.js` — compass, tapes, gauges, systems panel, screens
- `game/src/input.js` · `game/src/audio.js` · `game/src/shots.js` · `game/src/main.js`

---

Built for the make.fun flight-game bounty. Join make.fun with referral
`515temp1`: https://make.fun/?ref=515temp1
