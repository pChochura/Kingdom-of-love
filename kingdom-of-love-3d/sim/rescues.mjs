// Finds the rescues for js/rules/daily/rescue.js: plays every plan in many places with players of several kinds, sets what has to be reached, and keeps those that can be solved in more than one way.
//   node --no-warnings sim/rescues.mjs [jobs=cpus-1]          prints the table and writes js/rules/daily/rescues.js
//   node --no-warnings sim/rescues.mjs check [jobs]           plays every rescue of js/rules/daily/rescues.js again, with other dice
// idle: only ends the days. casual: does some of what "What next?" says. adviser: follows it to the letter. The others look for what helps the problem, each in one way only: by moving things,
// by building new ones, by raising what there is, or by tearing things down first. free: may do all of it.
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { writeFileSync } from 'node:fs';
import { Rescue, RESCUES, MEASURES } from '../js/rules/daily/rescue.js';
import { DAYS } from '../js/rules/daily/daily.js';
import { landsFor, SEEDS } from '../js/rules/land/lands.js';

const checking = process.argv[2] === 'check', CASUAL = 10, TRIES = 2, LOOKS = 110, AHEAD = 4;
const dice = seed => () => (seed = seed * 48271 % 2147483647) / 2147483647;
const WAYS = { move: ['move'], build: ['build'], raise: ['upgrade'], clear: ['destroy', 'build'], free: ['move', 'build', 'upgrade', 'destroy'] };
const quantile = (list, q) => [...list].sort((a, b) => a - b)[Math.floor(q * (list.length - 1))];

/** Follows the advice of the game. rng: then only in part. */
function followed(t, rng) {
  const g = new Rescue(t);
  while (!g.finished && !g.over) {
    for (let n = 0; n < 40 && !(rng && rng() < 0.12); n++) {
      const ideas = g.advice.filter(i => i.short === 0), i = ideas[rng ? Math.floor(rng() * ideas.length) : 0];
      if (!i || !(i.kind === 'build' ? g.place(i.type, i.x, i.y) : i.kind === 'upgrade' ? g.upgrade(i.figure) : g.choose(i.figure, g.choices(i.figure)?.[0]?.id))) break;
    }
    g.nextDay();
  }
  return g;
}
/** How far it still is: 0 when all is right. Every aim counts by how much of it is missing. */
const lacking = (g, size) => g.aims.reduce((n, a) => n + Math.max(0, a.least - a.have) / size[a.of], 0);
/** Looks for what helps most, in one of the WAYS, until everything is right. Returns the game and what was done. */
function fixed(t, way, rng, days = DAYS) {
  const g = new Rescue(t), kinds = WAYS[way], did = new Set(), size = {}, act = m => m.kind === 'move' ? g.move(m.f, m.x, m.y) : m.kind === 'build' ? g.place(m.type, m.x, m.y) : m.kind === 'upgrade' ? g.upgrade(m.f) : g.destroy(m.f);
  for (const { of, have, least } of g.aims) size[of] = Math.max(1, Math.abs(least), Math.abs(least - have));
  const spots = []; for (let x = 3; x <= 11; x++) for (let y = 3; y <= 11; y++) spots.push([x, y]);
  while (!g.finished && !g.over && g.day - g.first < days) {
    for (let n = 0, torn = 0; n < 10; n++) {
      const was = lacking(g, size), all = [];
      if (!was) break;
      const own = g.figures.filter(f => f.type !== 'Monument');
      if (kinds.includes('move')) for (const f of own) for (const [x, y] of spots) if (f.x !== x || f.y !== y) all.push({ kind: 'move', f, x, y });
      if (kinds.includes('build')) for (const type of g.buildable) if (g.unlocked(type) && g.cheapest(type) <= g.money) for (const [x, y] of spots) if (!g.figureAt(x, y)) all.push({ kind: 'build', type, x, y });
      if (kinds.includes('upgrade')) for (const f of own) all.push({ kind: 'upgrade', f });
      if (kinds.includes('destroy') && torn < 2) for (const f of own) if (!g.capacity(f)) all.push({ kind: 'destroy', f });
      let best = null, gain = 0;
      for (let k = 0; k < Math.min(LOOKS * Math.sqrt(kinds.length), all.length); k++) {
        const i = k + Math.floor(rng() * (all.length - k)), m = all[i]; all[i] = all[k]; all[k] = m;
        const { money } = g;
        if (!act(m)) continue;
        const better = was - lacking(g, size), worth = better / Math.sqrt(Math.max(5, money - g.money));
        g.undo();
        if (better > 1e-6 && worth > gain) { gain = worth; best = m; }
      }
      if (!best) break; // tomorrow there is more money, and other places are looked at
      act(best); did.add(best.kind); if (best.kind === 'destroy') torn++;
    }
    g.nextDay();
  }
  return { g, did };
}
const daysOf = g => g.solved ? g.standing.days : 99;
/** All players in one rescue. Without aims it first finds out what can be asked for: what the second best way brings after AHEAD days, and a little less. */
function tryOut(t, salt = 0) {
  const rng = dice(t.seed + 1 + salt), { aim, keep } = RESCUES[t.rescue];
  if (!t.aims) {
    const g = new Rescue({ ...t, aims: {} }), of = m => MEASURES[m].of(g), start = of(aim), step = aim === 'love' ? 0.5 : aim === 'wood' ? 5 : 1, floor = {};
    floor.people = of('people');
    for (const k of keep) floor[k] = k === 'income' ? Math.floor(of(k) * 0.9 / 5) * 5 : Math.min(0, Math.floor(of(k) * 2 - 1) / 2); // half a percent to spare: one withered tree must not spoil a good answer
    const reached = ['move', 'build', 'raise', 'clear'].map(way => {
      const { g, did } = fixed({ ...t, aims: { [aim]: 1e3, ...floor } }, way, rng, AHEAD), ok = !g.over && g.aims.slice(1).every(a => a.ok) && (way !== 'clear' || did.has('destroy'));
      return ok ? MEASURES[aim].of(g) : -99;
    }).sort((a, b) => b - a);
    // Love has to stop falling, no more: a round number that everybody understands.
    const least = aim === 'love' ? 0 : Math.floor((start + (reached[1] - start) * 0.9) / step + 1e-9) * step;
    if (least <= start + step || least > reached[1]) return { t, start, reached, why: 'only one way' };
    t = { ...t, aims: { [aim]: least, ...floor } };
  }
  const idle = new Rescue(t); while (!idle.finished && !idle.over) idle.nextDay();
  const ways = {};
  for (const way in WAYS) {
    const runs = Array.from({ length: TRIES }, () => fixed(t, way, rng)).filter(r => way !== 'clear' || r.did.has('destroy')).map(r => daysOf(r.g));
    ways[way] = runs.length ? { best: Math.min(...runs), usual: quantile(runs, 0.5) } : { best: 99, usual: 99 };
  }
  const casual = Array.from({ length: CASUAL }, () => { const g = followed(t, rng); return { days: daysOf(g), over: g.over }; });
  return { t, idle: { days: daysOf(idle), over: idle.over }, ways, casual: casual.map(c => c.days), lost: casual.filter(c => c.over).length, adviser: daysOf(followed(t)) };
}

