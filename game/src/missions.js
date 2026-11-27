// Through the Ages — missions and campaign.
// Each mission places its rings in the world, watches the plane fly through
// them, scores the sortie, and unlocks the next era when it is won.

import { MISSIONS, CAMPAIGN } from './config.js';

const STORE_KEY = 'tta-progress-v1';

export function getUnlocked() {
  try {
    const n = parseInt(localStorage.getItem(STORE_KEY) || '1', 10);
    return Number.isFinite(n) ? Math.max(1, Math.min(CAMPAIGN.length, n)) : 1;
  } catch {
    return 1;
  }
}

export function setUnlocked(n) {
  try {
    localStorage.setItem(STORE_KEY, String(n));
  } catch {
    // storage unavailable (file:// in some browsers): campaign still works
    // for this session, it just does not persist.
  }
}

export function unlockAfter(planeId) {
  const idx = CAMPAIGN.indexOf(planeId);
  if (idx < 0) return getUnlocked();
  const next = Math.min(CAMPAIGN.length, idx + 2);
  if (next > getUnlocked()) setUnlocked(next);
  return getUnlocked();
}

// Ring positions per mission: [x, y, z]. The autopilot flies through them
// in order, so a good demo path passes the landmarks too.
const RING_SETS = {
  wright: [
    [300, 45, 0],
    [700, 50, 0],
    [1100, 55, 0],
  ],
  camel: [
    [-500, 70, -260],
    [-260, 85, -300],
    [0, 90, -260],
    [260, 80, -300],
    [500, 70, -260],
  ],
  spirit: [
    [-900, 70, 0],
    [-300, 90, 0],
    [300, 90, 0],
    [850, 70, 0],
  ],
  ornithopter: [
    [250, 55, 60],
    [420, 70, 80],
    [600, 75, 0],
    [780, 70, -120],
    [950, 65, 40],
  ],
  b17: [
    [400, 130, 0],
    [650, 150, 80],
    [900, 160, 0],
    [1150, 150, -80],
    [1400, 140, 0],
  ],
  concorde: [
    [-400, 180, 0],
    [400, 240, 60],
    [1200, 255, -40],
    [2000, 250, 40],
    [2800, 245, 0],
  ],
  sr71: [
    [900, 180, 0],
    [1800, 280, 40],
    [2400, 300, 0],
  ],
  spitfire: [
    [180, 70, -260],
    [300, 85, -120],
    [420, 95, 40],
    [500, 100, 200],
    [560, 90, 320],
    [480, 75, 180],
  ],
};

const FLAK_SETS = {
  camel: [
    [-380, 75, -280],
    [-80, 85, -270],
    [180, 80, -290],
    [380, 75, -270],
  ],
  b17: [
    [500, 140, 180],
    [750, 150, -180],
    [1000, 155, 180],
    [1250, 145, -180],
    [650, 140, 200],
    [1100, 150, -200],
  ],
};

function ringMaterial(hit) {
  return new THREE.MeshStandardMaterial({
    color: hit ? '#37c837' : '#e8a820',
    emissive: hit ? '#1a7a1a' : '#8a5f00',
    emissiveIntensity: 0.55,
    roughness: 0.35,
    metalness: 0.4,
  });
}

