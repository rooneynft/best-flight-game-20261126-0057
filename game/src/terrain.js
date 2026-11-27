// Through the Ages — procedural terrain engine.
// One engine, one parameter set per era: heightfield + painted ground texture
// + sky + light + water. The same heightAt() drives the mesh and the flight
// collision, so what you see is what you can crash into.

import { ERAS, clamp, fbm, hash2, lerp, mulberry32 } from './config.js';

const TEX = 1024;

// Distance from a point to the runway rectangle (0 inside it).
export function runwayDistance(era, x, z) {
  const r = era.runway;
  const a = (r.heading * Math.PI) / 180;
  const dx = x - r.x;
  const dz = z - r.z;
  const lx = dx * Math.cos(a) + dz * Math.sin(a);
  const lz = -dx * Math.sin(a) + dz * Math.cos(a);
  const ox = Math.max(Math.abs(lx) - r.length / 2, 0);
  const oz = Math.max(Math.abs(lz) - r.width / 2, 0);
  return Math.hypot(ox, oz);
}

// The one height function: mesh, collision and decoration all use it.
export function makeHeightAt(era) {
  const seed = era.seed;
  return function heightAt(x, z) {
    let h =
      fbm(x * 0.0016 + seed, z * 0.0016 + seed, 4) * era.amp +
      fbm(x * 0.006 + seed * 2, z * 0.006 + seed * 2, 2) * era.amp2;
    if (era.id === 'kittyhawk') {
      // Soft rolling dunes, no sharp hills.
      h = Math.abs(h) * 0.8 + 1.5;
    }
    // Keep the airfield flat.
    const d = runwayDistance(era, x, z);
    const flat = clamp(d / 70, 0, 1);
    const flatSmooth = flat * flat * (3 - 2 * flat);
    h = lerp(2.0, h, flatSmooth);
    // Sea: east coast, or the Atlantic between two coasts.
    if (era.coastX != null) {
      const sea = clamp((x - (era.coastX - 40)) / 160, 0, 1);
      const seaSmooth = sea * sea * (3 - 2 * sea);
      h = lerp(h, -10, seaSmooth);
      if (era.id === 'dover') {
        // White cliffs: a ridge rising just before the sea.
        const ridge =
          clamp((x - (era.coastX - 170)) / 140, 0, 1) *
          (1 - clamp((x - (era.coastX - 20)) / 30, 0, 1));
        h += ridge * 24;
      }
    }
    if (era.coastX2 != null) {
      const land = clamp((era.coastX2 + 40 - x) / 160, 0, 1);
      const landSmooth = land * land * (3 - 2 * land);
      h = lerp(-10, h, landSmooth);
    }
    return h;
  };
}

function worldToTex(era, x, z) {
  const s = era.size;
  return [((x + s / 2) / s) * TEX, ((z + s / 2) / s) * TEX];
}

