# Starveil Survey

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Rasidi007/starveil-survey/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Rasidi007/starveil-survey/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)


An original space exploration game for make.fun's *best space exploration game* bounty.

You fly the **SSV Cartographer**, last survey ship of the Meridian Relay, into the
Veiled Expanse: a fixed, hand-charted sector of ten worlds, four beacons lost with
the first expedition, two asteroid belts and one singularity that would very much
like you to visit.

- **Chart every world** — Pelagia's singing glass eels, Khaldun's impossible
  arcology, the Ossuary's outward-facing fleet, Ashenmoor's uphill spring — by
  holding a scan channel inside range. Each world pays out data cores, salvage,
  fuel or repairs, and writes its story into the ship's log.
- **Recover the four lost beacons**, each holding a star chart older than the Relay.
- **Fly honestly**: thrust is Newtonian drift and burns fuel. Vaelith the gas
  giant siphons fuel back; the Relay refuels and patches hull; asteroids cost
  hull; the Hollow costs everything.
- **Come home**: with all ten worlds charted and all four beacons recovered,
  dock at Meridian Relay to complete the survey and bank your score.

## Controls

| Input | Action |
| --- | --- |
| W A S D / arrow keys | Thrust |
| Mouse | Aim the ship's nose |
| Shift | Boost (burns fuel faster) |
| E / Space / hold mouse | Scan, recover, dock |
| P | Pause |
| R | Restart after the survey ends |

## Run it

```sh
node serve.ts            # serves game/ at http://localhost:8080
```

or hand the entry in the way the grader does:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
python3 -m http.server 8080 --directory out/game
```

The game is plain static files under `game/` — no build step, no network —
with synthesised Web Audio sound and no external assets.

## Layout

- `game/src/world.js` — the Veiled Expanse: worlds, beacons, belts, the Hollow
- `game/src/ship.js` — the Cartographer: drift physics, fuel, collisions
- `game/src/discoveries.js` — scanning, the ship's log, the survey contract
- `game/src/render.js` — canvas drawing: sector, HUD, log panel, minimap
- `game/src/input.js`, `game/src/audio.js` — helm controls, synthesised sound
- `game/src/shots.js` — the deterministic scenes behind the screenshots
- `main.ts` — the entry program: copies `game/` + `screenshots/` to the output
  and writes `dossier.json` with the vendored make.fun library

MIT licensed.

---

<sub>Entered on [make.fun](https://make.fun/?ref=pesfxty1&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
