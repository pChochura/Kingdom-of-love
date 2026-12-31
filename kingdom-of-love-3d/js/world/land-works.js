// Land out of the sea, to look at: how it lies just under water until the night, and how it climbs out in the morning. What is made and when is up to filling.js.
import * as THREE from 'three';

const SEA = -0.55, SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const keyOf = (x, y) => `${x},${y}`;

/** Ordered land in the water, all of it as one shape. The sea draws it, and so does the ground of a wild shore, so that water seems to lie over that too. uSunk: 0 on its tiles, down to -1 a tile away from them. */
export const SUNK = { uSunk: { value: null }, uSunkBox: { value: new THREE.Vector4(0, 0, 1, 1) }, uSunkIn: { value: 1 }, uSunkOn: { value: 0 } }; // uSunkIn: from the shape before (r) to the one now (g); uSunkOn: how much of it shows
export const SUNK_AT = /* glsl */`uniform sampler2D uSunk; uniform vec4 uSunkBox; uniform float uSunkIn, uSunkOn;
  float sunkAt( vec2 p ) { vec2 at = ( p - uSunkBox.xy ) / uSunkBox.zw, s = texture2D( uSunk, at ).rg; return at == clamp( at, 0.0, 1.0 ) ? mix( s.r, s.g, uSunkIn ) - 1.0 : -1.0; }`;