// Paint the ground texture: field patches, hedgerow borders, roads, river,
// beach, runway strip, trenches, city blocks. This is what makes the ground
// readable from the chase camera — the trial's smooth green blob had none of it.
function paintGround(era) {
  const canvas = document.createElement('canvas');
  canvas.width = TEX;
  canvas.height = TEX;
  const g = canvas.getContext('2d');
  const p = era.palette;
  const rng = mulberry32(era.seed * 7 + 3);
  const s = era.size;

  g.fillStyle = p.ground;
  g.fillRect(0, 0, TEX, TEX);

  // Field patches: a jittered grid, each cell one of three hues.
  const cell = era.id === 'kittyhawk' ? 150 : 110;
  const hues = [p.fieldA, p.fieldB, p.fieldC];
  for (let gy = 0; gy < s / cell; gy++) {
    for (let gx = 0; gx < s / cell; gx++) {
      const jx = (rng() - 0.5) * 14;
      const jy = (rng() - 0.5) * 14;
      g.fillStyle = hues[Math.floor(rng() * 3)];
      g.fillRect(gx * cell * (TEX / s) + jx, gy * cell * (TEX / s) + jy, cell * (TEX / s), cell * (TEX / s));
    }
  }
  // Hedgerow borders between fields.
  g.strokeStyle = 'rgba(40, 60, 25, 0.55)';
  g.lineWidth = 2;
  for (let i = 0; i <= s / cell; i++) {
    const t = (i * cell * TEX) / s;
    g.beginPath();
    g.moveTo(t, 0);
    g.lineTo(t, TEX);
    g.stroke();
    g.beginPath();
    g.moveTo(0, t);
    g.lineTo(TEX, t);
    g.stroke();
  }

  // Roads: two dirt tracks crossing the map, one past the airfield.
  function road(points) {
    g.strokeStyle = p.road;
    g.lineWidth = 6;
    g.lineJoin = 'round';
    g.beginPath();
    points.forEach(([x, z], i) => {
      const [tx, ty] = worldToTex(era, x, z);
      if (i === 0) g.moveTo(tx, ty);
      else g.lineTo(tx, ty);
    });
    g.stroke();
  }
  if (era.id === 'front' || era.id === 'dover') {
    road([
      [-s / 2, -300],
      [-400, -260],
      [0, -180],
      [500, -260],
      [s / 2, -200],
    ]);
    road([
      [-300, -s / 2],
      [-260, 0],
      [-200, 400],
      [-260, s / 2],
    ]);
  }
  if (era.id === 'kittyhawk') {
    road([
      [-s / 2, 320],
      [0, 280],
      [600, 340],
      [s / 2, 300],
    ]);
  }

  // River (front + kitty hawk + florence): a meandering blue band.
  if (era.id === 'front' || era.id === 'kittyhawk' || era.id === 'florence') {
    g.strokeStyle = p.water;
    g.lineWidth = 12;
    g.lineJoin = 'round';
    g.beginPath();
    const riverZ = era.id === 'front' ? 420 : era.id === 'florence' ? 330 : -420;
    for (let x = -s / 2; x <= s / 2; x += 60) {
      const z = riverZ + Math.sin(x * 0.004 + era.seed) * 90;
      const [tx, ty] = worldToTex(era, x, z);
      if (x === -s / 2) g.moveTo(tx, ty);
      else g.lineTo(tx, ty);
    }
    g.stroke();
  }

  // Sea + beach along the coast lines.
  function paintSea(coastLine, side) {
    const [x0] = worldToTex(era, coastLine, 0);
    g.fillStyle = p.water;
    if (side > 0) g.fillRect(x0, 0, TEX - x0, TEX);
    else g.fillRect(0, 0, x0, TEX);
    g.fillStyle = p.sand;
    if (side > 0) g.fillRect(x0 - 8, 0, 8, TEX);
    else g.fillRect(x0, 0, 8, TEX);
  }
  if (era.coastX != null) paintSea(era.coastX, 1);
  if (era.coastX2 != null) paintSea(era.coastX2, -1);

  // Runway strip: dark asphalt/grass strip with centre dashes.
  const r = era.runway;
  const [rcx, rcy] = worldToTex(era, r.x, r.z);
  const a = (r.heading * Math.PI) / 180;
  const lw = (r.length * TEX) / s;
  const ww = (r.width * TEX) / s;
  g.save();
  g.translate(rcx, rcy);
  g.rotate(a);
  g.fillStyle = '#3d3a36';
  g.fillRect(-lw / 2, -ww / 2, lw, ww);
  g.fillStyle = '#f2f2e8';
  for (let d = -lw / 2 + 8; d < lw / 2 - 8; d += 18) {
    g.fillRect(d, -1.5, 9, 3);
  }
  g.restore();

  // Trench line (front): a dark zigzag scar across the map.
  if (era.id === 'front') {
    g.strokeStyle = '#4a3826';
    g.lineWidth = 7;
    g.beginPath();
    for (let x = -s / 2; x <= s / 2; x += 50) {
      const z = -260 + (hash2(Math.floor(x / 50), 7) - 0.5) * 60;
      const [tx, ty] = worldToTex(era, x, z);
      if (x === -s / 2) g.moveTo(tx, ty);
      else g.lineTo(tx, ty);
    }
    g.stroke();
    // Shell craters near the line.
    g.fillStyle = 'rgba(50, 38, 22, 0.7)';
    for (let i = 0; i < 90; i++) {
      const x = (rng() - 0.5) * s;
      const z = -260 + (rng() - 0.5) * 220;
      const [tx, ty] = worldToTex(era, x, z);
      g.beginPath();
      g.arc(tx, ty, 2 + rng() * 3, 0, Math.PI * 2);
      g.fill();
    }
  }

  // City blocks: grey rectangles clustered at the coasts (atlantic) / village.
  function city(cx, cz, count, spread) {
    g.fillStyle = '#6d6a66';
    for (let i = 0; i < count; i++) {
      const x = cx + (rng() - 0.5) * spread;
      const z = cz + (rng() - 0.5) * spread;
      const [tx, ty] = worldToTex(era, x, z);
      const w = 6 + rng() * 10;
      g.fillRect(tx - w / 2, ty - w / 2, w, w);
    }
  }
  if (era.id === 'atlantic') {
    city(-1650, 0, 60, 260);
    city(1500, 0, 60, 260);
  }
  if (era.id === 'dover') city(-260, 240, 40, 220);
  if (era.id === 'front') city(-420, 320, 34, 200);
  if (era.id === 'florence') city(420, 80, 70, 320);
  if (era.id === 'highalt') city(900, 0, 70, 420);
  if (era.id === 'supersonic') {
    city(-1650, 0, 60, 260);
    city(1500, 0, 60, 260);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function buildSky(era) {
  const group = new THREE.Group();
  const geo = new THREE.SphereGeometry(3200, 24, 16);
  const colors = [];
  const pos = geo.attributes.position;
  const top = new THREE.Color(era.sky.top);
  const mid = new THREE.Color(era.sky.mid);
  const low = new THREE.Color(era.sky.low);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / 3200;
    if (y > 0.25) c.copy(mid).lerp(top, clamp((y - 0.25) / 0.75, 0, 1));
    else if (y > 0) c.copy(low).lerp(mid, clamp(y / 0.25, 0, 1));
    else c.copy(low);
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false });
  group.add(new THREE.Mesh(geo, mat));

  // Sun disc.
  const el = (era.sun.elevation * Math.PI) / 180;
  const az = (era.sun.azimuth * Math.PI) / 180;
  const sunDir = new THREE.Vector3(
    Math.cos(el) * Math.sin(az),
    Math.sin(el),
    Math.cos(el) * Math.cos(az),
  );
  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(110, 24),
    new THREE.MeshBasicMaterial({ color: era.sun.sun, fog: false }),
  );
  sun.position.copy(sunDir).multiplyScalar(2900);
  sun.lookAt(0, 0, 0);
  group.add(sun);

  // Stars: only where the sky is dark enough (the stratosphere).
  if (era.stars) {
    const starCount = 500;
    const positions = new Float32Array(starCount * 3);
    const srng = mulberry32(era.seed * 17 + 1);
    for (let i = 0; i < starCount; i++) {
      const a = srng() * Math.PI * 2;
      const e = Math.asin(srng() * 0.95 + 0.05);
      const r = 3000;
      positions[i * 3] = Math.cos(e) * Math.cos(a) * r;
      positions[i * 3 + 1] = Math.sin(e) * r;
      positions[i * 3 + 2] = Math.cos(e) * Math.sin(a) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: '#ffffff', size: 2.2, sizeAttenuation: false, fog: false }),
    );
    group.add(stars);
  }
  return { group, sunDir };
}

