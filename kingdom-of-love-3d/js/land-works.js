// Land out of the sea, to look at: the building sites that stand in the water until the night, and how the ground climbs out of it in the morning. What is made and when is up to filling.js.
import * as THREE from 'three';
import { PALETTE as P, ball, bake, box, cone, cyl, prism, rngFrom } from './kit.js';

const SEA = -0.55, SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, keyOf = (x, y) => `${x},${y}`;

/** A tile that is being filled: earth and rocks that just break the surface, and stakes with a rail wherever open water is beside it. open: a bit for each of SIDES. */
function site(open, seed) {
  const r = rngFrom(seed * 131 + 7), g = new THREE.Group(), low = -0.95;
  g.add(ball(0.36, P.sand, [(r() - 0.5) * 0.16, -0.62, (r() - 0.5) * 0.16], { scale: [1.12, 0.62, 1], rot: [0, r() * 6, 0] }), ball(0.2, P.soil, [(r() - 0.5) * 0.3, -0.42, (r() - 0.5) * 0.3], { scale: [1.1, 0.7, 1], rot: [0, r() * 6, 0] }));
  for (let i = 0; i < 4; i++) { const a = i * 1.57 + r() * 1.2, d = 0.26 + r() * 0.1; g.add(ball(0.07 + r() * 0.05, r() < 0.5 ? P.stone : P.stoneDark, [Math.cos(a) * d, -0.53 + r() * 0.04, Math.sin(a) * d], { detail: 0, rot: [r() * 3, r() * 3, 0] })); }
  SIDES.forEach(([dx, dz], i) => {
    if (!(open >> i & 1)) return;
    const spot = (k, y) => [dx * 0.46 - dz * k, y, dz * 0.46 + dx * k];
    for (const k of [-0.42, -0.14, 0.14, 0.42]) { const h = 0.72 + r() * 0.12; g.add(cyl(0.032, 0.038, h, r() < 0.5 ? P.wood : P.woodDark, spot(k, low), { sides: 6, rot: [(r() - 0.5) * 0.08, 0, (r() - 0.5) * 0.08] })); }
    g.add(box(dx ? 0.03 : 0.98, 0.045, dx ? 0.98 : 0.03, P.woodLight, spot(0, -0.36)));
  });
  if (seed === 0) g.add(cyl(0.018, 0.022, 0.95, P.woodDark, [0.05, -0.5, 0.05], { sides: 6 }), prism([[0, 0], [0.26, 0.08], [0, 0.16]], 0.02, P.roofRed, [0.07, 0.27, 0.05]));
  if (seed === 1) g.add(box(0.3, 0.05, 0.42, P.woodLight, [-0.12, -0.32, 0.08], { rot: [0, 0.5, 0.06] }), box(0.15, 0.14, 0.15, P.wood, [-0.12, -0.27, 0.06], { rot: [0, 0.2, 0] }));
  if (seed === 2) g.add(cone(0.2, 0.2, P.sand, [0.1, -0.36, -0.08], { sides: 7 }), cyl(0.012, 0.012, 0.36, P.woodLight, [0.14, -0.3, -0.02], { sides: 5, rot: [0.35, 0, 0.3] }));
  return bake(g);
}
/** The sites in the scene. layer: what draws the buildings, see figures.js. half: from the numbers of tiles to the scene. heightOf(x, z): of the wild shore there, on which a site stands as it does in the water. */
export function createSites(layer, half, heightOf, reducedMotion) {
  const stand = new Map(), going = new Set(); // 'x,y' -> { key, body, age }
  let held = [];
  const add = (key, build, x, y) => { const body = layer.add(key, build, x - half, y - half); layer.set(body, { y: Math.max(0, heightOf(x - half, y - half) - SEA) }); return body; };
  const leave = ({ body }) => { if (reducedMotion) layer.remove(body); else going.add(body); };
  return {
    /** works: the tiles that were ordered. isLand(x, y): a site there waits for release(), as its ground is about to rise. animate: new ones grow. */
    sync(works, isLand, animate) {
      const here = new Set(works.map(w => keyOf(w.x, w.y)));
      for (const [at, one] of stand) if (!here.has(at)) { stand.delete(at); const [x, y] = at.split(',').map(Number); if (animate && isLand(x, y)) { held.push(one); layer.set(one.body, { y: 0 }); } else if (animate) leave(one); else layer.remove(one.body); }
      let n = 0;
      for (const { x, y } of works) {
        const at = keyOf(x, y), old = stand.get(at), open = SIDES.reduce((m, [dx, dy], i) => m | (!here.has(keyOf(x + dx, y + dy)) && !isLand(x + dx, y + dy)) << i, 0), seed = Math.abs(x * 7 + y * 13) % 5, key = `land site ${open} ${seed}`;
        if (old?.key === key) continue;
        if (old) layer.remove(old.body);
        const body = add(key, () => site(open, seed), x, y), age = old || !animate || reducedMotion ? 1 : -0.04 * Math.min(n++, 25);
        if (age < 1) layer.set(body, { scale: 0.01 });
        stand.set(at, { key, body, age });
      }
    },
    /** The ground rises now: what waited for it goes. */
    release() { held.forEach(leave); held = []; },
    get moving() { return going.size > 0 || [...stand.values()].some(s => s.age < 1); },
    update(dt) {
      for (const s of stand.values()) if (s.age < 1) { s.age = Math.min(1, s.age + dt / 0.4); const t = s.age - 1; if (s.age > 0) layer.set(s.body, { scale: Math.max(0.01, 1 + 2.7 * t ** 3 + 1.7 * t ** 2) }); }
      for (const b of going) { layer.set(b, { scale: b.scale * Math.max(0, 1 - dt * 3) }); if (b.scale < 0.05) { going.delete(b); layer.remove(b); } }
    },
  };
}

