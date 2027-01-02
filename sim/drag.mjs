// How much weather costs a finished town: the same kingdom plays a year of 40 days without anyone building anything, once without weather
// and then with the weather of many climates. The numbers are the money it earned and the plants that withered, as a share of no weather at all.
//   node --no-warnings sim/drag.mjs [climates=40] [days=40]
import { freshGame } from './bot.mjs';
import { Game } from '../js/rules/game.js';

const [climates = 40, days = 40] = process.argv.slice(2).map(Number);
const g = freshGame({ seed: 7919, weather: false }); // the town is built as before weather, so that it is the same stable one whatever the weather does to it
for (let guard = 0; g.rank < 4 && guard < 120; guard++) {
  for (let n = 0; n < 40 && !g.over; n++) { const idea = g.advice.find(i => i.short === 0 && (i.kind === 'build' || i.kind === 'upgrade')); if (!idea || !(idea.kind === 'build' ? g.place(idea.type, idea.x, idea.y) : g.upgrade(idea.figure))) break; }
  g.nextDay();
}
// A year later, so that the weather is not the gentle first year.
const base = JSON.parse(JSON.stringify(g)); base.day = 41 + (base.day % 40);

function run(seed, { station = 0, drill = false, rank = base.rank } = {}) {
  const save = JSON.parse(JSON.stringify(base)); save.rank = rank;
  if (seed === null) delete save.climate; else save.climate = seed;
  const k = new Game(save);
  if (station) {
    const spot = k.spots('Station').sort((a, b) => b.score - a.score)[0];
    const f = { type: 'Station', x: spot.x, y: spot.y, level: station, ...(drill && { path: 'drill' }) };
    k.figures.push(f); k.recount();
  }
  const start = k.money; let withered = 0, repairs = 0;
  for (let i = 0; i < days && !k.over; i++) { k.wish = null; k.nextWishDay = 1e9; /* nobody answers wishes here: it is the weather that is measured */ const r = k.nextDay(); withered += r.died.length; repairs += r.report.lines.filter(l => l.kind === 'weather' && l.money < 0).reduce((s, l) => s - l.money, 0); }
  return { earned: k.money - start, love: k.love, withered, repairs };
}
const avg = (list, key) => list.reduce((s, r) => s + r[key], 0) / list.length;
const none = run(null), seeds = Array.from({ length: climates }, (_, i) => 1000 + i * 37);
console.log(`a town of ${base.figures.length} figures, ${days} days from day ${base.day}, ${climates} climates`);
console.log('no weather'.padEnd(26), `earned $${Math.round(none.earned).toLocaleString()}  withered ${none.withered}  love ${none.love.toFixed(0)}`);
for (const [label, options] of [['weather, no station', {}], ['weather, station 3', { station: 3 }], ['weather, storm drill', { station: 4, drill: true }]]) {
  const runs = seeds.map(s => run(s, options)), worst = runs.reduce((w, r) => r.earned < w.earned ? r : w);
  console.log(label.padEnd(26), `earned ${(avg(runs, 'earned') / none.earned * 100).toFixed(1)}%  worst ${(worst.earned / none.earned * 100).toFixed(1)}%  withered ${avg(runs, 'withered').toFixed(1)}  repairs $${Math.round(avg(runs, 'repairs'))}  love ${avg(runs, 'love').toFixed(0)}`);
}
