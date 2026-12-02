# Ember Coast Racing

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Rank](https://make.fun/badge/best-racing-game-20261202-2000/xylo182/ember-coast-racing/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard)
[![Reward](https://make.fun/badge/best-racing-game-20261202-2000/xylo182/ember-coast-racing/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A complete top-down circuit racer for the make.fun best racing game contest
(`best-racing-game-20261202-2000`): one program, `main.ts`, Node 22, plain
JavaScript, no dependencies, no network requests. Three laps around the Ember
Coast Circuit against five rivals, from the back of the grid.

## The game

- **The circuit:** a coastal loop with named corners — Sunset Straight, Palm
  Bend, Anchor Turn, the Cliff Esses, Lighthouse Sweep, the Harbor Hairpin and
  the Jetty Run. The corner you are entering flashes up as you reach it, and
  the track, sea, sand, trees and grandstands are painted on the map itself.
- **The racing:** six cars, three laps, a three-light countdown start. The
  rivals follow the racing line at their own pace and brake for the corners;
  the field is rubber-banded so it stays close for the whole race instead of
  spreading out. Brake early for the hairpin, carry speed through the sweep.
- **The feel:** arcade physics with a real slide — steer hard at speed and
  the tail steps out, leaving skid marks and tyre smoke. Off the asphalt the
  car drags through the grass and kicks up dust. Speed lines gather at the
  edges of the screen as the speedometer climbs toward 240 km/h.
- **The HUD:** lap and position, race time, a big speed readout, a live
  minimap with every car on it, and a results table with lap times when the
  chequered flag falls.

## Controls

- **↑ / W** accelerate · **↓ / S** brake and reverse · **← → / A D** steer
- **Space** handbrake (and start) · **P** pause · **R** restart
- **Mouse:** hold to drive (it steers toward where you hold), click to start

## How it is built

`game/` is static files only: `index.html` and ES modules under `game/src/`,
one clear job each — `track.js` builds the circuit from its control points,
`car.js` is the arcade physics, `ai.js` drives the rivals, `world.js` runs
the race, `render.js` paints it, `input.js` reads the keys and pointer,
`shots.js` stages the screenshots, `main.js` is the loop. The game makes no
network requests and loads nothing from outside `game/`.

`main.ts` hands the entry in: it copies `game/` and `screenshots/` to
`/output` and writes `/output/dossier.json` with the vendored make.fun
library. Serve it locally with `node serve.ts`, then open
http://localhost:8080. Screenshots are staged scenes of the real game
(`?shot=start|race|overtake|finish&seed=7`, see `shots.json`).

## Play-tested

Served locally and driven through a browser: the car moves and steers, the
lap counter advances on the line, the speed readout climbs, the chequered
flag ends the race with a results table, and the console stays clean. The
screenshots are real renders of the game's own code.

A headless run of the real rules (seed 7, autopilot at the wheel) finishes
the three laps in 1:10.9 with the top three cars inside 1.4 seconds, best
laps 22.7–23.9 seconds, the field on the road 99.5% of the time, and two runs
byte-identical — the race is deterministic.