if (!isMainThread) parentPort.on('message', ({ i, t, salt }) => parentPort.postMessage({ i, ...tryOut(t, salt) }));
else {
  const jobs = Number(process.argv[checking ? 3 : 2]) || Math.max(1, availableParallelism() - 1);
  const pool = async (list, salt) => {
    const out = [];
    let next = 0, done = 0;
    await Promise.all(Array.from({ length: Math.min(jobs, list.length) }, () => new Worker(new URL(import.meta.url))).map(w => new Promise((end, fail) => {
      const more = () => next < list.length ? w.postMessage({ i: next, t: list[next++], salt }) : end(w.terminate());
      w.on('message', r => { out[r.i] = r; if (++done % 20 === 0) console.error(`${done} of ${list.length}`); more(); }); w.once('error', fail); more();
    })));
    return out;
  };
  const d = n => String(n > DAYS ? '-' : n).padStart(2), solving = r => ['move', 'build', 'raise', 'clear'].filter(w => r.ways[w].best <= DAYS);
  const row = (r, more) => `${r.t.rescue.padEnd(7)}${r.t.plan} ${r.t.season.padEnd(6)} ` + (r.why ? `${r.start} -> ${r.reached.join(' ')} ` : `${JSON.stringify(r.t.aims).replace(/"/g, '')} idle ${r.idle.over ? 'lost' : d(r.idle.days)} casual ${d(quantile(r.casual, 0.5))} (${r.casual.filter(n => n <= DAYS).length}, lost ${r.lost}) adviser ${d(r.adviser)} | ${Object.entries(r.ways).map(([w, n]) => `${w} ${d(n.best)}`).join(' ')} `) + `| ${more}`;
  if (checking) {
    const { RESCUE_DAYS } = await import('../js/rules/daily/rescues.js'), runs = await pool(RESCUE_DAYS.map(({ map, ...t }) => ({ ...t, start: { id: 'random', seed: map } })), 77);
    const tally = { idle: [0, 0, 0], casual: [0, 0, 0], adviser: [0, 0, 0], free: [0, 0, 0] }, add = (who, r, n) => tally[who][n > DAYS ? 0 : n > r.t.fast ? 1 : 2]++;
    for (const r of runs) {
      add('idle', r, r.idle.days); add('adviser', r, r.adviser); add('free', r, r.ways.free.usual); for (const n of r.casual) add('casual', r, n);
      console.log(row(r, `fast ${r.t.fast}, ways: ${solving(r).join(' ')}`));
    }
    for (const [who, n] of Object.entries(tally)) console.log(`${who.padEnd(8)} not solved ${n[0]}, two hearts ${n[1]}, three ${n[2]}`);
    console.log(`${runs.filter(r => solving(r).length > 1).length} of ${runs.length} solved in more than one way; casual players lost ${runs.reduce((n, r) => n + r.lost, 0)}; idle lost ${runs.filter(r => r.idle.over).length}`);
  } else {
    // Every plan in every season, on homes with room to move.
    const rng = dice(20270101), SEASONS = ['spring', 'summer', 'autumn', 'winter'], list = [];
    const mapOf = () => { for (;;) { const map = Math.floor(rng() * SEEDS), { size } = landsFor({ id: 'random', seed: map }).lands[0]; if (size >= 11 && size <= 13) return map; } };
    for (const season of SEASONS) for (const plan of [0, 1, 2]) for (const rescue in RESCUES) { const map = mapOf(); list.push({ rescue, plan, turn: Math.floor(rng() * 8), season, map, seed: 1 + Math.floor(rng() * 2e9), start: { id: 'random', seed: map } }); }
    const runs = await pool(list, 0), good = [];
    for (const r of runs) {
      if (r.why) { console.log(row(r, 'left out: ' + r.why)); continue; }
      // Three hearts: a day more than the quickest, so that one evening may be lost to looking around.
      const fast = r.ways.free.best + 1, tooEasy = r.idle.days <= DAYS || r.adviser <= fast || quantile(r.casual, 0.5) <= fast, why = tooEasy ? 'too easy' : solving(r).length < 2 ? 'only one way' : fast >= DAYS ? 'too slow' : r.lost > CASUAL / 4 ? 'too hard' : '';
      console.log(row(r, why ? 'left out: ' + why : `fast ${fast}`));
      if (!why) good.push({ rescue: r.t.rescue, plan: r.t.plan, turn: r.t.turn, season: r.t.season, map: r.t.map, seed: r.t.seed, aims: r.t.aims, fast });
    }
    // The three problems take turns as long as there are enough, and a plan stays away for as long as it can.
    const order = [];
    while (good.length) {
      const cost = t => { const ago = test => { const i = order.findLastIndex(test); return i < 0 ? 99 : order.length - i; }; return (ago(o => o.rescue === t.rescue) < 3 ? 20 / ago(o => o.rescue === t.rescue) : 0) + Math.max(0, 9 - ago(o => o.rescue === t.rescue && o.plan === t.plan)) + (order.at(-1)?.season === t.season ? 1 : 0) - good.filter(o => o.rescue === t.rescue).length / 4; };
      order.push(good.splice(good.indexOf(good.reduce((a, b) => cost(b) < cost(a) ? b : a)), 1)[0]);
    }
    if (order.length) writeFileSync(new URL('../js/rules/daily/rescues.js', import.meta.url), `// Written by sim/rescues.mjs, which plays all of them: do not change by hand. One every other day, in this order, and then from the start again.\n// plan, turn: which town of js/rules/daily/rescue.js, and how it is turned. map: seed of the random map, seed: of the weather and the dice. aims: what it takes, the problem first. fast: the most days for three hearts.\nexport const RESCUE_DAYS = [\n${order.map(t => `  ${JSON.stringify(t).replace(/"(\w+)":/g, '$1: ').replace(/,(?=\w)/g, ', ').replace(/"/g, "'").replace(/\{/g, '{ ').replace(/\}/g, ' }')},`).join('\n')}\n];\n`);
    console.log(`${order.length} of ${runs.length} rescues are good`);
  }
}
