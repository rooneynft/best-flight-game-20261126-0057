// Through the Ages — shared data: eras, planes, missions.
// One source of truth for the whole game. Every number here is a design
// decision: each plane flies differently, each era looks and plays differently.

// Deterministic random: same seed always gives the same world, so screenshots
// and replays are stable.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Integer-lattice hash -> [0, 1). The base of all terrain noise.
export function hash2(ix, iz) {
  let h = (ix * 374761393 + iz * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function smooth(t) {
  return t * t * (3 - 2 * t);
}

// Smooth value noise in [-1, 1].
export function vnoise(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  const u = smooth(fx);
  const v = smooth(fz);
  const n = a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  return n * 2 - 1;
}

export function fbm(x, z, octaves) {
  let sum = 0;
  let amp = 1;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += vnoise(x * freq, z * freq) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.1;
  }
  return sum / norm;
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

// ---------------------------------------------------------------------------
// Eras: one map per era. Each era is a parameter set for the shared terrain
// engine, plus its sky, light and landmark flavour.
// ---------------------------------------------------------------------------
export const ERAS = {
  kittyhawk: {
    id: 'kittyhawk',
    name: 'Kitty Hawk, 1903',
    year: 1903,
    seed: 101,
    size: 2400,
    amp: 7,
    amp2: 2.5,
    palette: {
      ground: '#c9a86a',
      fieldA: '#cfa96b',
      fieldB: '#b98f52',
      fieldC: '#d8bd7f',
      road: '#8a6b45',
      water: '#3f7fae',
      sand: '#e0c184',
      grass: '#9aa860',
    },
    sky: { top: '#2f6fd0', mid: '#7db3e8', low: '#cfe4f5', sun: '#fff3c4' },
    fog: '#cfe0ee',
    sun: { elevation: 62, azimuth: 210, color: '#fff2cf', intensity: 2.6 },
    coastX: 760,
    waterLevel: 0.2,
    runway: { x: 0, z: 0, heading: 0, length: 200, width: 14 },
    clouds: 6,
    trees: 40,
    houses: 6,
    style: 'vintage',
  },
  front: {
    id: 'front',
    name: 'The Western Front, 1917',
    year: 1917,
    seed: 202,
    size: 2400,
    amp: 12,
    amp2: 4,
    palette: {
      ground: '#7d8f57',
      fieldA: '#7d8f57',
      fieldB: '#6b7f45',
      fieldC: '#8a9a5e',
      road: '#6e5a3d',
      water: '#4a6f8e',
      sand: '#b7a06a',
      grass: '#6f8448',
    },
    sky: { top: '#5a6d84', mid: '#8ba0b4', low: '#c3ccd4', sun: '#e8e2cc' },
    fog: '#b9c2ca',
    sun: { elevation: 38, azimuth: 160, color: '#e6ddc2', intensity: 2.0 },
    coastX: null,
    waterLevel: 0.2,
    runway: { x: 0, z: 0, heading: 0, length: 220, width: 14 },
    clouds: 14,
    trees: 260,
    houses: 46,
    style: 'vintage',
  },
  atlantic: {
    id: 'atlantic',
    name: 'Across the Atlantic, 1927',
    year: 1927,
    seed: 303,
    size: 3600,
    amp: 6,
    amp2: 2,
    palette: {
      ground: '#7d9b6a',
      fieldA: '#7d9b6a',
      fieldB: '#6b8a58',
      fieldC: '#8fae77',
      road: '#7a6a4e',
      water: '#2e5f8a',
      sand: '#d9c48f',
      grass: '#6f8a58',
    },
    sky: { top: '#3a4a7d', mid: '#c98a6b', low: '#f2c98f', sun: '#ffd9a0' },
    fog: '#d9b48f',
    sun: { elevation: 12, azimuth: 90, color: '#ffc98a', intensity: 2.2 },
    coastX: 900,
    coastX2: -1300,
    waterLevel: 0.2,
    runway: { x: -1400, z: 0, heading: 0, length: 260, width: 16 },
    clouds: 18,
    trees: 120,
    houses: 30,
    style: 'vintage',
  },
  dover: {
    id: 'dover',
    name: 'Dover & the Channel, 1940',
    year: 1940,
    seed: 404,
    size: 2400,
    amp: 14,
    amp2: 5,
    palette: {
      ground: '#6f8f4f',
      fieldA: '#6f8f4f',
      fieldB: '#5d7f42',
      fieldC: '#7fa055',
      road: '#5f5646',
      water: '#35608c',
      sand: '#d8c690',
      grass: '#678a49',
    },
    sky: { top: '#2c5ea8', mid: '#6ea3d8', low: '#d5e5f2', sun: '#fff6d8' },
    fog: '#c4d6e6',
    sun: { elevation: 48, azimuth: 200, color: '#fff3cf', intensity: 2.4 },
    coastX: 620,
    waterLevel: 0.2,
    runway: { x: 0, z: 0, heading: 0, length: 240, width: 16 },
    clouds: 10,
    trees: 320,
    houses: 54,
    style: 'war',
  },
  florence: {
    id: 'florence',
    name: 'Florence, c. 1505',
    year: 1505,
    seed: 505,
    size: 2400,
    amp: 10,
    amp2: 3,
    palette: {
      ground: '#a8895a',
      fieldA: '#b59a62',
      fieldB: '#9a7f4e',
      fieldC: '#c2a86e',
      road: '#8a6b45',
      water: '#4a7a9e',
      sand: '#d8c690',
      grass: '#7a8a4a',
    },
    sky: { top: '#3a6fc0', mid: '#8ab4e0', low: '#f0d9a8', sun: '#fff0c0' },
    fog: '#d8c9a8',
    sun: { elevation: 55, azimuth: 200, color: '#fff0c0', intensity: 2.5 },
    coastX: null,
    waterLevel: 0.2,
    runway: { x: 0, z: 0, heading: 0, length: 200, width: 14 },
    clouds: 8,
    trees: 60,
    houses: 40,
    style: 'vintage',
  },
  highalt: {
    id: 'highalt',
    name: 'High over Europe, 1944',
    year: 1944,
    seed: 606,
    size: 2800,
    amp: 9,
    amp2: 3,
    palette: {
      ground: '#6f8f4f',
      fieldA: '#6f8f4f',
      fieldB: '#5d7f42',
      fieldC: '#7fa055',
      road: '#5f5646',
      water: '#35608c',
      sand: '#d8c690',
      grass: '#678a49',
    },
    sky: { top: '#2c5ea8', mid: '#6ea3d8', low: '#d5e5f2', sun: '#fff6d8' },
    fog: '#c4d6e6',
    sun: { elevation: 45, azimuth: 190, color: '#fff3cf', intensity: 2.4 },
    coastX: null,
    waterLevel: 0.2,
    runway: { x: 0, z: 0, heading: 0, length: 280, width: 18 },
    clouds: 16,
    trees: 200,
    houses: 40,
    style: 'war',
  },
  supersonic: {
    id: 'supersonic',
    name: 'Above the Clouds, 1969',
    year: 1969,
    seed: 707,
    size: 3600,
    amp: 6,
    amp2: 2,
    palette: {
      ground: '#5a6a7a',
      fieldA: '#5a6a7a',
      fieldB: '#4a5a6a',
      fieldC: '#6a7a8a',
      road: '#7a6a4e',
      water: '#2e5f8a',
      sand: '#d9c48f',
      grass: '#6f8a58',
    },
    sky: { top: '#1a3a7a', mid: '#5a8ac8', low: '#cfe4f5', sun: '#fff6d8' },
    fog: '#b8d0e4',
    sun: { elevation: 60, azimuth: 210, color: '#fff6d8', intensity: 2.6 },
    coastX: 900,
    coastX2: -1300,
    waterLevel: 0.2,
    runway: { x: -1400, z: 0, heading: 0, length: 300, width: 18 },
    clouds: 40,
    cloudBase: 150,
    trees: 60,
    houses: 24,
    style: 'modern',
  },
  stratosphere: {
    id: 'stratosphere',
    name: 'The Edge of Space, 1964',
    year: 1964,
    seed: 808,
    size: 5600,
    amp: 12,
    amp2: 4,
    palette: {
      ground: '#4a4a55',
      fieldA: '#4a4a55',
      fieldB: '#3d3d48',
      fieldC: '#555560',
      road: '#5f5646',
      water: '#2a4a6a',
      sand: '#8a7a5a',
      grass: '#3d4a35',
    },
    sky: { top: '#04040c', mid: '#0a0a24', low: '#1c2438', sun: '#fff8e0' },
    fog: '#141828',
    fogNear: 1200,
    fogFar: 6000,
    sun: { elevation: 70, azimuth: 180, color: '#fff8e0', intensity: 2.8 },
    coastX: null,
    waterLevel: 0.2,
    runway: { x: 0, z: 0, heading: 0, length: 300, width: 18 },
    clouds: 4,
    cloudBase: 60,
    trees: 40,
    houses: 12,
    style: 'modern',
    stars: true,
  },
};

// ---------------------------------------------------------------------------
// Planes: each one a different archetype with different handling.
// Speeds are m/s; the HUD shows km/h (x3.6).
// ---------------------------------------------------------------------------
export const PLANES = {
  wright: {
    id: 'wright',
    name: 'Wright Flyer',
    era: 'kittyhawk',
    year: 1903,
    blurb: 'The first powered flight. Fragile, slow, and it only flies straight.',
    maxSpeed: 14,
    stallSpeed: 8,
    takeoffSpeed: 10,
    accel: 2.2,
    climbRate: 1.6,
    turnRate: 0.55,
    pitchRate: 0.5,
    fuel: 100,
    fuelDrain: 0.12,
    size: 1.0,
  },
  camel: {
    id: 'camel',
    name: 'Sopwith Camel',
    era: 'front',
    year: 1917,
    blurb: 'A twitchy Great War fighter. Quick to turn, quick to bite.',
    maxSpeed: 55,
    stallSpeed: 18,
    takeoffSpeed: 22,
    accel: 7,
    climbRate: 6,
    turnRate: 1.5,
    pitchRate: 1.1,
    fuel: 100,
    fuelDrain: 0.22,
    size: 1.0,
  },
  spirit: {
    id: 'spirit',
    name: 'Spirit of St. Louis',
    era: 'atlantic',
    year: 1927,
    blurb: 'One engine, one pilot, one ocean. Fuel is the whole mission.',
    maxSpeed: 60,
    stallSpeed: 20,
    takeoffSpeed: 26,
    accel: 6,
    climbRate: 4.5,
    turnRate: 0.8,
    pitchRate: 0.7,
    fuel: 100,
    fuelDrain: 0.30,
    size: 1.15,
  },
  spitfire: {
    id: 'spitfire',
    name: 'Spitfire Mk I',
    era: 'dover',
    year: 1940,
    blurb: 'Fast, graceful, deadly. The defender of the Channel coast.',
    maxSpeed: 95,
    stallSpeed: 25,
    takeoffSpeed: 32,
    accel: 11,
    climbRate: 11,
    turnRate: 1.7,
    pitchRate: 1.3,
    fuel: 100,
    fuelDrain: 0.30,
    size: 1.05,
  },
  ornithopter: {
    id: 'ornithopter',
    name: "Da Vinci's Ornithopter",
    era: 'florence',
    year: 1505,
    blurb: "Leonardo's dream, built of wood and canvas. Slow, gentle, and it flies by flapping.",
    maxSpeed: 13,
    stallSpeed: 7,
    takeoffSpeed: 9,
    accel: 2.0,
    climbRate: 1.8,
    turnRate: 0.7,
    pitchRate: 0.6,
    fuel: 100,
    fuelDrain: 0.10,
    size: 1.0,
  },
  b17: {
    id: 'b17',
    name: 'B-17 Flying Fortress',
    era: 'highalt',
    year: 1944,
    blurb: 'Four engines, ten crew, one target. A flying fortress that shrugs off flak.',
    maxSpeed: 85,
    stallSpeed: 24,
    takeoffSpeed: 30,
    accel: 8,
    climbRate: 5,
    turnRate: 0.7,
    pitchRate: 0.7,
    fuel: 100,
    fuelDrain: 0.25,
    size: 1.6,
  },
  concorde: {
    id: 'concorde',
    name: 'Concorde',
    era: 'supersonic',
    year: 1969,
    blurb: 'Twice the speed of sound above the clouds. Fast is the whole point.',
    maxSpeed: 165,
    stallSpeed: 45,
    takeoffSpeed: 55,
    accel: 15,
    climbRate: 9,
    turnRate: 0.7,
    pitchRate: 1.0,
    fuel: 100,
    fuelDrain: 0.45,
    size: 1.3,
  },
  sr71: {
    id: 'sr71',
    name: 'SR-71 Blackbird',
    era: 'stratosphere',
    year: 1964,
    blurb: 'The fastest aircraft ever built. At the edge of space, nothing can catch it.',
    maxSpeed: 210,
    stallSpeed: 55,
    takeoffSpeed: 65,
    accel: 17,
    climbRate: 13,
    turnRate: 0.6,
    pitchRate: 0.9,
    fuel: 100,
    fuelDrain: 0.55,
    size: 1.35,
  },
};

// Campaign order for v2: Ornitopter opens the story, then the four v1 eras,
// then the bomber, the supersonic liner and the spy plane at the edge of space.
export const CAMPAIGN = ['ornithopter', 'wright', 'camel', 'spirit', 'spitfire', 'b17', 'concorde', 'sr71'];

// ---------------------------------------------------------------------------
// Missions: one per plane. Rings are placed in world coordinates by the
// mission module; here are the goals, the scoring and the briefing text.
// ---------------------------------------------------------------------------
export const MISSIONS = {
  wright: {
    title: 'First Flight — Distance Run',
    briefing:
      'December 17, 1903. The rail is laid on Kill Devil Hill and the wind is up. ' +
      'Get the Flyer off the rail and fly her straight and level, as far east as you can. ' +
      'Pass through the marker rings for bonus distance.',
    goal: 'Fly at least 1,500 m east. Rings add +250 m each.',
    winDistance: 1500,
    rings: 3,
    fuel: 100,
  },
  camel: {
    title: 'Patrol Over the Front',
    briefing:
      'Spring 1917. Fly the patrol line over no-man’s-land and thread all five marker rings. ' +
      'Flak bursts mark the danger zones: fly through one and your airframe takes a hit. ' +
      'Three hits and the patrol is over.',
    goal: 'Thread all 5 rings. Avoid the flak bursts.',
    winRings: 5,
    rings: 5,
    flak: 4,
    fuel: 100,
  },
  spirit: {
    title: 'New York to Paris',
    briefing:
      'May 20, 1927. 5,800 kilometres of open ocean between you and Paris, and one tank of fuel. ' +
      'Cruise, don’t race: full throttle drinks the tank dry. Follow the waypoint rings east. ' +
      'Reach the Paris field — or at least the last ring — before the fuel runs out.',
    goal: 'Cross the ocean. Land at Paris, or pass the final ring, before fuel runs out.',
    winRings: 4,
    rings: 4,
    fuel: 100,
  },
  spitfire: {
    title: 'Coastal Intercept',
    briefing:
      'Summer 1940. Scramble from the grass strip and run the intercept chain along the white cliffs. ' +
      'Six rings, one after the other, against the clock. Smooth turns win: ' +
      'yank the stick and you bleed the speed you need for the next ring.',
    goal: 'Thread all 6 rings as fast as you can.',
    winRings: 6,
    rings: 6,
    fuel: 100,
  },
  ornithopter: {
    title: 'Dream of Flight — Over Florence',
    briefing:
      'Florence, c. 1505. Leonardo’s great wing waits on the field outside the city. ' +
      'Flap her gently over the rooftops, past the Duomo, and thread all five rings above the Arno.',
    goal: 'Thread all 5 rings over Florence.',
    winRings: 5,
    rings: 5,
    fuel: 100,
  },
  b17: {
    title: 'Bombing Run — High over Europe',
    briefing:
      '1944. The Fortress is loaded and the target city lies ahead. Run the bombing corridor, ' +
      'thread all five rings over the target, and mind the flak — it is thick up here.',
    goal: 'Thread all 5 rings over the target. Avoid the flak.',
    winRings: 5,
    rings: 5,
    flak: 6,
    fuel: 100,
  },
  concorde: {
    title: 'Supersonic Corridor — London to New York',
    briefing:
      '1969. Above the clouds at twice the speed of sound. Run the corridor east, ' +
      'thread all five rings, and do it fast — the quicker the crossing, the bigger the bonus.',
    goal: 'Thread all 5 rings. Faster crossing = bigger bonus.',
    winRings: 5,
    rings: 5,
    fuel: 100,
  },
  sr71: {
    title: 'Recon at the Edge of Space',
    briefing:
      '1964. The Blackbird climbs where the sky turns black and the stars come out at noon. ' +
      'Fly the recon line, photograph all three waypoints, and bring her home.',
    goal: 'Thread all 3 recon waypoints.',
    winRings: 3,
    rings: 3,
    fuel: 100,
  },
};