export function createMission(planeId, flight, scene, heightAt, onEvent) {
  const cfg = MISSIONS[planeId];
  const positions = RING_SETS[planeId] || [];
  const rings = [];
  const group = new THREE.Group();

  positions.forEach(([x, y, z], i) => {
    const torus = new THREE.Mesh(new THREE.TorusGeometry(12, 1.1, 10, 28), ringMaterial(false));
    torus.position.set(x, y, z);
    // Face the ring toward the incoming flight direction (along +X).
    torus.rotation.y = Math.PI / 2;
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(11, 24),
      new THREE.MeshBasicMaterial({
        color: '#e8a820',
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
      }),
    );
    disc.rotation.y = Math.PI / 2;
    disc.position.set(x, y, z);
    group.add(torus);
    group.add(disc);
    rings.push({ pos: { x, y, z }, hit: false, torus, disc, index: i });
  });

  // Flak zones (Camel): dark burst puffs that hurt when flown through.
  const flak = [];
  (FLAK_SETS[planeId] || []).forEach(([x, y, z]) => {
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(9, 10, 8),
      new THREE.MeshStandardMaterial({
        color: '#2a2a2a',
        roughness: 1,
        transparent: true,
        opacity: 0,
      }),
    );
    puff.position.set(x, y, z);
    group.add(puff);
    flak.push({ pos: { x, y, z }, burst: false, puff, cooldown: 0 });
  });

  scene.add(group);

  const state = {
    ringsHit: 0,
    totalRings: positions.length,
    score: 0,
    bonusDistance: 0,
    scoreText: '',
    complete: false,
    failed: false,
    message: '',
  };

  function hitRing(ring) {
    ring.hit = true;
    ring.torus.material = ringMaterial(true);
    ring.disc.material.color.set('#37c837');
    state.ringsHit++;
    state.score += 100;
    // The Flyer's rings add distance, not just score (the briefing says so).
    if (planeId === 'wright') {
      state.bonusDistance += 250;
      onEvent(`Ring ${state.ringsHit}/${state.totalRings}! +250 m`);
    } else {
      onEvent(`Ring ${state.ringsHit}/${state.totalRings}! +100`);
    }
    checkWin();
  }

  function checkWin() {
    if (state.complete || state.failed) return;
    if (planeId === 'wright') {
      if (flight.state.maxDistance + state.bonusDistance >= cfg.winDistance) {
        state.complete = true;
        state.score += 200;
        onEvent('Mission complete! The Flyer flew 1,500 m.');
      }
    } else if (state.ringsHit >= cfg.winRings) {
      state.complete = true;
      state.score += 200;
      if (planeId === 'concorde') {
        const bonus = Math.max(0, Math.round(120 - flight.state.time) * 2);
        state.score += bonus;
        onEvent(`Mission complete! Crossing in ${Math.round(flight.state.time)}s, speed bonus +${bonus}.`);
      } else {
        onEvent('Mission complete! All rings threaded.');
      }
    }
  }

  function update(dt) {
    if (state.complete || state.failed) return;
    const s = flight.state;
    // Ring pass: plane inside the disc while crossing its plane.
    for (const ring of rings) {
      if (ring.hit) continue;
      const dx = s.pos.x - ring.pos.x;
      const dy = s.pos.y - ring.pos.y;
      const dz = s.pos.z - ring.pos.z;
      if (Math.abs(dx) < 7 && Math.hypot(dy, dz) < 11) hitRing(ring);
    }
    // Flak: burst when the plane flies into a zone.
    for (const zone of flak) {
      zone.cooldown = Math.max(0, zone.cooldown - dt);
      const d = Math.hypot(
        s.pos.x - zone.pos.x,
        s.pos.y - zone.pos.y,
        s.pos.z - zone.pos.z,
      );
      if (d < 26 && zone.cooldown === 0) {
        zone.cooldown = 6;
        zone.puff.material.opacity = 0.85;
        flight.state.integrity = Math.max(0, flight.state.integrity - 25);
        onEvent('Flak hit! Hull -25%.');
        if (flight.state.integrity <= 0) {
          state.failed = true;
          flight.state.crashed = true;
          onEvent('Shot down over the front.');
        }
      }
      if (zone.puff.material.opacity > 0) {
        zone.puff.material.opacity = Math.max(0, zone.puff.material.opacity - dt * 0.25);
        zone.puff.scale.setScalar(1 + (0.85 - zone.puff.material.opacity) * 1.6);
      }
    }
    // Fuel out before the goal: the sortie fails when the plane goes down.
    if (flight.state.fuel <= 0 && !flight.state.airborne && !state.complete) {
      state.failed = true;
      onEvent('Out of fuel. The sortie is over.');
    }
    if (flight.state.crashed && !state.complete) {
      state.failed = true;
      onEvent('Crashed. Try again, pilot.');
    }
    if (flight.state.landed && !state.complete) {
      if (planeId === 'spirit') {
        state.complete = true;
        state.score += 150;
        onEvent('Landed in Paris! Mission complete.');
      } else {
        onEvent('Landed safely. Press R to fly again.');
      }
    }
    // Score text.
    if (planeId === 'wright') {
      state.scoreText = `Distance ${Math.round(flight.state.maxDistance + state.bonusDistance)} m / ${cfg.winDistance} m`;
    } else {
      state.scoreText = `Score ${state.score}`;
    }
    checkWin();
  }

  function nextTarget() {
    // Skip rings the plane has flown well past: chasing one back at jet
    // speed means endless wide turns. A skipped ring stays hittable by hand.
    let next = rings.find((r) => !r.hit && flight.state.pos.x < r.pos.x + 200);
    if (!next) next = rings.find((r) => !r.hit);
    if (next) return { x: next.pos.x, y: next.pos.y, z: next.pos.z };
    // No rings left: fly on east, level.
    return { x: flight.state.pos.x + 600, y: 70, z: flight.state.pos.z };
  }

  function dispose() {
    scene.remove(group);
  }

  return { state, update, nextTarget, dispose, cfg };
}
