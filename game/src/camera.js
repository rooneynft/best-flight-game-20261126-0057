// Through the Ages — chase camera.
// Sits behind and above the plane, looks ahead and slightly down so the
// ground fills the frame (the trial's camera was too flat: sky took 55%).

export function createChaseCamera(camera) {
  let snapped = false;

  function update(flight, planeSize, dt) {
    const s = flight.state;
    const f = {
      x: Math.cos(s.heading),
      y: 0,
      z: -Math.sin(s.heading),
    };
    // Further back and higher at speed, closer on the ground.
    const dist = 15 * planeSize + Math.min(10, s.speed * 0.09);
    const height = 4.5 * planeSize + Math.min(3, s.speed * 0.03);
    const desired = {
      x: s.pos.x - f.x * dist,
      y: s.pos.y + height,
      z: s.pos.z - f.z * dist,
    };
    // Never go under the terrain.
    if (desired.y < s.pos.y + 2.5) desired.y = s.pos.y + 2.5;
    if (!snapped || dt <= 0) {
      camera.position.set(desired.x, desired.y, desired.z);
      snapped = true;
    } else {
      const k = 1 - Math.exp(-dt * 5.5);
      camera.position.x += (desired.x - camera.position.x) * k;
      camera.position.y += (desired.y - camera.position.y) * k;
      camera.position.z += (desired.z - camera.position.z) * k;
    }
    // Look ahead and a touch down: ground in the lower two thirds.
    camera.lookAt(s.pos.x + f.x * 34, s.pos.y - 3, s.pos.z + f.z * 34);
  }

  function snap() {
    snapped = false;
  }

  return { update, snap };
}