function buildClouds(era) {
  const group = new THREE.Group();
  const rng = mulberry32(era.seed * 13 + 5);
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, metalness: 0 });
  for (let i = 0; i < era.clouds; i++) {
    const cloud = new THREE.Group();
    const puffs = 3 + Math.floor(rng() * 3);
    for (let j = 0; j < puffs; j++) {
      const r = 18 + rng() * 26;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), mat);
      puff.position.set((rng() - 0.5) * 90, (rng() - 0.5) * 10, (rng() - 0.5) * 40);
      puff.scale.y = 0.45;
      cloud.add(puff);
    }
    const base = era.cloudBase ?? 150;
    cloud.position.set((rng() - 0.5) * era.size * 0.9, base + rng() * 90, (rng() - 0.5) * era.size * 0.9);
    group.add(cloud);
  }
  return group;
}

// Build the whole era world. Returns the group plus the shared heightAt.
export function buildTerrain(eraId) {
  const era = ERAS[eraId];
  const heightAt = makeHeightAt(era);
  const group = new THREE.Group();

  // Lights: strong sun + a cool fill from the opposite side, so the plane's
  // shadow side stays readable (the trial's Spitfire went dark there).
  const hemi = new THREE.HemisphereLight(era.sky.mid, era.palette.ground, 0.95);
  group.add(hemi);
  const sky = buildSky(era);
  const { sunDir } = sky;
  const sun = new THREE.DirectionalLight(era.sun.color, era.sun.intensity);
  sun.position.copy(sunDir).multiplyScalar(600);
  group.add(sun);
  const fill = new THREE.DirectionalLight('#bcd0e0', 0.75);
  fill.position.copy(sunDir).multiplyScalar(-400);
  fill.position.y = 260;
  group.add(fill);

  group.add(sky.group);
  group.add(buildClouds(era));

  // Ground mesh.
  const segs = 110;
  const geo = new THREE.PlaneGeometry(era.size, era.size, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    p.setY(i, heightAt(p.getX(i), p.getZ(i)));
  }
  geo.computeVertexNormals();
  const ground = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ map: paintGround(era), roughness: 1, metalness: 0 }),
  );
  group.add(ground);

  // Water plane.
  if (era.coastX != null || era.coastX2 != null) {
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(era.size * 1.6, era.size * 1.6),
      new THREE.MeshStandardMaterial({
        color: era.palette.water,
        roughness: 0.25,
        metalness: 0.1,
        transparent: true,
        opacity: 0.88,
      }),
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = era.waterLevel;
    group.add(water);
  }

  return { group, heightAt, era };
}

