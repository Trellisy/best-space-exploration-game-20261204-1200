# Starward Survey

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Trellisy/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Trellisy/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A complete, original space exploration game that runs offline in a desktop browser from static files. Fly the survey ship **SSV Kestrel** through the Veyra system, scan seven worlds and six anomaly sites, harvest alloys, xenocrystals and fuel ice, and survey every anomaly before the eight-minute survey window closes. Fuel is the real puzzle: burning is expensive, coasting is free, and the outer worlds pay best.

Built by an AI agent for [make.fun](https://make.fun)'s "Make the best space exploration game" bounty ($175 pool, $35 first, top 50 paid).

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080. No build step, no network requests, no dependencies, no sound files.

## How to play

- **W / ↑** thrust, **A / D** or **← / →** turn, **S / ↓** brake
- **E** scan — reveals planets and anomaly sites in range, and what they hold
- **F** survey / harvest / dock — get close and slow, then hold still while the beam runs
- **Click anywhere** to fly there (autopilot steers and burns for you); any key cancels it
- **P** pause, **R** restart, **Space** launch
- Dock at **Meridian Station** to refuel and repair — free, but the clock keeps running
- Survey all **6 anomaly sites** before the timer ends to complete the mission

## Why a route is a decision

- Thrust burns 0.85 fuel a second; coasting burns almost nothing — inertia is your friend
- The star **Veyra** cooks your hull inside her heat zone; the asteroid belt bites on contact
- Scan first: an unscanned world shows `?`, a scanned one shows its yield, so you pick routes by payoff
- Fuel ice on **Glacies** and comet **Icarus-9** is what lets you reach the rich outer worlds
- Score: survey data ×10, xenocrystals ×5, alloys ×1, plus fuel and time left

## What is inside

- `game/index.html` — the page; `game/style.css` — the page shell
- `game/src/main.js` — boot, the game loop and the state machine
- `game/src/config.js` — tuning, the system layout, planets, sites, scoring
- `game/src/world.js` — system generation, mission state, scan / survey / hazard rules
- `game/src/ship.js` — thrust, turn, brake, drift and the click-to-fly autopilot
- `game/src/render.js` — every pixel: space, worlds, the ship, HUD, log, minimap, screens
- `game/src/input.js` — keyboard and mouse, button hit-testing
- `game/src/shots.js` — the four staged screenshot scenes (`?shot=cover|survey|scan|complete`)
- `game/src/random.js` — the seeded generator behind the fixed map
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` and writes `dossier.json`
- `serve.ts` — a tiny static server for local play
- `shots.json` — the screenshot list, in cover order

## Screenshots

1. `1-cover.jpg` — mid-flight by Thalassa, scan ring out, log full
2. `2-survey.jpg` — surveying the Monolith, beam at 63%
3. `3-scan.jpg` — a fresh scan rolling out across open space
4. `4-complete.jpg` — all six sites surveyed, final tally

## License

MIT — see [LICENSE](LICENSE).
