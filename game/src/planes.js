// Through the Ages — aircraft builders.
// Every plane is built from three.js primitives (boxes, cylinders, spheres),
// shaped and coloured after the real aircraft. No photos, no external art.
// Nose points along +X, wings span along Z, up is +Y.

import { PLANES } from './config.js';

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.75,
    metalness: opts.metalness ?? 0.05,
    emissive: color,
    emissiveIntensity: 0.18,
    side: opts.side,
  });
}

function box(w, h, d, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  return m;
}

function cyl(rt, rb, len, material, x = 0, y = 0, z = 0, seg = 10) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, len, seg), material);
  m.position.set(x, y, z);
  return m;
}

function sphere(r, material, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), material);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  return m;
}

// Fuselage: a cylinder laid along X (nose +X).
function fuselage(len, rNose, rTail, material) {
  const g = new THREE.CylinderGeometry(rNose, rTail, len, 12);
  g.rotateZ(-Math.PI / 2); // Y axis -> X axis, nose at +X
  return new THREE.Mesh(g, material);
}

// Roundel: concentric blue / white / red discs, laid flat on a wing.
function roundel(radius) {
  const g = new THREE.Group();
  const blue = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 20),
    new THREE.MeshStandardMaterial({ color: '#1a2a6b', roughness: 0.7 }),
  );
  const white = new THREE.Mesh(
    new THREE.CircleGeometry(radius * 0.66, 20),
    new THREE.MeshStandardMaterial({ color: '#e8e8e0', roughness: 0.7 }),
  );
  const red = new THREE.Mesh(
    new THREE.CircleGeometry(radius * 0.33, 20),
    new THREE.MeshStandardMaterial({ color: '#a02020', roughness: 0.7 }),
  );
  white.position.y = 0.01;
  red.position.y = 0.02;
  g.add(blue, white, red);
  g.rotation.x = -Math.PI / 2;
  return g;
}

function makeProp(radius, blades, material) {
  const g = new THREE.Group();
  const hub = cyl(0.18, 0.18, 0.5, mat('#333333'), 0, 0, 0);
  hub.geometry.rotateZ(Math.PI / 2);
  g.add(hub);
  for (let i = 0; i < blades; i++) {
    const blade = box(0.08, radius, 0.42, material);
    blade.position.y = radius / 2 + 0.15;
    const holder = new THREE.Group();
    holder.add(blade);
    holder.rotation.x = (i / blades) * Math.PI * 2;
    g.add(holder);
  }
  return g;
}

function landingGear(material, x, spread, wheelR) {
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    const strut = cyl(0.09, 0.09, 1.6, material, x, -0.8, s * spread);
    g.add(strut);
    const wheel = cyl(wheelR, wheelR, 0.3, mat('#222222'), x, -1.6, s * spread);
    wheel.geometry.rotateX(Math.PI / 2);
    g.add(wheel);
  }
  return g;
}

// ---------------------------------------------------------------------------
// Wright Flyer 1903 — biplane, canard elevator up front, twin pusher props.
// ---------------------------------------------------------------------------
function buildWright() {
  const g = new THREE.Group();
  const linen = mat('#d8c9a3');
  const wood = mat('#7a5a34');
  const wing = (y) => {
    const w = box(2.2, 0.12, 12.4, linen, 0, y, 0);
    g.add(w);
  };
  wing(0.9);
  wing(-0.7);
  // Struts between the wings.
  for (const z of [-5.4, -2, 2, 5.4]) {
    for (const x of [-0.8, 0.8]) {
      g.add(cyl(0.07, 0.07, 1.6, wood, x, 0.1, z));
    }
  }
  // Front canard elevator.
  g.add(box(1.1, 0.1, 4.6, linen, 2.9, 0.2, 0));
  g.add(cyl(0.07, 0.07, 1.2, wood, 2.2, -0.2, 0));
  // Rear twin rudders.
  g.add(box(1.0, 1.1, 0.12, linen, -3.4, 0.6, -1.4));
  g.add(box(1.0, 1.1, 0.12, linen, -3.4, 0.6, 1.4));
  // Skids.
  g.add(box(5.2, 0.14, 0.18, wood, 0, -1.5, -1.8));
  g.add(box(5.2, 0.14, 0.18, wood, 0, -1.5, 1.8));
  // Engine block + prone pilot.
  g.add(box(1.2, 0.7, 1.0, mat('#5a5a55'), 0.4, -0.3, 1.2));
  const pilot = cyl(0.28, 0.34, 1.7, mat('#6b4a2a'), -0.2, -0.55, -1.0);
  pilot.geometry.rotateZ(Math.PI / 2);
  g.add(pilot);
  g.add(sphere(0.26, mat('#c8a070'), 0.75, -0.45, -1.0));
  // Twin pusher props at the rear.
  const propMat = mat('#4a3a26');
  const p1 = makeProp(1.3, 2, propMat);
  p1.position.set(-3.6, 0.1, -2.2);
  const p2 = makeProp(1.3, 2, propMat);
  p2.position.set(-3.6, 0.1, 2.2);
  g.add(p1, p2);
  return { group: g, props: [p1, p2] };
}

