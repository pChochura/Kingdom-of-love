// Finds the towns for js/rules/daily/daily.js: plays candidates with three kinds of players and keeps those where good play makes a difference.
//   node --no-warnings sim/towns.mjs [jobs=cpus-1]          prints the table and writes js/rules/daily/towns.js
//   node --no-warnings sim/towns.mjs check                  plays every town of js/rules/daily/towns.js again and says which hearts each player gets
// idle: only ends the days. casual: does some of what "What next?" says and stops when they feel like it. adviser: follows it to the letter. planner: plays for the goal, the best of many tries.
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { writeFileSync } from 'node:fs';
import { Town, TWISTS, GOALS, DAYS, WARMTH, heartsFor } from '../js/rules/daily/daily.js';
import { landsFor, SEEDS } from '../js/rules/land/lands.js';

const checking = process.argv[2] === 'check', CASUAL = checking ? 6 : 10, TRIES = checking ? 4 : 10;
const dice = seed => () => (seed = seed * 48271 % 2147483647) / 2147483647;
const doIt = (g, i) => i.kind === 'build' ? g.place(i.type, i.x, i.y) : i.kind === 'upgrade' ? g.upgrade(i.figure) : g.choose(i.figure, g.choices(i.figure)?.[0]?.id);

/** Does nothing at all. In a town where money counts that is better than spending it badly. Love does not matter here: a few trees would see to it. */
function idle(t) { const g = new Town(t); while (!g.finished && !g.over) g.nextDay(); return g.standing.value; }
/** Follows the advice of the game. rng: then only in part. */
function followed(t, rng) {
  const g = new Town(t);
  while (!g.finished && !g.over) {
    for (let n = 0; n < 40 && !(rng && rng() < 0.12); n++) {
      const ideas = g.advice.filter(i => i.short === 0), i = ideas[rng ? Math.floor(rng() * ideas.length) : 0];
      if (!i || !doIt(g, i)) break;
    }
    g.nextDay();
  }
  return g;
}
/** Plays for the goal with a plan: until `turn` days are left money counts most, then the goal. */
function planned(t, { turn, person, heart, thrift }) {
  const g = new Town(t);
  while (!g.finished && !g.over) {
    for (let n = 0; n < 40; n++) {
      const left = g.first + DAYS - g.day, late = left <= turn, short = g.love + g.loveTonight * left < WARMTH + 4, moves = [];
      const worth = (money, love, guests) => money * (late && t.goal === 'income' ? 30 : left * thrift) + love * (short ? 60 * heart : 2) + guests * (t.goal === 'people' ? late ? 200 : 25 : 8) * person * (short ? 0.3 : 1);
      const add = (move, cost, money, love, guests) => { if (cost > 0 && cost <= g.money) { const w = worth(money, love, guests); if (t.goal === 'purse' && !(short && love > 0) ? money * left * thrift > cost : w > 0) moves.push({ ...move, rate: w / cost }); } };
      const { TYPES } = planned, cap = (type, level) => (TYPES[type].cap?.[level - 1] ?? 0) - (TYPES[type].cap?.[level - 2] ?? 0);
      for (const { figure, upgrade: u } of g.ledger()) if (u && !u.reason) add({ kind: 'upgrade', figure }, u.cost, u.money, u.love, cap(figure.type, figure.level + 1));
      for (const type of g.buildable) {
        const cost = g.cheapest(type);
        if (!g.unlocked(type) || TYPES[type].size || cost > g.money) continue;
        const spots = g.goodSpots(type), best = spots.reduce((a, b) => !a || worth(b.money, b.love, 0) > worth(a.money, a.love, 0) ? b : a, null);
        if (best) add({ kind: 'build', type, x: best.x, y: best.y }, cost, best.money, best.love, cap(type, 1));
      }
      // The best two at once, when they are different things: looking at every tile again is what takes time.
      const [best, second] = moves.sort((a, b) => b.rate - a.rate);
      if (!best || !doIt(g, best)) break;
      if (second && second.type !== best.type && second.rate > best.rate * 0.6) doIt(g, second);
    }
    g.nextDay();
  }
  return g;
}
planned.TYPES = (await import('../js/rules/game.js')).TYPES;

const quantile = (list, q) => [...list].sort((a, b) => a - b)[Math.floor(q * (list.length - 1))];
/** All players in one town. Whoever has too little love counts as 0, since they get one heart only. */
function tryOut(t, salt = 0) {
  const score = g => g.over || !g.standing.warm ? 0 : g.standing.value, rng = dice(t.seed + 1 + salt), between = (lo, hi) => lo + rng() * (hi - lo);
  const casual = Array.from({ length: CASUAL }, () => { const g = followed(t, rng); return { score: score(g), over: g.over, rank: g.rank }; });
  const planner = Array.from({ length: TRIES }, () => score(planned(t, { turn: Math.floor(between(1, 8)), person: between(0.4, 2), heart: between(0.5, 2), thrift: between(0.5, 1.2) })));
  const a = followed(t);
  return { t, idle: idle(t), casual: casual.map(c => c.score), lost: casual.filter(c => c.over).length, adviser: score(a), best: Math.max(...planner, score(a)), usual: quantile(planner, 0.5) };
}

