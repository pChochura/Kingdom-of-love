// The chart of the sea: how far every spot is from the land, for foam and shallows, and the ways that ships find on it.
import * as THREE from 'three';
import { MADE, atOnce, inlandOf, survey } from '../land/shape.js';
import { clamp } from '../measures.js';

/**
 * How far inland every spot of the sea chart is (negative = out at sea): for foam and shallows, and for ships to keep off the land.
 * was: a chart that shows all of this land but the `fresh`, so that only what these change is drawn again, and what is near(x, z) ground that came or went.
 */
export const drawChart = (...how) => atOnce(chartSteps(...how));
export function* chartSteps(geo, per = 4, was = null, fresh = geo, near = () => false) {
  const open = geo.filter(l => l.shape), x = Math.min(-56, ...open.map(l => Math.floor(l.cx - l.hx) - 8)), z = Math.min(-42, Math.floor(Math.min(...geo.map(l => l.cz - l.hz)) - 5)), w = Math.max(56, ...open.map(l => Math.ceil(l.cx + l.hx) + 8)) - x;
  const d = Math.max(22, Math.ceil(Math.max(...geo.map(l => l.cz + l.hz)) + 5)) - z, n = w * per, m = d * per, field = new Float32Array(n * m);
  for (let j = 0; j < m; j++, j % 4 || (yield)) for (let i = 0; i < n; i++) {
    const px = x + (i + 0.5) / per, pz = z + (j + 0.5) / per, known = was && px > was.x && pz > was.z && px < was.x + was.w && pz < was.z + was.d && !near(px, pz);
    let best = known ? was.field[Math.floor((pz - was.z) * per) * was.w * per + Math.floor((px - was.x) * per)] : -99;
    for (const l of known ? fresh : geo) {
      // No shore is wider than four units, so most lands are out of the question before any trigonometry.
      const dx = Math.max(Math.abs(px - l.cx) - l.hx, 0), dz = Math.max(Math.abs(pz - l.cz) - l.hz, 0);
      if (4 * l.margin - Math.sqrt(dx * dx + dz * dz) > best) best = Math.max(best, l.shape && (!MADE || l.made) ? inlandOf(l, px, pz) : survey(l, px, pz).inland);
    }
    field[j * n + i] = best;
  }
  const t = new THREE.DataTexture(Uint16Array.from(field, v => THREE.DataUtils.toHalfFloat(v)), n, m, THREE.RedFormat, THREE.HalfFloatType);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  const inland = (px, pz) => {
    const u = clamp((px - x) * per - 0.5, 0, n - 1.001), v = clamp((pz - z) * per - 0.5, 0, m - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * n + i;
    return (field[k] * (1 - a) + field[k + 1] * a) * (1 - b) + (field[k + n] * (1 - a) + field[k + n + 1] * a) * b;
  };
  return { texture: t, field, inland, x, z, w, d };
}

export const chartOf = c => ({ uShore: { value: c.texture }, uChart: { value: new THREE.Vector4(c.x, c.z, c.w, c.d) } });

/** The spot closest to this one with nothing but sea around it: ships come out of the haze there. */
export function openSea({ inland, x, z, w, d }, [px, pz]) {
  const open = (i, j) => inland(i, j) < -4;
  if (open(px, pz)) return [px, pz];
  let best = [px, pz], least = Infinity;
  for (let i = x + 2; i < x + w - 2; i++) for (let j = z + 2; j < z + d - 2; j++) { const far = Math.hypot(i - px, j - pz); if (far < least && open(i, j)) { least = far; best = [i, j]; } }
  return best;
}

/** The way for a ship between two spots: a search over the chart in steps of one unit, then the line is pulled tight between the shores. */
export function seaWay({ inland, x, z, w, d }, x0, z0, x1, z1) {
  const CLEAR = 2.3, cost = new Float64Array(w * d).fill(Infinity), came = new Int32Array(w * d).fill(-1), heap = [];
  const cell = (px, pz) => clamp(Math.floor(pz - z), 0, d - 1) * w + clamp(Math.floor(px - x), 0, w - 1), start = cell(x0, z0), goal = cell(x1, z1);
  const push = (c, k) => { let i = heap.length; heap.push([c, k]); while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= c) break; heap[i] = heap[p]; heap[p] = [c, k]; i = p; } };
  const pop = () => {
    const top = heap[0], last = heap.pop(); if (!heap.length) return top;
    let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= last[0]) break; heap[i] = heap[c]; i = c; }
    heap[i] = last; return top;
  };
  cost[start] = 0; push(0, start);
  while (heap.length) {
    const [c, k] = pop(); if (k === goal) break; if (c > cost[k]) continue;
    const cx = k % w, cz = Math.floor(k / w);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const nx = cx + dx, nz = cz + dz; if (!dx && !dz || nx < 0 || nz < 0 || nx >= w || nz >= d) continue;
      const deep = -inland(x + nx + 0.5, z + nz + 0.5), n = nz * w + nx;
      const step = c + Math.hypot(dx, dz) * (1 + 3 * Math.max(0, CLEAR - deep) + (deep < 0.9 ? 60 : 0)); // land is no way, unless there is no other
      if (step < cost[n]) { cost[n] = step; came[n] = k; push(step, n); }
    }
  }
  const way = []; for (let k = came[goal]; k !== start && k >= 0; k = came[k]) way.push([x + k % w + 0.5, z + Math.floor(k / w) + 0.5]);
  way.push([x0, z0]); way.reverse(); way.push([x1, z1]);
  for (let round = 0; round < 90; round++) for (let i = 1; i < way.length - 1; i++) {
    const p = way[i]; p[0] += 0.5 * ((way[i - 1][0] + way[i + 1][0]) / 2 - p[0]); p[1] += 0.5 * ((way[i - 1][1] + way[i + 1][1]) / 2 - p[1]);
    const over = inland(p[0], p[1]) + Math.min(CLEAR, 0.95 + 0.6 * Math.min(i, way.length - 1 - i)); if (over <= 0) continue;
    const e = 0.3, gx = inland(p[0] + e, p[1]) - inland(p[0] - e, p[1]), gz = inland(p[0], p[1] + e) - inland(p[0], p[1] - e), g = Math.hypot(gx, gz) || 1;
    p[0] -= gx / g * over; p[1] -= gz / g * over;
  }
  return way;
}
