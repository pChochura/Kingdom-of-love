// Fights battles of Warlord without a screen, many at a time, to see whether they are fair: how much more soldiers, the right kinds and good orders are worth.
//   node --no-warnings sim/warlord.mjs [battles per line]     or, with the engine of Safari: jsc -m sim/warlord.mjs
import { Battle, GATE, GROUND, HOUSE, KINDS, ROAD, WALL } from '../js/battle.js';

const node = globalThis.process, print = globalThis.console?.log ?? globalThis.print, TIMES = +(node?.argv[2] ?? 400), W = 17, H = 17;
/** A meadow of 15 × 15 tiles with a beach around it. map: what stands there, by letters. */
export function meadow(map = {}) {
  const tiles = new Uint8Array(W * H).fill(GROUND), houses = [];
  for (const [at, t] of Object.entries(map)) { const [x, z] = at.split(',').map(Number); tiles[z * W + x] = t; if (t === HOUSE) houses.push({ x, z, tiles: [z * W + x] }); }
  return { w: W, h: H, tiles, square: { x: 8, z: 6 }, berths: [{ x: 6.4, z: 16.2 }, { x: 8, z: 16.2 }, { x: 9.6, z: 16.2 }], houses, towers: [] };
}
const bare = meadow(), line = (kind, n, x = 8, z = 10) => ({ side: 0, kind, n, x, z }), foe = (kind, n, ship = 1) => ({ side: 1, kind, n, ship });
let bad = 0;
/** Share of battles the defenders win. want: [least, most]. */
function rate(name, setup, want, orders) {
  let won = 0, time = 0, down = 0; const n = TIMES;
  for (let i = 0; i < n; i++) { const b = new Battle({ field: bare, raid: false, ...setup, seed: 1 + i * 7919, ...(orders && { orders }) }).finish(); if (!b.won) won++; time += b.time; down += b.result.down.reduce((a, c) => a + c, 0) / b.men.length; }
  const share = won / n, ok = !want || share >= want[0] - 0.05 && share <= want[1] + 0.05; if (!ok) bad++;
  print(`${ok ? '  ' : '✗ '}${name.padEnd(44)} ${(share * 100).toFixed(0).padStart(3)}%${want ? `  wanted ${want.map(w => w * 100).join(' to ')}` : ''}   ${(time / n).toFixed(0)} s, ${(down / n * 100).toFixed(0)}% down`);
  return share;
}
const t0 = performance.now();
for (const kind of ['spear', 'archer', 'rider']) for (const [more, want] of [[1, [0.5, 0.5]], [1.1, [0.6, 0.65]], [1.25, [0.75, 0.75]], [1.5, [0.9, 0.9]]]) rate(`${Math.round(20 * more)} ${kind}s against 20`, { groups: [line(kind, Math.round(20 * more)), foe(kind, 20)] }, want);
// Two groups on each side, as in a real battle.
for (const [more, want] of [[1, [0.5, 0.5]], [1.25, [0.75, 0.75]], [1.5, [0.9, 0.9]]]) rate(`2 × ${Math.round(12 * more)} against 2 × 12`, { groups: [line('spear', Math.round(12 * more), 6.5), line('spear', Math.round(12 * more), 9.5), foe('spear', 12, 0), foe('spear', 12, 2)] }, want);
for (const [a, b] of [['spear', 'rider'], ['archer', 'spear'], ['rider', 'archer']]) {
  const n = k => Math.round(1000 / KINDS[k].cost); // once defending and once attacking, as it helps those who shoot to be waited for
  const x = rate(`${n(a)} ${a}s defend against ${n(b)} ${b}s, same cost`, { groups: [line(a, n(a)), foe(b, n(b))] }), y = 1 - rate(`${n(b)} ${b}s defend against ${n(a)} ${a}s, same cost`, { groups: [line(b, n(b)), foe(a, n(a))] }), mean = (x + y) / 2, ok = mean > 0.62 && mean < 0.83;
  if (!ok) bad++; print(`${ok ? '  ' : '✗ '}${a}s against ${b}s: ${(mean * 100).toFixed(0)}%, wanted 65 to 80`);
}
// The same start and the same orders end the same: played on, and played again from what was written down.
const setup = { field: meadow({ '6,11': WALL, '7,11': WALL, '8,11': GATE, '9,11': WALL, '10,11': WALL, '8,10': ROAD, '4,8': HOUSE, '12,8': HOUSE, '8,4': HOUSE }), raid: true, groups: [line('spear', 9, 7, 9), line('archer', 8, 9, 9), foe('spear', 9, 0), foe('ram', 1, 1), foe('rider', 5, 2)] };
const told = b => JSON.stringify([b.step, b.result, b.fallen, b.men.map(m => [m.x, m.z, m.state, m.life])]);
let differ = 0, sum = 0;
for (let seed = 1; seed <= 60; seed++) {
  const a = new Battle({ ...setup, seed }); a.arrows = []; // watched, with orders given on the way
  while (!a.over) { if (a.step === 70 + seed) a.order(0, { kind: 'charge', foe: 2 + seed % 3 }); if (a.step === 150) a.order(1, { kind: 'back' }); if (a.step === 190) a.order(0, { kind: 'hold', x: 8, z: 9 }); a.tick(); }
  const again = new Battle({ ...setup, seed, orders: JSON.parse(JSON.stringify(a.orders)) }).finish(); if (told(a) !== told(again)) differ++;
  for (const c of told(a)) sum = Math.imul(sum, 31) + c.charCodeAt(0) | 0;
}
if (differ) bad++; print(`${differ ? '✗ ' : '  '}60 battles played again from their orders: ${differ} ended differently. Fingerprint ${sum >>> 0}, the same in every browser`);
const one = performance.now(); for (let i = 0; i < 100; i++) new Battle({ field: bare, raid: false, seed: i + 1, groups: [line('spear', 20, 6), line('archer', 20, 9), foe('spear', 20, 0), foe('rider', 20, 2)] }).finish();
print(`40 against 40: ${((performance.now() - one) / 100).toFixed(1)} ms a battle. ${bad ? bad + ' not as wanted' : 'All as wanted'}. ${((performance.now() - t0) / 1000).toFixed(0)} s`);
if (node) node.exitCode = bad ? 1 : 0;
