# SUN-DIVER — PERIHELION BANK

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Junior-Coding-ID/sun-diver/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Junior-Coding-ID/sun-diver/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

**12 ORBITS · 6 HAZARDS · GRAZE ×8**

You are a comet orbiting a star. One rule, learned in ten seconds:
**HOLD to dive, RELEASE to bank.**

## The bank is the game

Diving into the hot zone earns shards — inner shards pay **100 × GRAZE**
(up to 800 each), outer shards pay 25 flat. But every point you earn lands
in **UNBANKED**, and UNBANKED burns the moment anything hits you. The only
way points become safe is to cross the green **BANK RING** (220 px) outward:
then UNBANKED locks into **SECURED**, and SECURED is your final score.

Graze climbs +1 every 0.25 s you spend in the hot zone, up to ×8 — and it
only resets when you die. Banking never resets it. So the whole game is one
push-your-luck question, asked every few seconds: *dive once more for
800-point shards, or bank what you have?*

Every wave also demands at least one positive bank. Miss the quota and your
UNBANKED burns, SECURED is fined 500, and the next wave surges with extra
hazards. A missed quota never costs a life — only collisions do.

## How to play

- **HOLD Space / mouse / touch** — dive toward the star (80 px/s, never
  below 92 px: diving alone can never touch the star).
- **RELEASE** — climb back out (125 px/s). Cross the green ring to bank.
- **R** — instant restart, from anywhere. **Enter / click** — start.
  **M** — mute. **P** — pause.
- The craft auto-orbits at 1.0 rad/s. Your only steering is radial: time
  your dives so you are at a safe radius when a hazard crosses your angle.

## The twelve orbits

| Wave | Name | What changes |
|---|---|---|
| 01 | DRIFT | Outer rocks only — the gentle intro |
| 02 | INNER RING | Shards crowd the hot zone |
| 03 | BELT | A rotating rock belt with a gap |
| 04 | SHARD STREAM | Dense inner shard stream + rocks |
| 05 | CROSSFIRE | Cross comets + rocks |
| 06 | COMET WAKE | Comets + belt |
| 07 | FLARE | Flare jets (0.5 s telegraph, then fire) + rocks + comets |
| 08 | DOUBLE BELT | Two belts spinning opposite ways |
| 09 | SOLAR WIND | Gale bands shove you — a shove can push you into the star |
| 10 | SHADOW PASS | Gravity motes pull you in + belt |
| 11 | CORONA | Flare + gale + comets |
| 12 | ECLIPSE | Everything, hazards 1.25× faster, dense shards |

24 seconds per wave; 12 waves per run. Deaths are always named on the
game-over screen ("HIT BY FLARE JET — WAVE 07", "TOUCHED THE STAR — WAVE 09")
with your final score, shards, banks and best graze.

## Six hazards

- **Drift Rock** — asteroid on a fixed ring, slow angular drift.
- **Belt** — a rotating ring of stones with a 60–90° gap to thread.
- **Flare Jet** — 0.5 s orange telegraph pulse, then 0.8 s of live fire
  along one radial spoke (r 88–260).
- **Cross Comet** — fast diagonal crosser (200–320 px/s) with a bright trail.
- **Gale Wind** — visible annular streaks that shove you 60 px/s; not
  lethal by itself, but it can shove you into the star or a rock.
- **Gravity Mote** — a dark orb pulling you 40 px/s inside 90 px; lethal
  on contact.

## Determinism

Everything is seeded (`mulberry32`, seed `20261202`): wave layouts, shard
fields and hazard motion are pure functions of wave, cycle and frame number.
No wall-clock, no unseeded randomness. The same inputs always replay the
same run — two builds write byte-identical dossiers.

## Tech

- Static files only: `game/index.html` + ES modules under `game/src/`,
  no network requests, no libraries, no build step.
- Canvas 2D world + DOM HUD (SECURED / UNBANKED / GRAZE / lives / wave).
- Procedural WebAudio: shard blips rise in pitch with graze, bank chimes,
  flare warnings, death thuds.
- `node main.ts` copies `game/` + `screenshots/` to the output directory
  and writes `dossier.json` via `buildDossier` from `vendor/makefun-game.ts`.
- `node serve.ts` serves the game at http://localhost:8080 for play-testing.
- `node shots.mjs` captures the four screenshots from the game's own
  deterministic pose hook; `node --test tests/` runs the unit harness and
  `node tests/playtest.mjs` the headless browser play-test.

## License

MIT — see [LICENSE](LICENSE).
