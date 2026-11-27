// Through the Ages — Museum Terbang.
// A flight game across aviation history: fly classic aircraft era by era,
// each with its own map, mission and handling. Campaign unlocks the next
// era when the current mission is won.

import { ERAS, PLANES, CAMPAIGN, MISSIONS } from './config.js';
import { buildTerrain, buildDecor } from './terrain.js';
import { buildPlane } from './planes.js';
import { createFlight } from './flight.js';
import { createChaseCamera } from './camera.js';
import { createHud } from './hud.js';
import { createMission, getUnlocked, unlockAfter } from './missions.js';

const params = new URLSearchParams(location.search);
const SHOT_PRESETS = {
  cover: { plane: 'sr71', t: 14 },
  ornithopter: { plane: 'ornithopter', t: 30 },
  wright: { plane: 'wright', t: 12 },
  camel: { plane: 'camel', t: 14 },
  spirit: { plane: 'spirit', t: 22 },
  spitfire: { plane: 'spitfire', t: 16 },
  b17: { plane: 'b17', t: 14 },
  concorde: { plane: 'concorde', t: 14 },
  sr71: { plane: 'sr71', t: 14 },
};
const shotName = params.get('shot');
const demoMode = params.get('demo') === '1';
const selftestMode = params.get('selftest') === '1';
const forcedPlane = params.get('plane');
const forcedEra = params.get('era');

const app = document.getElementById('app');
const hud = createHud(app);

// ---- Screens (DOM) ---------------------------------------------------------
const screens = document.createElement('div');
screens.id = 'screens';
screens.innerHTML = `
  <div id="screen-title" class="screen">
    <h1>THROUGH THE AGES</h1>
    <p class="sub">Museum Terbang — fly the classics, era by era</p>
    <p class="desc">From Leonardo's dream over Florence to the edge of space.
    Every aircraft flies the way it really did: slow, twitchy, thirsty, or faster than sound.</p>
    <div class="btn-row">
      <button id="btn-hangar">Hangar — Choose Aircraft</button>
      <button id="btn-how">How to Fly</button>
    </div>
    <p class="keys">W/S throttle &nbsp;·&nbsp; Arrows pitch &amp; bank &nbsp;·&nbsp; A/D rudder &nbsp;·&nbsp; P pause &nbsp;·&nbsp; R reset</p>
    <div id="how" class="how hidden">
      <p>Take off from the runway: full throttle (W), pull up gently (↑) once you are fast enough.
      Thread the gold rings to finish the mission. Watch your fuel — the Spirit crosses an ocean on one tank.
      Land on the runway to finish a sortie, or crash trying.</p>
    </div>
  </div>
  <div id="screen-hangar" class="screen hidden">
    <h2>Hangar</h2>
    <p class="sub">Finish a mission to unlock the next era.</p>
    <div id="hangar-cards"></div>
    <div class="btn-row"><button id="btn-back-title">← Back</button></div>
  </div>
  <div id="screen-briefing" class="screen hidden">
    <h2 id="brief-title"></h2>
    <p class="sub" id="brief-plane"></p>
    <p class="desc" id="brief-text"></p>
    <p class="goal" id="brief-goal"></p>
    <div class="btn-row">
      <button id="btn-fly">Take Off →</button>
      <button id="btn-back-hangar">← Hangar</button>
    </div>
  </div>
  <div id="screen-end" class="screen hidden">
    <h2 id="end-title"></h2>
    <p class="desc" id="end-text"></p>
    <p class="goal" id="end-score"></p>
    <div class="btn-row">
      <button id="btn-next">Next Era →</button>
      <button id="btn-retry">Fly Again</button>
      <button id="btn-end-hangar">Hangar</button>
    </div>
  </div>
  <div id="screen-pause" class="screen hidden">
    <h2>Paused</h2>
    <p class="desc">Press P to keep flying, or R to restart the sortie.</p>
  </div>
`;
app.appendChild(screens);

const $ = (id) => document.getElementById(id);
function showScreen(id) {
  for (const s of screens.querySelectorAll('.screen')) s.classList.add('hidden');
  if (id) $(id).classList.remove('hidden');
  hud.el.style.display = id === null ? '' : 'none';
}

// ---- Renderer ---------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.domElement.id = 'scene';
app.prepend(renderer.domElement);
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.5, 7000);
const chase = createChaseCamera(camera);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---- Game state ---------------------------------------------------------------
let scene = null;
let flight = null;
let mission = null;
let planeBuilt = null;
let planeId = null;
let eraId = null;
let state = 'title'; // title | hangar | briefing | flying | paused | ended
let demoAutopilot = false;
let endReason = '';

