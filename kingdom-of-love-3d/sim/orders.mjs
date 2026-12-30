// What orders are worth, in the test town of Warlord: every attack is fought without orders, with a larger army, and by the best of many plans.
//   node --no-warnings sim/orders.mjs [battles per line] [odile | garrick | invasion] [seed]
import { Battle } from '../js/battle.js';
import { fieldOf } from '../js/battlefield.js';
import { ARMY, BEACH, FOES, GATE_AT, trialSave } from '../js/trial.js';
import { LANDS, SIZE } from '../js/kingdom.js';
import { rngOf } from '../js/shapes.js';

const TIMES = +(process.argv[2] ?? 200), PLANS = 300, HALF = (SIZE - 1) / 2, { figures } = trialSave(), land = LANDS[0];
const field = fieldOf(land, figures, { x: BEACH.x - HALF, z: BEACH.y - HALF, dx: BEACH.dx, dz: BEACH.dz, decks: [] }, f => f.x === GATE_AT.x && f.y === GATE_AT.y), at = (x, y) => field.toField({ x: x - HALF, z: y - HALF });
if (process.argv.includes('map')) { for (let z = 0; z < field.h; z++) console.log([...field.tiles.slice(z * field.w, (z + 1) * field.w)].map(t => '~._,H#GO'[t]).join('')); console.log(field.square, field.berths); }
export const setupOf = id => setup(FOES.find(f => f.id === id));
const setup = (foe, more = 1) => ({ field, raid: foe.raid, groups: [...ARMY.map(g => ({ side: 0, kind: g.kind, n: Math.round(g.n * more), ...at(g.x, g.y) })), ...foe.groups.map(([kind, n, ship]) => ({ side: 1, kind, n, ship }))] });
const rng = rngOf(+(process.argv[4] ?? 1)), pick = list => list[Math.floor(rng() * list.length)], SPOTS = [[6, 9], [6, 11], [1, 8], [12, 8], [6, 7], [3, 7], [9, 7], [12, 4], [1, 5], [6, 12], [11, 10], [1, 11]];
/** Orders thought up without looking: where to stand at first, and what to do a little later. */
function plan(foe) {
  const orders = [], add = (time, group, o) => orders.push({ step: Math.round(time * 10), group, ...o }), somewhere = () => { const [x, y] = pick(SPOTS); return at(x, y); };
  for (let g = 0; g < 4; g++) {
    if (rng() < 0.75) add(0, g, { kind: pick(['hold', 'hold', 'protect']), ...somewhere() });
    if (rng() < 0.6) add(pick([8, 12, 16, 20, 26]), g, rng() < 0.65 ? { kind: 'charge', ...(rng() < 0.6 && { foe: 4 + Math.floor(rng() * foe.groups.length) }) } : { kind: pick(['hold', 'protect', 'back']), ...somewhere() });
  }
  return orders.sort((a, b) => a.step - b.step);
}
function fight(foe, more, orders, times, from) {
  const out = { won: 0, time: 0, loot: 0, down: 0 };
  for (let i = 0; i < times; i++) { const r = new Battle({ ...setup(foe, more), orders, seed: 1 + (from + i) * 7919 }).finish().result; if (!r.won) out.won += 1 / times; out.time += r.time / times; out.loot += r.loot / times; out.down += r.down.slice(0, 4).reduce((a, c) => a + c) / times; }
  return out;
}
const say = (foe, name, r) => console.log(`${foe.id.padEnd(9)} ${name.padEnd(16)} ${(r.won * 100).toFixed(0).padStart(3)}% won   ${r.time.toFixed(0)} s   loot ${(r.loot * 100).toFixed(0)}%   ${r.down.toFixed(1)} of ours down`);
for (const foe of FOES.filter(f => !process.argv[3] || f.id === process.argv[3])) {
  for (const more of [1, 1.25]) say(foe, more > 1 ? 'captain, +25%' : 'captain', fight(foe, more, [], TIMES, 5000));
  // The best of many plans, tried with one kind of luck and judged with another. Somebody who looks at the battle does better still.
  let best = Array.from({ length: PLANS }, () => plan(foe)).map(orders => ({ orders, won: fight(foe, 1, orders, 12, 0).won })).sort((a, b) => b.won - a.won).slice(0, 12).map(p => ({ ...p, won: fight(foe, 1, p.orders, 50, 100).won })).sort((a, b) => b.won - a.won);
  say(foe, 'the best plan', fight(foe, 1, best[0].orders, TIMES, 5000)); console.log('  ' + best[0].orders.map(o => `${o.step / 10}s ${ARMY[o.group].kind}${o.group + 1} ${o.kind}${o.foe ? ' ' + foe.groups[o.foe - 4][0] : o.x ? ` ${o.x - 1},${o.z - 1}` : ''}`).join('; '));
}