const DEPTH = 1.5, TAKES = 1.5, LONGEST = 2.6, DROPS = 12, SPLASHES = 90; // DEPTH: where it starts from; TAKES: seconds for a tile; LONGEST: until the last one sets out
const ease = p => p <= 0 ? 0 : p >= 1 ? 1 : 1 + 2.1 * (p - 1) ** 3 + 1.1 * (p - 1) ** 2; // a little too far, and back
/** Lets new ground climb out of the sea, from the old shore outwards. */
export function createRise(scene, home) {
  const drops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: '#f2fbff', transparent: true, opacity: 0.85, depthWrite: false }), DROPS * SPLASHES), m4 = new THREE.Matrix4();
  drops.visible = drops.frustumCulled = false; scene.add(drops);
  let now = null, done = null;
  function put(age) {
    const sinkOf = delay => DEPTH * (1 - ease((age - delay) / TAKES)), { position, moved, places, tiles } = now;
    for (const { i, y, delay } of moved) position.setY(i, y - sinkOf(delay));
    position.needsUpdate = true;
    for (const { p, y, delay } of places) { p.pos.y = y - sinkOf(delay); p.grow(p.k); }
    let n = 0;
    for (const { x, z, delay, nr } of tiles) {
      const t = age - delay - 0.36; if (t < 0 || t > 0.75) continue;
      for (let i = 0; i < DROPS; i++) { const h = (nr * 37 + i * 101) % 97 / 97, a = i / DROPS * 6.283 + h, d = 0.42 + t * (0.35 + 0.5 * h), s = 0.05 * (0.6 + h) * (1 - t / 0.75); m4.makeScale(s, s, s).setPosition(x + Math.cos(a) * d, SEA + 0.04 + t * (2.1 + h) - t * t * 4.6, z + Math.sin(a) * d); drops.setMatrixAt(n++, m4); }
    }
    drops.count = n; drops.visible = n > 0; drops.instanceMatrix.needsUpdate = true;
  }
  /** All of it at its place, at once. */
  function finish() { if (now) { put(Infinity); now = null; drops.visible = false; done?.(); done = null; } }
  return {
    finish,
    /** Sinks the tiles that are new: [[x, y]]. isOld(x, y): created ground that was there before. geometry: of all created ground; places: its plants. It waits for start(). then: called when all of it is up. */
    prepare(geometry, fresh, isLand, isOld, places, then) {
      finish(); if (!fresh.length) return; done = then;
      const steps = new Map(), isNew = new Set(fresh.map(([x, y]) => keyOf(x, y)));
      let edge = fresh.filter(([x, y]) => SIDES.some(([dx, dy]) => isLand(x + dx, y + dy) && !isNew.has(keyOf(x + dx, y + dy)))), far = 0; edge.forEach(([x, y]) => steps.set(keyOf(x, y), 0));
      while (edge.length) { const next = []; far++; for (const [x, y] of edge) for (const [dx, dy] of SIDES) { const k = keyOf(x + dx, y + dy); if (isNew.has(k) && !steps.has(k)) { steps.set(k, far); next.push([x + dx, y + dy]); } } edge = next; }
      const step = Math.min(0.24, LONGEST / Math.max(1, far)), delayOf = (x, y) => (steps.get(keyOf(x, y)) ?? 0) * step + Math.abs(x * 5 + y * 3) % 4 * 0.03;
      /** When a spot sets out: with the closest new tile; null when it belongs to ground that was there. */
      const delayAt = (px, pz) => {
        const a = px + home, b = pz + home, i = Math.round(a), j = Math.round(b); let near = 9, old = 9, delay = null;
        for (let y = j - 3; y <= j + 3; y++) for (let x = i - 3; x <= i + 3; x++) { const mine = isNew.has(keyOf(x, y)); if (!mine && !isOld(x, y)) continue; const d = Math.hypot(Math.max(Math.abs(a - x) - 0.5, 0), Math.max(Math.abs(b - y) - 0.5, 0)); if (!mine) old = Math.min(old, d); else if (d < near - 1e-6) { near = d; delay = delayOf(x, y); } }
        return old <= near + 1e-6 ? null : delay;
      };
      const { position } = geometry.attributes, moved = []; geometry.computeBoundingSphere();
      for (let i = 0; i < position.count; i++) { const delay = delayAt(position.getX(i), position.getZ(i)); if (delay !== null) moved.push({ i, y: position.getY(i), delay }); }
      const every = Math.ceil(fresh.length / SPLASHES);
      now = { position, moved, age: 0, started: false, end: far * step + TAKES + 0.2, places: places.map(p => ({ p, y: p.pos.y, delay: delayAt(p.pos.x, p.pos.z) })).filter(o => o.delay !== null), tiles: fresh.filter((_, i) => i % every === 0).map(([x, y], nr) => ({ x: x - home, z: y - home, delay: delayOf(x, y), nr })) };
      put(0);
    },
    /** Seconds until all of it is up; 0 when nothing waits. */
    start() { if (!now) return 0; now.started = true; return now.end; },
    get waiting() { return now !== null; },
    get moving() { return Boolean(now?.started); },
    /** Tells whether anything moved. */
    update(dt) { if (!now?.started) return false; now.age += dt; if (now.age >= now.end) finish(); else put(now.age); return true; },
  };
}