function disposeScene() {
  if (!scene) return;
  scene.traverse((o) => {
    if (o.isMesh) {
      o.geometry?.dispose?.();
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => {
        if (m?.map) m.map.dispose();
        m?.dispose?.();
      });
    }
  });
  scene = null;
}

function startMission(id) {
  planeId = id;
  const cfg = PLANES[id];
  eraId = cfg.era;
  const era = ERAS[eraId];
  disposeScene();
  if (mission) mission.dispose();
  scene = new THREE.Scene();
  scene.fog = new THREE.Fog(ERAS[eraId].fog, ERAS[eraId].fogNear ?? 500, ERAS[eraId].fogFar ?? 2800);
  const terrain = buildTerrain(eraId);
  scene.add(terrain.group);
  scene.add(buildDecor(era, terrain.heightAt));
  planeBuilt = buildPlane(id);
  scene.add(planeBuilt.group);
  flight = createFlight(cfg, terrain.heightAt, era.waterLevel, era.runway);
  mission = createMission(id, flight, scene, terrain.heightAt, (text) => {
    hud.message(text);
    endReason = text;
  });
  hud.setMission(cfg.name, era.name, MISSIONS[id].goal, era.style);
  chase.snap();
  state = 'flying';
  endedShown = false;
  showScreen(null);
  renderer.render(scene, camera);
}

function showHangar() {
  const unlocked = getUnlocked();
  const cards = $('hangar-cards');
  cards.innerHTML = '';
  CAMPAIGN.forEach((id, i) => {
    const p = PLANES[id];
    const m = MISSIONS[id];
    const locked = i >= unlocked;
    const card = document.createElement('div');
    card.className = 'card' + (locked ? ' locked' : '');
    card.innerHTML = `
      <div class="card-year">${p.year}</div>
      <div class="card-name">${p.name}</div>
      <div class="card-blurb">${locked ? '🔒 Complete the previous mission to unlock.' : p.blurb}</div>
      <div class="card-stats">
        <span>Speed ${Math.round(p.maxSpeed * 3.6)} km/h</span>
        <span>Climb ${p.climbRate}</span>
        <span>Turn ${p.turnRate}</span>
      </div>
      <div class="card-mission">${m.title}</div>
    `;
    if (!locked) card.addEventListener('click', () => showBriefing(id));
    cards.appendChild(card);
  });
  state = 'hangar';
  showScreen('screen-hangar');
}

function showBriefing(id) {
  const p = PLANES[id];
  const m = MISSIONS[id];
  $('brief-title').textContent = m.title;
  $('brief-plane').textContent = `${p.name} — ${ERAS[p.era].name}`;
  $('brief-text').textContent = m.briefing;
  $('brief-goal').textContent = 'Goal: ' + m.goal;
  $('btn-fly').onclick = () => startMission(id);
  state = 'briefing';
  showScreen('screen-briefing');
}

function showEnd(won) {
  state = 'ended';
  const m = mission.state;
  $('end-title').textContent = won ? 'Mission Complete!' : 'Sortie Failed';
  $('end-text').textContent = endReason || (won ? 'Well flown, pilot.' : 'The aircraft is down.');
  $('end-score').textContent = `Score ${m.score} · Rings ${m.ringsHit}/${m.totalRings} · Time ${Math.round(flight.state.time)}s`;
  const idx = CAMPAIGN.indexOf(planeId);
  $('btn-next').style.display = won && idx + 1 < CAMPAIGN.length ? '' : 'none';
  $('btn-next').onclick = () => showBriefing(CAMPAIGN[idx + 1]);
  $('btn-retry').onclick = () => startMission(planeId);
  $('btn-end-hangar').onclick = showHangar;
  if (won) unlockAfter(planeId);
  showScreen('screen-end');
}

$('btn-hangar').addEventListener('click', showHangar);
$('btn-back-title').addEventListener('click', () => {
  state = 'title';
  showScreen('screen-title');
});
$('btn-back-hangar').addEventListener('click', showHangar);
$('btn-how').addEventListener('click', () => $('how').classList.toggle('hidden'));

// ---- Input --------------------------------------------------------------------
const keys = {};
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  keys[e.code] = true;
  if (e.code === 'KeyP' && (state === 'flying' || state === 'paused')) togglePause();
  if (e.code === 'KeyR' && state === 'flying') startMission(planeId);
});
window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

function readKeys() {
  return {
    throttleUp: !!keys['KeyW'],
    throttleDown: !!keys['KeyS'],
    pitchUp: !!keys['ArrowUp'],
    pitchDown: !!keys['ArrowDown'],
    rollLeft: !!keys['ArrowLeft'],
    rollRight: !!keys['ArrowRight'],
    rudderLeft: !!keys['KeyA'],
    rudderRight: !!keys['KeyD'],
  };
}