// ---------------------------------------------------------------------------
// Sopwith Camel 1917 — khaki biplane with the famous hump, rotary cowl.
// ---------------------------------------------------------------------------
function buildCamel() {
  const g = new THREE.Group();
  const khaki = mat('#7a6a45');
  const linen = mat('#c9b98a');
  const body = fuselage(6.6, 0.62, 0.32, khaki);
  g.add(body);
  // Upper + lower wings, slight stagger.
  g.add(box(1.9, 0.12, 8.6, linen, 0.3, 1.05, 0));
  g.add(box(1.7, 0.12, 7.6, linen, -0.1, -0.25, 0));
  for (const z of [-3.6, 3.6]) {
    g.add(cyl(0.07, 0.07, 1.3, mat('#5a4a28'), 0.1, 0.4, z));
  }
  // The hump: two fairings over the guns behind the cockpit.
  g.add(sphere(0.42, khaki, -0.7, 0.75, -0.35, 1, 0.7, 1));
  g.add(sphere(0.42, khaki, -0.7, 0.75, 0.35, 1, 0.7, 1));
  // Rotary engine cowl.
  const cowl = cyl(0.72, 0.72, 1.1, mat('#8a8a88', { metalness: 0.5, roughness: 0.45 }), 3.5, 0, 0, 14);
  cowl.geometry.rotateZ(Math.PI / 2);
  g.add(cowl);
  // Twin Vickers guns.
  g.add(cyl(0.07, 0.07, 1.1, mat('#222222'), 1.6, 0.55, -0.25));
  g.add(cyl(0.07, 0.07, 1.1, mat('#222222'), 1.6, 0.55, 0.25));
  // Tail.
  g.add(box(1.3, 0.1, 3.0, linen, -3.1, 0.15, 0));
  g.add(box(1.1, 1.0, 0.1, linen, -3.2, 0.6, 0));
  // Roundels on the upper wing.
  const r1 = roundel(0.85);
  r1.position.set(0.3, 1.12, -2.4);
  const r2 = roundel(0.85);
  r2.position.set(0.3, 1.12, 2.4);
  g.add(r1, r2);
  // Pilot head + cockpit opening.
  g.add(sphere(0.26, mat('#c8a070'), -1.5, 0.55, 0));
  g.add(landingGear(mat('#3a3226'), 1.4, 0.9, 0.42));
  const prop = makeProp(1.4, 2, mat('#4a3a26'));
  prop.position.set(4.15, 0, 0);
  g.add(prop);
  return { group: g, props: [prop] };
}