/** home: from the numbers of tiles to the scene. */
export function createSunken(home, reducedMotion) {
  const PER = 4, PAD = 2, map = (w, h) => { const t = new THREE.DataTexture(new Uint8Array(w * h * 4), w, h, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
  let shown = [], key = '', leaving = false; SUNK.uSunk.value = map(1, 1);
  function draw(before, now) {
    const all = [...before, ...now], x0 = Math.min(...all.map(t => t.x)) - PAD, y0 = Math.min(...all.map(t => t.y)) - PAD, w = (Math.max(...all.map(t => t.x)) + PAD + 1 - x0) * PER, h = (Math.max(...all.map(t => t.y)) + PAD + 1 - y0) * PER, t = map(w, h), { data } = t.image;
    [before, now].forEach((tiles, channel) => { for (const { x, y } of tiles) for (let j = (y - y0 - 1) * PER; j < (y - y0 + 2) * PER; j++) for (let i = (x - x0 - 1) * PER; i < (x - x0 + 2) * PER; i++) {
      const far = Math.hypot(Math.max(Math.abs((i + 0.5) / PER - 0.5 - x + x0) - 0.5, 0), Math.max(Math.abs((j + 0.5) / PER - 0.5 - y + y0) - 0.5, 0)), k = (j * w + i) * 4 + channel;
      data[k] = Math.max(data[k], 255 * (1 - far));
    } });
    SUNK.uSunk.value.dispose(); SUNK.uSunk.value = t; SUNK.uSunkBox.value.set(x0 - home - 0.5, y0 - home - 0.5, w / PER, h / PER);
  }
  return {
    /** works: the tiles that were ordered. animate: it grows into its new shape. */
    show(works, animate) {
      const next = works.map(w => keyOf(w.x, w.y)).join(' '); if (next === key) return;
      const before = leaving ? [] : shown; key = next; shown = works.map(({ x, y }) => ({ x, y })); leaving = false;
      if (!before.length && !shown.length) { SUNK.uSunkOn.value = 0; return; }
      draw(before, shown); SUNK.uSunkIn.value = animate && !reducedMotion ? 0 : 1; SUNK.uSunkOn.value = shown.length || SUNK.uSunkIn.value < 1 ? 1 : 0;
    },
    /** The ground comes up through it: it goes. */
    release() { leaving = true; },
    get moving() { return SUNK.uSunkIn.value < 1 || leaving; },
    update(dt) {
      const { uSunkIn, uSunkOn } = SUNK;
      if (uSunkIn.value < 1) { uSunkIn.value = Math.min(1, uSunkIn.value + dt / 0.7); if (uSunkIn.value === 1 && !shown.length) uSunkOn.value = 0; }
      if (leaving) { uSunkOn.value = Math.max(0, uSunkOn.value - dt / 1.2); if (!uSunkOn.value) { leaving = false; shown = []; key = ''; } }
    },
  };
}

const DEPTH = 0.75, TAKES = 1.5, LONGEST = 2.6, DROPS = 12, SPLASHES = 90; // DEPTH: where it starts from, just under water; TAKES: seconds for a tile; LONGEST: until the last one sets out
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
    for (const o of places) { const { p, y, delay } = o; if (p.k !== o.put) o.k = p.k; p.pos.y = y - sinkOf(delay); p.grow(o.k * Math.min(1, Math.max(0, (age - delay) / TAKES * 1.6 - 0.6))); o.put = p.k; } // they come up last, or trees would stand in the water. Meanwhile a building may have taken their place
    let n = 0;
    for (const { x, z, delay, nr } of tiles) {
      const t = age - delay - 0.1; if (t < 0 || t > 0.75) continue;
      for (let i = 0; i < DROPS; i++) { const h = (nr * 37 + i * 101) % 97 / 97, a = i / DROPS * 6.283 + h, d = 0.42 + t * (0.35 + 0.5 * h), s = 0.05 * (0.6 + h) * (1 - t / 0.75); m4.makeScale(s, s, s).setPosition(x + Math.cos(a) * d, SEA + 0.04 + t * (2.1 + h) - t * t * 4.6, z + Math.sin(a) * d); drops.setMatrixAt(n++, m4); }
    }
    drops.count = n; drops.visible = n > 0; drops.instanceMatrix.needsUpdate = true;
  }
  /** All of it at its place, at once. */
  function finish() { if (now) { put(Infinity); now = null; drops.visible = false; done?.(); done = null; } }
  return {
    finish,
    /** Works out bit by bit how the tiles that are new climb: [[x, y]]. isOld(x, y): created ground that was there before. geometry: of all created ground; places: its plants. For hold(). */
    *steps(geometry, fresh, isLand, isOld, places) {
      const steps = new Map(), isNew = new Set(fresh.map(([x, y]) => keyOf(x, y)));
      let edge = fresh.filter(([x, y]) => SIDES.some(([dx, dy]) => isLand(x + dx, y + dy) && !isNew.has(keyOf(x + dx, y + dy)))), far = 0; edge.forEach(([x, y]) => steps.set(keyOf(x, y), 0));
      while (edge.length) { const next = []; far++; for (const [x, y] of edge) for (const [dx, dy] of SIDES) { const k = keyOf(x + dx, y + dy); if (isNew.has(k) && !steps.has(k)) { steps.set(k, far); next.push([x + dx, y + dy]); } } edge = next; }
      const step = Math.min(0.24, LONGEST / Math.max(1, far)), delayOf = (x, y) => (steps.get(keyOf(x, y)) ?? 0) * step + Math.abs(x * 5 + y * 3) % 4 * 0.03;
      /** When a spot sets out: with the closest new tile; null when it belongs to ground that was there. */
      const x0 = Math.min(...fresh.map(t => t[0])) - 4, x1 = Math.max(...fresh.map(t => t[0])) + 4, y0 = Math.min(...fresh.map(t => t[1])) - 4, y1 = Math.max(...fresh.map(t => t[1])) + 4;
      const delayAt = (px, pz) => {
        const a = px + home, b = pz + home; if (a < x0 || a > x1 || b < y0 || b > y1) return null;
        const i = Math.round(a), j = Math.round(b); let near = 9, old = 9, delay = null;
        for (let y = j - 3; y <= j + 3; y++) for (let x = i - 3; x <= i + 3; x++) { const mine = isNew.has(keyOf(x, y)); if (!mine && !isOld(x, y)) continue; const d = Math.hypot(Math.max(Math.abs(a - x) - 0.5, 0), Math.max(Math.abs(b - y) - 0.5, 0)); if (!mine) old = Math.min(old, d); else if (d < near - 1e-6) { near = d; delay = delayOf(x, y); } }
        return old <= near + 1e-6 ? null : delay;
      };
      const { position } = geometry.attributes, moved = []; geometry.computeBoundingSphere();
      for (let i = 0; i < position.count; i++) { if (i % 200 === 199) yield; const delay = delayAt(position.getX(i), position.getZ(i)); if (delay !== null) moved.push({ i, y: position.getY(i), delay }); }
      const every = Math.ceil(fresh.length / SPLASHES);
      return { position, moved, age: 0, started: false, end: far * step + TAKES + 0.2, places: places.map(p => ({ p, k: p.k, put: p.k, y: p.pos.y, delay: delayAt(p.pos.x, p.pos.z) })).filter(o => o.delay !== null), tiles: fresh.filter((_, i) => i % every === 0).map(([x, y], nr) => ({ x: x - home, z: y - home, delay: delayOf(x, y), nr })) };
    },
    /** All that is new lies under water until start(). then: called when it is up. */
    hold(steps, then) { finish(); now = steps; done = then; put(0); },
    /** Seconds until all of it is up; 0 when nothing waits. */
    start() { if (!now) return 0; now.started = true; return now.end; },
    get waiting() { return now !== null; },
    get moving() { return Boolean(now?.started); },
    /** Tells whether anything moved. */
    update(dt) { if (!now?.started) return false; now.age += dt; if (now.age >= now.end) finish(); else put(now.age); return true; },
  };
}