if (!isMainThread) parentPort.on('message', ({ i, t, salt }) => parentPort.postMessage({ i, ...tryOut(t, salt) }));
else {
  const jobs = Number(process.argv[checking ? 3 : 2]) || Math.max(1, availableParallelism() - 1);
  const pool = async (list, salt) => {
    const out = [], workers = Array.from({ length: jobs }, () => new Worker(new URL(import.meta.url)));
    let next = 0;
    await Promise.all(workers.map(w => new Promise((done, fail) => {
      const more = () => next < list.length ? w.postMessage({ i: next, t: list[next++], salt }) : done(w.terminate());
      w.on('message', r => { out[r.i] = r; if (out.filter(Boolean).length % 20 === 0) console.error(`${out.filter(Boolean).length} of ${list.length}`); more(); }); w.once('error', fail); more();
    })));
    return out;
  };
  const row = (r, more = '') => `${r.t.twist.padEnd(8)} ${r.t.goal.padEnd(7)} ${r.t.season.padEnd(7)} idle ${String(r.idle).padStart(5)} casual ${String(quantile(r.casual, 0.5)).padStart(5)} adviser ${String(r.adviser).padStart(5)} planner ${String(r.usual).padStart(5)} best ${String(r.best).padStart(5)} ${more}`;
  if (checking) {
    const { TOWNS } = await import('../js/rules/daily/towns.js'), runs = await pool(TOWNS.map(t => ({ ...t, start: { id: 'random', seed: t.map } })), 77), tally = { idle: [0, 0, 0], casual: [0, 0, 0], adviser: [0, 0, 0], best: [0, 0, 0] };
    for (const r of runs) {
      const h = v => heartsFor(r.t, v, v > 0);
      for (const c of r.casual) tally.casual[h(c) - 1]++;
      tally.idle[heartsFor(r.t, r.idle, true) - 1]++; tally.adviser[h(r.adviser) - 1]++; tally.best[h(r.best) - 1]++;
      console.log(row(r, `hearts at ${r.t.hearts}`));
    }
    for (const [who, n] of Object.entries(tally)) console.log(`${who.padEnd(8)} one heart ${n[0]}, two ${n[1]}, three ${n[2]}`);
  } else {
    // Two towns of every twist and goal, on homes of three sizes, in seasons that take turns.
    const rng = dice(20261229), SIZES = [9, 11, 13], SEASONS = ['spring', 'summer', 'autumn', 'winter'], list = [];
    const mapOf = size => { for (;;) { const map = Math.floor(rng() * SEEDS); if (landsFor({ id: 'random', seed: map }).lands[0].size === size) return map; } };
    Object.keys(TWISTS).forEach((twist, i) => Object.keys(GOALS).forEach((goal, j) => { for (let k = 0; k < 2; k++) { const map = mapOf(SIZES[(i + j + k) % 3]); list.push({ twist, goal, season: SEASONS[(i + 2 * j + k) % 4], map, seed: 1 + Math.floor(rng() * 2e9), start: { id: 'random', seed: map }, hearts: [0, 0] }); } }));
    const runs = await pool(list, 0), good = [];
    for (const r of runs) {
      // Two hearts: a fifth of the way from play without a plan (casual, or doing nothing when that is better) to the best plan that was found, about what following "What next?" brings. Three: three fifths of it, so it takes a plan of one's own.
      const base = Math.max(quantile(r.casual, 0.5), r.idle), step = r.t.goal === 'people' ? 1 : r.best < 1000 ? 10 : 50, [two, three] = [0.2, 0.6].map(k => Math.round((base + (r.best - base) * k) / step) * step);
      const fine = base > 0 && r.best >= base * 1.35 && three > two && r.lost <= CASUAL / 4;
      console.log(row(r, fine ? `hearts at ${two}, ${three}` : 'left out'));
      if (fine) good.push({ twist: r.t.twist, goal: r.t.goal, season: r.t.season, map: r.t.map, seed: r.t.seed, hearts: [two, three] });
    }
    // In an order where a twist stays away for as long as it can, and the goal changes from day to day.
    const order = [], kinds = Object.keys(TWISTS).length;
    while (good.length) {
      const last = order.at(-1), cost = t => {
        const ago = order.length - order.findLastIndex(o => o.twist === t.twist), rest = good.filter(o => o.twist === t.twist).length;
        return (ago < kinds ? kinds - ago : 0) + (t.goal === last?.goal ? 6 : 0) + (t.season === last?.season ? 1 : 0) - rest / 2 - good.filter(o => o.goal === t.goal).length / good.length;
      };
      order.push(good.splice(good.indexOf(good.reduce((a, b) => cost(b) < cost(a) ? b : a)), 1)[0]);
    }
    writeFileSync(new URL('../js/rules/daily/towns.js', import.meta.url), `// Written by sim/towns.mjs, which plays all of them: do not change by hand. One a day, in this order, and then from the start again.\n// map: seed of the random map, seed: of the weather and the dice, hearts: what two and three of them take.\nexport const TOWNS = [\n${order.map(t => `  ${JSON.stringify(t).replace(/"(\w+)":/g, '$1: ').replace(/,(?=\w)/g, ', ').replace(/"/g, "'").replace(/\{/, '{ ').replace(/\}$/, ' }')},`).join('\n')}\n];\n`);
    console.log(`${order.length} of ${runs.length} towns are good`);
  }
}