function togglePause() {
  if (state === 'flying') {
    state = 'paused';
    showScreen('screen-pause');
  } else if (state === 'paused') {
    state = 'flying';
    showScreen(null);
  }
}

// ---- Frame loop -----------------------------------------------------------------
let endedShown = false;
let last = performance.now();

let flapTime = 0;
function syncPlane(dt) {
  const s = flight.state;
  planeBuilt.group.position.set(s.pos.x, s.pos.y, s.pos.z);
  planeBuilt.group.rotation.order = 'YXZ';
  planeBuilt.group.rotation.set(s.roll, s.heading, s.pitch);
  for (const p of planeBuilt.props) p.rotation.x += (0.4 + s.throttle * 28) * dt;
  // Ornithopter wings flap; faster with throttle.
  flapTime += dt;
  for (const w of planeBuilt.flap || []) {
    w.group.rotation.x = Math.sin(flapTime * w.speed * (0.5 + s.throttle) + w.phase) * w.amp;
  }
}

function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!scene || !flight) return;
  if (state === 'flying') {
    const input = demoAutopilot ? flight.autopilot(mission.nextTarget(), dt) : readKeys();
    flight.step(dt, input);
    mission.update(dt);
    syncPlane(dt);
    chase.update(flight, PLANES[planeId].size, dt);
    hud.update(flight, mission.state);
    if ((mission.state.complete || mission.state.failed || flight.state.crashed) && !endedShown) {
      endedShown = true;
      setTimeout(() => showEnd(mission.state.complete), 900);
    }
  }
  renderer.render(scene, camera);
}

// ---- Shot mode: deterministic fast-forward, one rendered frame ------------------
function runShot(preset) {
  startMission(preset.plane);
  demoAutopilot = true;
  const dt = 1 / 30;
  const steps = Math.round(preset.t / dt);
  for (let i = 0; i < steps; i++) {
    const input = flight.autopilot(mission.nextTarget(), dt);
    flight.step(dt, input);
    mission.update(dt);
    syncPlane(dt);
    chase.update(flight, PLANES[planeId].size, i === 0 ? 0 : dt);
  }
  hud.update(flight, mission.state);
  renderer.render(scene, camera);
  document.title = 'SHOT READY';
}

// ---- Self-test: synchronous physics check per plane ------------------------------
function runSelfTest() {
  const results = [];
  for (const id of CAMPAIGN) {
    startMission(id);
    demoAutopilot = true;
    endedShown = false;
    let maxAlt = 0;
    const dt = 1 / 30;
    for (let i = 0; i < 1800; i++) {
      const input = flight.autopilot(mission.nextTarget(), dt);
      flight.step(dt, input);
      mission.update(dt);
      syncPlane(dt);
      maxAlt = Math.max(maxAlt, flight.state.pos.y);
    }
    const phase1 = {
      airborne: flight.state.airborne,
      maxAlt: Math.round(maxAlt),
      speedKmh: Math.round(flight.state.speed * 3.6),
      rings: mission.state.ringsHit,
      crashed: flight.state.crashed,
    };
    let crashed = flight.state.crashed;
    // 1200 steps (40 s) so even the slow Ornithopter reaches the ground.
    for (let i = 0; i < 1200 && !crashed; i++) {
      flight.step(dt, {
        throttleUp: false,
        throttleDown: true,
        pitchUp: false,
        pitchDown: true,
        rollLeft: false,
        rollRight: false,
        rudderLeft: false,
        rudderRight: false,
      });
      crashed = flight.state.crashed;
    }
    results.push({ plane: id, ...phase1, crashedAfterDive: crashed });
    disposeScene();
    if (mission) mission.dispose();
  }
  const pass = results.every(
    (r) => r.airborne && r.maxAlt > 20 && r.rings >= 1 && r.crashedAfterDive,
  );
  const pre = document.createElement('pre');
  pre.id = 'selftest';
  pre.textContent = JSON.stringify({ pass, results }, null, 2);
  document.body.appendChild(pre);
  document.title = pass ? 'SELFTEST PASS' : 'SELFTEST FAIL';
}

// ---- Boot -----------------------------------------------------------------------
if (shotName && SHOT_PRESETS[shotName]) {
  runShot(SHOT_PRESETS[shotName]);
} else if (selftestMode) {
  runSelfTest();
} else {
  if (demoMode || forcedPlane) {
    demoAutopilot = demoMode;
    startMission(forcedPlane || 'spitfire');
  } else {
    state = 'title';
    showScreen('screen-title');
  }
  requestAnimationFrame(loop);
}