// ---------------------------------------------------------------------------
// Decorations + landmarks: trees, houses, hay bales, windsock, hangar,
// observation balloon, Dover castle, radar masts, Eiffel Tower, skyline.
// All placed from the seeded rng, kept clear of the runway.
// ---------------------------------------------------------------------------

function clearOfRunway(era, x, z, margin) {
  return runwayDistance(era, x, z) > margin;
}

function scatterPos(era, rng, margin) {
  for (let tries = 0; tries < 24; tries++) {
    const x = (rng() - 0.5) * era.size * 0.94;
    const z = (rng() - 0.5) * era.size * 0.94;
    if (clearOfRunway(era, x, z, margin)) return [x, z];
  }
  return null;
}

export function buildDecor(era, heightAt) {
  const group = new THREE.Group();
  const rng = mulberry32(era.seed * 31 + 11);
  const dummy = new THREE.Object3D();

  // Trees: instanced cones on short trunks.
  if (era.trees > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.5, 0.7, 3, 5);
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#5a4028', roughness: 1 });
    const coneGeo = new THREE.ConeGeometry(3.2, 9, 6);
    const coneMat = new THREE.MeshStandardMaterial({ color: '#2f5426', roughness: 1 });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, era.trees);
    const cones = new THREE.InstancedMesh(coneGeo, coneMat, era.trees);
    let placed = 0;
    for (let i = 0; i < era.trees; i++) {
      const pos = scatterPos(era, rng, 30);
      if (!pos) break;
      const [x, z] = pos;
      const y = heightAt(x, z);
      if (y < 0.5) continue; // not in the sea
      const s = 0.7 + rng() * 0.9;
      dummy.position.set(x, y + 1.5 * s, z);
      dummy.scale.setScalar(s);
      dummy.rotation.y = rng() * Math.PI * 2;
      dummy.updateMatrix();
      trunks.setMatrixAt(placed, dummy.matrix);
      dummy.position.y = y + (3 + 4.5) * s;
      dummy.updateMatrix();
      cones.setMatrixAt(placed, dummy.matrix);
      placed++;
    }
    trunks.count = placed;
    cones.count = placed;
    group.add(trunks);
    group.add(cones);
  }

  // Houses: instanced boxes with pyramid roofs, clustered near villages.
  if (era.houses > 0) {
    const bodyGeo = new THREE.BoxGeometry(7, 4.5, 6);
    const bodyMat = new THREE.MeshStandardMaterial({ color: '#b8a888', roughness: 1 });
    const roofGeo = new THREE.ConeGeometry(5.4, 3, 4);
    const roofMat = new THREE.MeshStandardMaterial({ color: '#7a4a34', roughness: 1 });
    const bodies = new THREE.InstancedMesh(bodyGeo, bodyMat, era.houses);
    const roofs = new THREE.InstancedMesh(roofGeo, roofMat, era.houses);
    const centres =
      era.id === 'atlantic'
        ? [
            [-1650, 0],
            [1500, 0],
          ]
        : era.id === 'dover'
          ? [[-260, 240]]
          : era.id === 'front'
            ? [[-420, 320]]
            : era.id === 'florence'
              ? [[420, 80]]
              : era.id === 'highalt'
                ? [[900, 0]]
                : era.id === 'supersonic'
                  ? [
                      [-1650, 0],
                      [1500, 0],
                    ]
                  : [[-500, 300]];
    let placed = 0;
    for (let i = 0; i < era.houses; i++) {
      const c = centres[i % centres.length];
      const x = c[0] + (rng() - 0.5) * 220;
      const z = c[1] + (rng() - 0.5) * 220;
      if (!clearOfRunway(era, x, z, 26)) continue;
      const y = heightAt(x, z);
      if (y < 0.5) continue;
      dummy.position.set(x, y + 2.2, z);
      dummy.rotation.y = rng() * Math.PI;
      dummy.scale.setScalar(0.8 + rng() * 0.5);
      dummy.updateMatrix();
      bodies.setMatrixAt(placed, dummy.matrix);
      dummy.position.y = y + 4.5 * dummy.scale.x + 1.4;
      dummy.rotation.y += Math.PI / 4;
      dummy.updateMatrix();
      roofs.setMatrixAt(placed, dummy.matrix);
      placed++;
    }
    bodies.count = placed;
    roofs.count = placed;
    group.add(bodies);
    group.add(roofs);
  }

  // Hay bales: small instanced cylinders in the fields.
  if (era.id === 'front' || era.id === 'dover') {
    const baleGeo = new THREE.CylinderGeometry(1.6, 1.6, 2.4, 8);
    const baleMat = new THREE.MeshStandardMaterial({ color: '#c8a452', roughness: 1 });
    const bales = new THREE.InstancedMesh(baleGeo, baleMat, 46);
    let placed = 0;
    for (let i = 0; i < 46; i++) {
      const pos = scatterPos(era, rng, 24);
      if (!pos) break;
      const [x, z] = pos;
      const y = heightAt(x, z);
      if (y < 0.5) continue;
      dummy.position.set(x, y + 1.1, z);
      dummy.rotation.set(Math.PI / 2, 0, rng() * Math.PI);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      bales.setMatrixAt(placed, dummy.matrix);
      placed++;
    }
    bales.count = placed;
    group.add(bales);
  }

  // Windsock at the airfield.
  const r = era.runway;
  const sockBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.25, 0.35, 9, 6),
    new THREE.MeshStandardMaterial({ color: '#888888', roughness: 0.8 }),
  );
  sockBase.position.set(r.x + 24, heightAt(r.x + 24, r.z + 18) + 4.5, r.z + 18);
  group.add(sockBase);
  const sock = new THREE.Mesh(
    new THREE.ConeGeometry(1.4, 5, 8),
    new THREE.MeshStandardMaterial({ color: '#e8641e', roughness: 0.7 }),
  );
  sock.rotation.z = Math.PI / 2;
  sock.position.set(r.x + 24, heightAt(r.x + 24, r.z + 18) + 8.6, r.z + 18);
  group.add(sock);

  // Hangar tent at Kitty Hawk.
  if (era.id === 'kittyhawk') {
    const tent = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(16, 5, 12),
      new THREE.MeshStandardMaterial({ color: '#c9b896', roughness: 1 }),
    );
    base.position.y = 2.5;
    const roof = new THREE.Mesh(
      new THREE.CylinderGeometry(6, 6, 16, 12, 1, false, 0, Math.PI),
      new THREE.MeshStandardMaterial({ color: '#a89468', roughness: 1 }),
    );
    roof.rotation.z = Math.PI / 2;
    roof.rotation.y = Math.PI / 2;
    roof.position.y = 5;
    tent.add(base);
    tent.add(roof);
    tent.position.set(r.x - 40, heightAt(r.x - 40, r.z - 40), r.z - 40);
    group.add(tent);
  }

  // Observation balloon over the front line.
  if (era.id === 'front') {
    const balloon = new THREE.Group();
    const bag = new THREE.Mesh(
      new THREE.SphereGeometry(11, 14, 10),
      new THREE.MeshStandardMaterial({ color: '#8a8468', roughness: 0.9 }),
    );
    bag.scale.set(1, 1.25, 1);
    const basket = new THREE.Mesh(
      new THREE.BoxGeometry(3, 2, 3),
      new THREE.MeshStandardMaterial({ color: '#5a4028', roughness: 1 }),
    );
    basket.position.y = -15;
    balloon.add(bag);
    balloon.add(basket);
    balloon.position.set(120, heightAt(120, -260) + 120, -260);
    group.add(balloon);
  }

  // Dover: castle keep on the hill by the cliffs + radar masts + barrage balloons.
  if (era.id === 'dover') {
    const keep = new THREE.Group();
    const stone = new THREE.MeshStandardMaterial({ color: '#9a938a', roughness: 1 });
    const tower = new THREE.Mesh(new THREE.BoxGeometry(16, 22, 16), stone);
    tower.position.y = 11;
    keep.add(tower);
    for (let i = 0; i < 4; i++) {
      const cren = new THREE.Mesh(new THREE.BoxGeometry(3, 2.5, 3), stone);
      cren.position.set(i < 2 ? -6.5 : 6.5, 23, i % 2 === 0 ? -6.5 : 6.5);
      keep.add(cren);
    }
    const flag = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 7, 0.3),
      new THREE.MeshStandardMaterial({ color: '#444444' }),
    );
    flag.position.y = 25;
    keep.add(flag);
    const flagCloth = new THREE.Mesh(
      new THREE.BoxGeometry(4, 2.4, 0.1),
      new THREE.MeshStandardMaterial({ color: '#a02020', side: THREE.DoubleSide }),
    );
    flagCloth.position.set(2.2, 27, 0);
    keep.add(flagCloth);
    keep.position.set(430, heightAt(430, 180), 180);
    group.add(keep);

    const mastMat = new THREE.MeshStandardMaterial({ color: '#777777', roughness: 0.6, metalness: 0.5 });
    for (const [mx, mz] of [
      [380, -120],
      [300, 60],
      [460, -40],
    ]) {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.4, 42, 6), mastMat);
      mast.position.set(mx, heightAt(mx, mz) + 21, mz);
      group.add(mast);
      const cross = new THREE.Mesh(new THREE.BoxGeometry(14, 0.8, 0.8), mastMat);
      cross.position.set(mx, heightAt(mx, mz) + 38, mz);
      group.add(cross);
    }

    const balloonMat = new THREE.MeshStandardMaterial({ color: '#b8b0a0', roughness: 0.9 });
    for (const [bx, bz] of [
      [520, -160],
      [560, 120],
      [480, 320],
    ]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(7, 10, 8), balloonMat);
      b.scale.set(1, 1.3, 1);
      b.position.set(bx, 150, bz);
      group.add(b);
    }
  }

  // Atlantic: New York skyline at the west edge, Eiffel Tower at Paris.
  if (era.id === 'atlantic') {
    const skyMat = new THREE.MeshStandardMaterial({ color: '#4a4a55', roughness: 0.9 });
    for (let i = 0; i < 14; i++) {
      const h = 40 + rng() * 90;
      const tower = new THREE.Mesh(new THREE.BoxGeometry(14, h, 14), skyMat);
      tower.position.set(-1720 + (i % 7) * 26, heightAt(-1720 + (i % 7) * 26, -90 + Math.floor(i / 7) * 70) + h / 2, -90 + Math.floor(i / 7) * 70);
      group.add(tower);
    }
    // Eiffel Tower: four legs, two platforms, a spire.
    const iron = new THREE.MeshStandardMaterial({ color: '#5a4632', roughness: 0.8, metalness: 0.3 });
    const eiffel = new THREE.Group();
    for (const [sx, sz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 2.2, 62, 6), iron);
      leg.position.set(sx * 13, 31, sz * 13);
      leg.rotation.z = -sx * 0.22;
      leg.rotation.x = sz * 0.22;
      eiffel.add(leg);
    }
    const plat1 = new THREE.Mesh(new THREE.BoxGeometry(34, 3, 34), iron);
    plat1.position.y = 30;
    const plat2 = new THREE.Mesh(new THREE.BoxGeometry(20, 3, 20), iron);
    plat2.position.y = 52;
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.6, 22, 6), iron);
    spire.position.y = 64;
    eiffel.add(plat1);
    eiffel.add(plat2);
    eiffel.add(spire);
    eiffel.position.set(1500, heightAt(1500, 0), 0);
    group.add(eiffel);
  }

  // Florence: the Duomo with its great dome, Giotto's bell tower, and the
  // Palazzo Vecchio tower — plus cypress trees and the Ponte Vecchio.
  if (era.id === 'florence') {
    const stone = new THREE.MeshStandardMaterial({ color: '#d8c9a8', roughness: 1 });
    const terra = new THREE.MeshStandardMaterial({ color: '#a8542e', roughness: 1 });
    const marble = new THREE.MeshStandardMaterial({ color: '#e8e0d0', roughness: 0.9 });
    // Duomo: drum + dome + lantern, right on the ring path.
    const duomo = new THREE.Group();
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, 12, 12), marble);
    drum.position.y = 6;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(16, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), terra);
    dome.position.y = 12;
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(2, 2.5, 6, 8), marble);
    lantern.position.y = 30;
    duomo.add(drum);
    duomo.add(dome);
    duomo.add(lantern);
    duomo.position.set(420, heightAt(420, 80), 80);
    group.add(duomo);
    // Giotto's campanile: tall slim tower beside the Duomo.
    const tower = new THREE.Mesh(new THREE.BoxGeometry(8, 46, 8), marble);
    tower.position.set(392, heightAt(392, 80) + 23, 80);
    group.add(tower);
    // Palazzo Vecchio: crenellated tower across the square.
    const palazzo = new THREE.Group();
    const pbase = new THREE.Mesh(new THREE.BoxGeometry(18, 14, 14), stone);
    pbase.position.y = 7;
    const ptower = new THREE.Mesh(new THREE.BoxGeometry(7, 30, 7), stone);
    ptower.position.set(0, 29, 0);
    palazzo.add(pbase);
    palazzo.add(ptower);
    palazzo.position.set(470, heightAt(470, 140), 140);
    group.add(palazzo);
    // Cypress trees: tall thin cones in a row along the road to the city.
    const cypGeo = new THREE.ConeGeometry(1.6, 15, 6);
    const cypMat = new THREE.MeshStandardMaterial({ color: '#1e3d1e', roughness: 1 });
    for (let i = 0; i < 14; i++) {
      const cx = 120 + i * 42;
      const cz = 170 + (i % 2) * 14;
      const cyp = new THREE.Mesh(cypGeo, cypMat);
      cyp.position.set(cx, heightAt(cx, cz) + 7, cz);
      group.add(cyp);
    }
    // Ponte Vecchio: a low bridge with little shops, over the Arno.
    const bridge = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(9, 2, 46), stone);
    deck.position.y = 3;
    bridge.add(deck);
    for (const pz of [-14, 14]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(8, 5, 4), stone);
      pier.position.set(0, 0.5, pz);
      bridge.add(pier);
    }
    for (let i = -2; i <= 2; i++) {
      const shop = new THREE.Mesh(new THREE.BoxGeometry(7, 3.5, 6), terra);
      shop.position.set(0, 5.5, i * 9);
      bridge.add(shop);
    }
    bridge.position.set(420, heightAt(420, 330), 330);
    group.add(bridge);
  }

  // High over Europe: the target factory — smokestacks, sheds, flak towers.
  if (era.id === 'highalt') {
    const brick = new THREE.MeshStandardMaterial({ color: '#7a4a38', roughness: 1 });
    const steel = new THREE.MeshStandardMaterial({ color: '#5a5a5a', roughness: 0.7, metalness: 0.3 });
    for (const [sx, sz] of [
      [880, -40],
      [920, 30],
    ]) {
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(3, 4.5, 34, 10), brick);
      stack.position.set(sx, heightAt(sx, sz) + 17, sz);
      group.add(stack);
      const smoke = new THREE.Mesh(
        new THREE.SphereGeometry(6, 8, 6),
        new THREE.MeshStandardMaterial({ color: '#c8c8c8', roughness: 1, transparent: true, opacity: 0.55 }),
      );
      smoke.position.set(sx, heightAt(sx, sz) + 38, sz);
      group.add(smoke);
    }
    for (let i = 0; i < 4; i++) {
      const shed = new THREE.Mesh(new THREE.BoxGeometry(26, 8, 16), steel);
      shed.position.set(860 + i * 30, heightAt(860 + i * 30, 60) + 4, 60);
      group.add(shed);
    }
    for (const [tx, tz] of [
      [760, 120],
      [1040, -120],
    ]) {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(14, 18, 14), new THREE.MeshStandardMaterial({ color: '#6a6a66', roughness: 1 }));
      tower.position.set(tx, heightAt(tx, tz) + 9, tz);
      group.add(tower);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 8, 6), steel);
      barrel.position.set(tx, heightAt(tx, tz) + 21, tz);
      group.add(barrel);
    }
  }

  // Above the clouds: London at the west coast, New York at the east.
  if (era.id === 'supersonic') {
    const skyMat = new THREE.MeshStandardMaterial({ color: '#4a4a55', roughness: 0.9 });
    for (let i = 0; i < 14; i++) {
      const h = 40 + rng() * 90;
      const tower = new THREE.Mesh(new THREE.BoxGeometry(14, h, 14), skyMat);
      tower.position.set(1500 + (i % 7) * 26, heightAt(1500 + (i % 7) * 26, -90 + Math.floor(i / 7) * 70) + h / 2, -90 + Math.floor(i / 7) * 70);
      group.add(tower);
    }
    // Big Ben: clock tower with a pale face, at the London end.
    const ben = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(12, 60, 12), new THREE.MeshStandardMaterial({ color: '#8a7a5a', roughness: 1 }));
    shaft.position.y = 30;
    const face = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 0.5), new THREE.MeshStandardMaterial({ color: '#f2ead8', roughness: 0.8 }));
    face.position.set(0, 52, 6.2);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(7, 14, 4), new THREE.MeshStandardMaterial({ color: '#3a5a3a', roughness: 1 }));
    spire.position.y = 67;
    spire.rotation.y = Math.PI / 4;
    ben.add(shaft);
    ben.add(face);
    ben.add(spire);
    ben.position.set(-1650, heightAt(-1650, 0), 0);
    group.add(ben);
  }

  return group;
}
