// Through the Ages — flight model.
// Arcade physics with one rule per plane: each aircraft has its own speed,
// climb, turn and stall, so flying the Wright Flyer feels nothing like
// flying the Spitfire. Nose along +X; heading 0 flies east.

import { clamp, lerp } from './config.js';

export function createFlight(planeCfg, heightAt, waterLevel, runway) {
  const gearH = 1.7 * planeCfg.size;
  const state = {
    pos: { x: 0, y: 0, z: 0 },
    heading: 0,
    pitch: 0,
    roll: 0,
    speed: 0,
    throttle: 0,
    fuel: 100,
    integrity: 100,
    onGround: true,
    airborne: false,
    crashed: false,
    landed: false,
    maxDistance: 0,
    startX: 0,
    vy: 0,
    time: 0,
    takeoffTime: -10,
    grace: 0,
  };

  function reset() {
    const a = (runway.heading * Math.PI) / 180;
    // Start at the west end of the runway, facing along it.
    const sx = runway.x - Math.cos(a) * (runway.length / 2 - 14);
    const sz = runway.z + Math.sin(a) * (runway.length / 2 - 14);
    state.pos.x = sx;
    state.pos.z = sz;
    state.pos.y = heightAt(sx, sz) + gearH;
    state.heading = runway.heading === 0 ? 0 : a;
    state.pitch = 0;
    state.roll = 0;
    state.speed = 0;
    state.throttle = 0;
    state.fuel = 100;
    state.integrity = 100;
    state.onGround = true;
    state.airborne = false;
    state.crashed = false;
    state.landed = false;
    state.maxDistance = 0;
    state.startX = sx;
    state.vy = 0;
    state.time = 0;
    state.takeoffTime = -10;
    state.grace = 0;
  }

  function forward() {
    const cp = Math.cos(state.pitch);
    return {
      x: Math.cos(state.heading) * cp,
      y: Math.sin(state.pitch),
      z: -Math.sin(state.heading) * cp,
    };
  }

  function step(dt, input) {
    if (state.crashed) return;
    state.time += dt;
    state.grace = Math.max(0, state.grace - dt);

    // Throttle.
    if (input.throttleUp) state.throttle = clamp(state.throttle + dt * 0.7, 0, 1);
    if (input.throttleDown) state.throttle = clamp(state.throttle - dt * 0.9, 0, 1);
    if (state.fuel <= 0) state.throttle = 0;

    // Pitch: ArrowUp climbs (arcade, not sim-stick).
    if (input.pitchUp) state.pitch = clamp(state.pitch + dt * planeCfg.pitchRate, -0.55, 0.55);
    if (input.pitchDown) state.pitch = clamp(state.pitch - dt * planeCfg.pitchRate, -0.55, 0.55);
    if (!input.pitchUp && !input.pitchDown) state.pitch *= Math.max(0, 1 - dt * 0.35);

    // Roll: banks, auto-levels when released.
    if (input.rollLeft) state.roll = clamp(state.roll - dt * 1.9, -0.9, 0.9);
    if (input.rollRight) state.roll = clamp(state.roll + dt * 1.9, -0.9, 0.9);
    if (!input.rollLeft && !input.rollRight) state.roll *= Math.max(0, 1 - dt * 1.4);

    // Banked turn: banking right (roll > 0) turns right (heading decreases).
    const speedFactor = clamp(state.speed / planeCfg.maxSpeed, 0.25, 1);
    state.heading -= planeCfg.turnRate * Math.sin(state.roll) * speedFactor * dt;
    if (input.rudderLeft) state.heading += 0.3 * dt;
    if (input.rudderRight) state.heading -= 0.3 * dt;

    // Speed: thrust minus quadratic drag; terminal speed is maxSpeed.
    const thrust = state.throttle * planeCfg.accel;
    const dragK = planeCfg.accel / (planeCfg.maxSpeed * planeCfg.maxSpeed);
    const drag = dragK * state.speed * state.speed;
    state.speed = Math.max(0, state.speed + (thrust - drag) * dt);

    // Lift: needs speed above stall; below it the plane sinks.
    const lift = clamp(
      (state.speed - planeCfg.stallSpeed * 0.6) / (planeCfg.maxSpeed - planeCfg.stallSpeed * 0.6),
      0,
      1,
    );
    const f = forward();
    let vy = state.speed * f.y * lift;
    vy -= (1 - lift) * 2.0;
    if (state.speed < planeCfg.stallSpeed * 0.6) vy -= 1.5;
    state.vy = vy;

    state.pos.x += f.x * state.speed * dt;
    state.pos.z += f.z * state.speed * dt;
    state.pos.y += vy * dt;

    // Fuel burn: full throttle drinks the tank.
    state.fuel = Math.max(0, state.fuel - planeCfg.fuelDrain * (0.25 + state.throttle) * dt);

    // Distance from the start line (the Wright mission scores on it).
    state.maxDistance = Math.max(state.maxDistance, state.pos.x - state.startX);

    // Ground + water.
    const groundY = heightAt(state.pos.x, state.pos.z) + gearH;
    const overWater = heightAt(state.pos.x, state.pos.z) < waterLevel;
    if (state.onGround) {
      state.pos.y = groundY;
      if (state.speed >= planeCfg.takeoffSpeed && state.pitch > 0.04) {
        state.onGround = false;
        state.airborne = true;
        state.landed = false;
        state.takeoffTime = state.time;
        state.grace = 1.5;
      }
    } else if (state.pos.y <= groundY) {
      state.pos.y = groundY;
      // Right after liftoff the plane may sink back for a beat: bounce,
      // never land or crash. A real landing needs 4 s of flight first.
      const canLand = state.time - state.takeoffTime > 4;
      if (state.grace > 0 || !canLand) {
        // keep flying, just don't sink through the ground
      } else {
        const onRunway =
          Math.abs(state.pos.z - runway.z) < runway.width / 2 + 8 &&
          Math.abs(state.pos.x - runway.x) < runway.length / 2 + 8;
        if (onRunway && Math.abs(vy) < 4.5 && Math.abs(state.roll) < 0.3 && state.speed < planeCfg.maxSpeed * 0.75) {
          state.landed = true;
          state.onGround = true;
          state.speed *= 0.5;
        } else {
          state.crashed = true;
        }
      }
    }
    if (!state.crashed && overWater && state.pos.y <= waterLevel + 0.9) {
      state.crashed = true; // ditched in the sea
    }
    if (state.landed && state.throttle < 0.4) {
      // Rolling out after landing: bleed speed, wings level.
      state.speed = Math.max(0, state.speed - 14 * dt);
      state.pitch = 0;
      state.roll = 0;
    }
  }

  // Autopilot: steer toward a target point (used by the demo and the shots).
  // Returns the input object for this frame.
  function autopilot(target, dt) {
    const input = {
      throttleUp: false,
      throttleDown: false,
      pitchUp: false,
      pitchDown: false,
      rollLeft: false,
      rollRight: false,
      rudderLeft: false,
      rudderRight: false,
    };
    if (state.crashed || state.landed) return input;
    const dx = target.x - state.pos.x;
    const dz = target.z - state.pos.z;
    const desiredHeading = Math.atan2(-dz, dx);
    let err = desiredHeading - state.heading;
    while (err > Math.PI) err -= Math.PI * 2;
    while (err < -Math.PI) err += Math.PI * 2;
    // Bank toward the heading error (err > 0 means turn left -> roll negative).
    const wantRoll = clamp(-err * 1.4, -0.7, 0.7);
    if (wantRoll < state.roll - 0.06) input.rollLeft = true;
    else if (wantRoll > state.roll + 0.06) input.rollRight = true;
    // Pitch toward the target altitude.
    const altErr = (target.y ?? 60) - state.pos.y;
    if (state.onGround) {
      input.throttleUp = true;
      if (state.speed > planeCfg.takeoffSpeed * 0.95) input.pitchUp = true;
    } else {
      // Climb hard when far from the target altitude; ease onto it when
      // close, so fast planes stop porpoising through rings. The ease-in
      // zone scales with speed (a jet needs more room to level off).
      const easeZone = Math.max(12, state.speed * 0.25);
      if (altErr > easeZone) input.pitchUp = true;
      else if (altErr < -easeZone) input.pitchDown = true;
      else {
        const wantPitch = clamp(altErr * 0.02, -0.55, 0.55);
        if (state.pitch < wantPitch - 0.04) input.pitchUp = true;
        else if (state.pitch > wantPitch + 0.04) input.pitchDown = true;
      }
      if (state.speed < planeCfg.maxSpeed * 0.72) input.throttleUp = true;
      else if (state.speed > planeCfg.maxSpeed * 0.85) input.throttleDown = true;
    }
    return input;
  }

  reset();
  return { state, reset, step, autopilot, forward, gearH };
}
