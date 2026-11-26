# Through the Ages — Museum Terbang

[![make.fun](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/rooneynft/best-flight-game-20261126-0057/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/rooneynft/best-flight-game-20261126-0057/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)

A 3D flight game across aviation history. Fly classic aircraft era by era —
from the first powered hop at Kitty Hawk to the defence of Dover — each with
its own map, mission, handling and instruments. Finish one era's mission to
unlock the next aircraft in the hangar.

## The aircraft (v1)

| Aircraft | Year | Era | Mission |
| --- | --- | --- | --- |
| Wright Flyer | 1903 | Kitty Hawk dunes | Distance run — fly 1,500 m east |
| Sopwith Camel | 1917 | The Western Front | Patrol — thread 5 rings, dodge flak |
| Spirit of St. Louis | 1927 | Across the Atlantic | Endurance — cross the ocean on one tank |
| Spitfire Mk I | 1940 | Dover & the Channel | Intercept — 6 rings along the white cliffs |

More eras join in v2: the Da Vinci ornithopter over Florence, the B-17
bombing run, Concorde above the clouds, and the SR-71 in the stratosphere.

## How to play

- **W / S** — throttle up / down
- **Arrow keys** — pitch (up/down) and bank (left/right)
- **A / D** — rudder
- **P** — pause, **R** — restart the sortie

Take off from the runway, thread the gold rings, mind your fuel, and land
back on the strip. Every aircraft handles differently: the Flyer is fragile
and slow, the Camel is twitchy, the Spirit is thirsty, the Spitfire is fast.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

The game is plain static files under `game/` (three.js is vendored as
`game/three.min.js`). It loads nothing over the network. `?demo=1` flies
with the autopilot; `?shot=cover|wright|camel|spirit` renders one composed
frame for screenshots; `?selftest=1` runs the physics checks headlessly.

## Structure

- `game/src/config.js` — eras, planes, missions (the design data)
- `game/src/terrain.js` — one procedural terrain engine, one parameter set per era
- `game/src/planes.js` — aircraft built from three.js primitives
- `game/src/flight.js` — flight model (throttle, lift, stall, banked turns)
- `game/src/camera.js` — chase camera
- `game/src/hud.js` — instruments (altitude, speed, heading, fuel, hull)
- `game/src/missions.js` — rings, flak, scoring, campaign unlock
- `game/src/main.js` — screens, game loop, demo / shot / self-test modes

## License

MIT — see [LICENSE](LICENSE).
