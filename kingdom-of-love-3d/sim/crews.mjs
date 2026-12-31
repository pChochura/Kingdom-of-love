// Checks the crews of workplaces in a kingdom the bot has built: node --no-warnings sim/crews.mjs [seed=1] [days=34] [difficulty=normal]
// or in one that was saved, which takes no time to play: sim/crews.mjs kingdom.json
// With enough people nothing may differ from an even share, hands are never given out twice, and what the build map promises is what building there brings.
import { readFileSync } from 'node:fs';
import { Game, TYPES } from '../js/rules/game.js';
import { play } from './bot.mjs';

const args = process.argv.slice(2), file = args[0]?.endsWith('.json') && args[0], [seed = 1, days = 34] = args.map(Number), difficulty = args[2] ?? 'normal';
let checks = 0; const ok = (test, what) => { checks++; if (!test) { console.error('WRONG', what); process.exitCode = 1; } }, near = (a, b) => Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));
let last; if (!file) play({ seed: seed * 7919, difficulty, maxDays: days, before: g => { last = g; } });
const json = file ? readFileSync(file, 'utf8') : JSON.stringify(last), copy = change => { const s = JSON.parse(json); change?.(s); return new Game(s); };
const sums = g => { let money = 0, love = 0; g.batch(() => { for (const p of g.recount()) { money += p.money; love += p.love; } money = money * g.incomeFactor; love -= g.drain; }); return { money, love }; };

const full = copy();
ok(full.population - full.soldiers >= full.jobs ? full.crews === null : full.crews, 'crews only when hands are short');
// Fewer and fewer beds: houses lose levels.
for (const share of [0.9, 0.7, 0.4, 0]) {
  const g = copy(s => { let left = Math.round(full.jobs * share); for (const f of s.figures) if (TYPES[f.type].cap) { delete f.lodgers; f.level = 1; } s.figures = s.figures.filter(f => { if (!TYPES[f.type].cap?.[0]) return true; left -= 2; return left >= 0; }); });
  const { crews } = g, places = g.figures.filter(f => g.jobsOf(f));
  if (!crews) { ok(g.population >= g.jobs, 'no crews though hands are short'); continue; }
  ok(places.reduce((n, f) => n + g.crewOf(f), 0) === Math.min(g.jobs, g.population - g.soldiers), `everybody works once at ${share}`);
  ok(places.every(f => crews.get(f) <= g.jobsOf(f)), 'no crew is too large');
  ok(JSON.stringify([...copy(s => { s.figures = JSON.parse(JSON.stringify(g.figures)); }).crews.values()]) === JSON.stringify([...crews.values()]), 'the same town has the same crews');
  for (const f of places) if (g.deserted(f)) ok(!g.unitsOf(f) && !g.production(f).money, `an empty ${f.type} makes something`);
  const marked = places.find(f => g.deserted(f)), hands = g.population - g.soldiers;
  if (marked && hands) { g.staffFirst(marked, true); ok(g.crewOf(marked) === Math.min(hands, g.jobsOf(marked)), 'staff first'); ok(new Game(JSON.parse(JSON.stringify(g))).figures.some(f => f.first), 'kept in the save'); g.staffFirst(marked, false); }
  // The build map against really building there.
  for (const type of ['House', 'Sawmill', 'Mill', 'Fishery', 'Farm', 'Tree', 'Carpenter', 'Market', 'Church', 'PavedRoad', 'Wheat', 'Stable']) {
    if (!g.unlocked(type)) continue;
    const free = g.places(type), some = free.filter((_, i) => i % Math.ceil(free.length / 4) === 0), was = sums(g), start = performance.now(), told = g.spots(type, some), time = performance.now() - start;
    if (process.env.TIMES && some.length) console.log(share, type, (time / some.length).toFixed(2), 'ms a tile');
    for (const s of told) {
      const real = g.figures, gone = g.figureAt(s.x, s.y), f = { type: TYPES[type].lays ? 'Road' : type, x: s.x, y: s.y, level: TYPES[type].lays ?? 1 }; if (TYPES[type].maxLife) f.life = TYPES[type].maxLife(f);
      g.figures = [...real.filter(o => o !== gone), f]; const now = sums(g); g.figures = real;
      ok(near(s.money, now.money - was.money) && near(s.love, now.love - was.love), `${type} at ${s.x},${s.y}, ${share}: told ${s.money.toFixed(3)} ${s.love.toFixed(3)}, is ${(now.money - was.money).toFixed(3)} ${(now.love - was.love).toFixed(3)}`);
    }
  }
}
console.log(`${file || `seed ${seed}, day ${days}, ${difficulty}`}: ${checks} checks, ${process.exitCode ? 'some WRONG' : 'all fine'}`);
