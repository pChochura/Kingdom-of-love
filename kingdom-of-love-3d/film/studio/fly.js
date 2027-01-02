// The free camera: it flies where no player can, with the keys and the mouse.
const KEYS = { KeyW: ['ahead', 1], KeyS: ['ahead', -1], KeyD: ['side', 1], KeyA: ['side', -1], KeyE: ['up', 1], KeyQ: ['up', -1], KeyC: ['roll', 1], KeyZ: ['roll', -1], Equal: ['zoom', 1], Minus: ['zoom', -1] };
const LOW = 0.12, HIGH = 90, FAR = 110, clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** over: what the mouse moves on. free(): whether it may take the camera now. onMove(): it has just been moved. onClick(e): pressed without moving. */
export function createFlight(over, { free, onMove, onClick }) {
  const pose = { at: [0, 8, 12], yaw: 0, pitch: -0.5, roll: 0, fov: 40 }, held = new Set(), speed = { ahead: 0, side: 0, up: 0, roll: 0, zoom: 0 }; let fast = 1, drag = null;
  /** Goes by so much: ahead is where the camera looks, side and up are level with the picture. */
  function go(ahead, side, up) {
    const { at, yaw, pitch } = pose, cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw);
    at[0] = clamp(at[0] - sy * cp * ahead + cy * side + sy * sp * up, -FAR, FAR); at[1] = clamp(at[1] + sp * ahead + cp * up, LOW, HIGH); at[2] = clamp(at[2] - cy * cp * ahead - sy * side + cy * sp * up, -FAR, FAR);
  }
  /** Slow close to the ground, where everything is small. */
  const reach = () => 0.5 + pose.at[1] * 0.45;
  over.addEventListener('pointerdown', e => { if (!free(e)) return; over.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, far: 0, pan: e.button !== 0 }; });
  over.addEventListener('pointermove', e => {
    if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.far += Math.hypot(dx, dy); Object.assign(drag, { x: e.clientX, y: e.clientY }); if (drag.far < 4) return;
    onMove(); const per = pose.fov * Math.PI / 180 / over.clientHeight;
    if (drag.pan) go(0, -dx * per * reach() * 3, dy * per * reach() * 3); else { pose.yaw += dx * per; pose.pitch = clamp(pose.pitch + dy * per, -1.5, 1.5); }
  });
  for (const end of ['pointerup', 'pointercancel']) over.addEventListener(end, e => { if (drag && drag.far < 4 && end === 'pointerup' && e.button === 0) onClick(e); drag = null; });
  over.addEventListener('contextmenu', e => e.preventDefault());
  over.addEventListener('wheel', e => { e.preventDefault(); onMove(); go(-clamp(e.deltaY, -120, 120) * 0.004 * reach(), 0, 0); }, { passive: false });
  return {
    pose,
    set(p) { Object.assign(pose, { at: [...p.at], yaw: p.yaw, pitch: p.pitch, roll: p.roll, fov: p.fov }); },
    /** Returns whether the key belongs to the camera. */
    key(e, down) { fast = e.shiftKey ? 3 : e.altKey ? 0.25 : 1; if (!KEYS[e.code]) return false; if (down) held.add(e.code); else held.delete(e.code); return true; },
    /** Stands still at once. */ rest() { held.clear(); drag = null; for (const k in speed) speed[k] = 0; },
    /** Every picture. It gathers and loses speed softly. */
    update(dt) {
      const want = { ahead: 0, side: 0, up: 0, roll: 0, zoom: 0 }; for (const k of held) want[KEYS[k][0]] += KEYS[k][1];
      const soft = 1 - Math.exp(-dt * 9); let moving = false; for (const k in speed) { speed[k] += (want[k] - speed[k]) * soft; if (Math.abs(speed[k]) < 0.002) speed[k] = 0; else moving = true; }
      if (!moving) return; onMove();
      const far = dt * fast * reach() * 1.6; go(speed.ahead * far, speed.side * far, speed.up * far);
      pose.roll = clamp(pose.roll + speed.roll * dt * 0.5, -Math.PI, Math.PI); pose.fov = clamp(pose.fov * (1 - speed.zoom * dt * 0.7), 8, 90);
    },
  };
}
