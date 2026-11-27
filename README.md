# Through the Ages — Museum Terbang

[![make.fun](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/rooneynft/best-flight-game-20261126-0057/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/rooneynft/best-flight-game-20261126-0057/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)

A 3D flight game across aviation history. Fly classic aircraft era by era —
from Leonardo's dream over Florence to the edge of space — each with its own
map, mission, handling and instruments. Finish one era's mission to unlock
the next aircraft in the hangar.

## The aircraft

| Aircraft | Year | Era | Mission |
| --- | --- | --- | --- |
| Da Vinci's Ornithopter | 1505 | Florence | Dream of flight — thread 5 rings over the Duomo |
| Wright Flyer | 1903 | Kitty Hawk dunes | Distance run — fly 1,500 m east (rings add 250 m each) |
| Sopwith Camel | 1917 | The Western Front | Patrol — thread 5 rings, dodge flak |
| Spirit of St. Louis | 1927 | Across the Atlantic | Endurance — cross the ocean on one tank |
| Spitfire Mk I | 1940 | Dover & the Channel | Intercept — 6 rings along the white cliffs |
| B-17 Flying Fortress | 1944 | High over Europe | Bombing run — 5 rings over the target, dodge flak |
| Concorde | 1969 | Above the Clouds | Supersonic corridor — 5 rings, faster crossing = bigger bonus |
| SR-71 Blackbird | 1964 | The Edge of Space | Recon — thread 3 waypoints where the sky turns black |

## How to play

- **W / S** — throttle up / down
- **Arrow keys** — pitch (up/down) and bank (left/right)
- **A / D** — rudder
- **P** — pause, **R** — restart the sortie

Take off from the runway, thread the gold rings, mind your fuel, and land
back on the strip. Every aircraft handles differently: the Ornithopter is
slow and gentle and flies by flapping, the Flyer is fragile, the Camel is
twitchy, the Spirit is thirsty, the Spitfire is fast, the Fortress is heavy
and shrugs off flak, Concorde is twice the speed of sound, and the Blackbird
is the fastest thing in the sky.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

The game is plain static files under `game/` (three.js is vendored as
`game/three.min.js`). It loads nothing over the network. `?demo=1` flies
with the autopilot; `?shot=cover|ornithopter|wright|camel|spirit|spitfire|b17|concorde|sr71`
renders one composed frame for screenshots; `?selftest=1` runs the physics
checks headlessly.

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