// ---------------------------------------------------------------------------
// Spirit of St. Louis 1927 — silver high-wing monoplane, big radial cowl.
// ---------------------------------------------------------------------------
function buildSpirit() {
  const g = new THREE.Group();
  const silver = mat('#c8ccd0', { metalness: 0.55, roughness: 0.35 });
  const dark = mat('#3a3f45', { metalness: 0.4, roughness: 0.5 });
  const body = fuselage(8.4, 0.72, 0.3, silver);
  g.add(body);
  // High wing + struts.
  g.add(box(2.4, 0.14, 13.6, silver, 0.2, 1.15, 0));
  for (const s of [-1, 1]) {
    const strut = cyl(0.09, 0.09, 1.7, dark, 0.4, 0.4, s * 2.6);
    strut.rotation.x = s * 0.5;
    g.add(strut);
  }
  // Radial cowl + big prop.
  const cowl = cyl(0.85, 0.85, 1.3, dark, 4.4, 0, 0, 14);
  cowl.geometry.rotateZ(Math.PI / 2);
  g.add(cowl);
  // No front windshield: two small periscope bumps on top.
  g.add(box(0.5, 0.25, 0.18, dark, 2.2, 0.8, -0.2));
  g.add(box(0.5, 0.25, 0.18, dark, 2.2, 0.8, 0.2));
  // Tail.
  g.add(box(1.5, 0.12, 3.6, silver, -4.0, 0.15, 0));
  g.add(box(1.3, 1.2, 0.12, silver, -4.1, 0.7, 0));
  // Registration stripe on the tail fin (red band, no text).
  g.add(box(1.32, 0.3, 0.14, mat('#a02020'), -4.1, 1.0, 0));
  g.add(landingGear(dark, 1.6, 1.1, 0.55));
  const prop = makeProp(1.6, 2, mat('#2a2a2a'));
  prop.position.set(5.15, 0, 0);
  g.add(prop);
  return { group: g, props: [prop] };
}

// ---------------------------------------------------------------------------
// Spitfire Mk I 1940 — low-wing monoplane, camouflage, elliptical-ish wings.
// ---------------------------------------------------------------------------
function buildSpitfire() {
  const g = new THREE.Group();
  const green = mat('#4a5a3a');
  const grey = mat('#8a8f88');
  const sky = mat('#7a8a94');
  const body = fuselage(9.2, 0.8, 0.28, green);
  g.add(body);
  // Low wing: green top, pale underside, yellow tips.
  const wingTop = box(2.6, 0.1, 11.2, green, 0.3, -0.15, 0);
  const wingUnder = box(2.7, 0.06, 11.3, grey, 0.3, -0.24, 0);
  g.add(wingTop, wingUnder);
  for (const s of [-1, 1]) {
    const tip = sphere(0.55, mat('#d8b820'), 0.3, -0.18, s * 5.5, 1.6, 0.12, 1);
    g.add(tip);
    const r = roundel(0.95);
    r.position.set(0.3, -0.09, s * 3.1);
    g.add(r);
  }
  // Bubble canopy.
  g.add(sphere(0.62, mat('#1a2a33', { metalness: 0.6, roughness: 0.25 }), 0.9, 0.62, 0, 1.7, 0.8, 0.9));
  // Tail: stabiliser + fin with red/white/blue flash.
  g.add(box(1.5, 0.1, 3.4, green, -4.3, 0.1, 0));
  g.add(box(1.4, 1.3, 0.12, green, -4.4, 0.7, 0));
  g.add(box(1.42, 0.35, 0.14, mat('#a02020'), -4.4, 1.0, 0));
  g.add(box(1.42, 0.35, 0.14, mat('#e8e8e0'), -4.4, 0.65, 0));
  g.add(box(1.42, 0.35, 0.14, mat('#1a2a6b'), -4.4, 0.3, 0));
  // Spinner + 3-blade prop.
  const spinner = new THREE.Mesh(
    new THREE.ConeGeometry(0.34, 1.0, 10),
    mat('#2a2f36', { metalness: 0.4 }),
  );
  spinner.geometry.rotateZ(-Math.PI / 2);
  spinner.position.set(5.15, 0, 0);
  g.add(spinner);
  const prop = makeProp(1.7, 3, mat('#222222'));
  prop.position.set(4.85, 0, 0);
  g.add(prop);
  // Retractable gear shown down.
  g.add(landingGear(mat('#3a3226'), 1.2, 1.0, 0.45));
  return { group: g, props: [prop] };
}

const BUILDERS = { wright: buildWright, camel: buildCamel, spirit: buildSpirit, spitfire: buildSpitfire };

export function buildPlane(type) {
  const cfg = PLANES[type];
  const built = BUILDERS[type]();
  built.group.scale.setScalar(cfg.size);
  built.group.traverse((o) => {
    if (o.isMesh) o.castShadow = false;
  });
  return built;
}
