// Writes saved kingdoms that stand on a day of each weather, to look at them in a browser. node sim/saves.mjs outDir
import { writeFileSync, mkdirSync } from 'node:fs';
import { freshGame } from './bot.mjs';
import { WEATHER_IDS } from '../js/weather.js';

const out = process.argv[2] ?? '/tmp/weather-saves';
mkdirSync(out, { recursive: true });
const g = freshGame({ seed: 7919 });
// Play to a won kingdom with the same bot as the sim, so that there is a town to look at.
const { play } = await import('./bot.mjs');
let guard = 0;
while (g.rank < 4 && guard++ < 120) {
  for (let n = 0; n < 40 && !g.over; n++) { const idea = g.advice.find(i => i.short === 0 && (i.kind === 'build' || i.kind === 'upgrade')); if (!idea || !(idea.kind === 'build' ? g.place(idea.type, idea.x, idea.y) : g.upgrade(idea.figure))) break; }
  g.nextDay();
}
const base = JSON.parse(JSON.stringify(g));
const found = {};
for (let d = base.day; d < base.day + 4000 && Object.keys(found).length < WEATHER_IDS.length * 2; d++) {
  const w = g.weatherOn(d);
  for (const [key, ok] of [[w.id + '-' + w.severity, true]]) if (ok && !found[key] && (w.id === 'fair' ? w.severity === 0 : true)) found[key] = d;
}
const picks = {};
for (const id of WEATHER_IDS) {
  const keys = Object.keys(found).filter(k => k.startsWith(id + '-'));
  const best = keys.find(k => k.endsWith('-3')) ?? keys.find(k => k.endsWith('-2')) ?? keys[0];
  if (best) picks[id] = found[best];
}
for (const [id, day] of Object.entries(picks)) {
  const save = { ...base, day };
  writeFileSync(`${out}/${id}.json`, JSON.stringify(save));
}
console.log(JSON.stringify(picks));
// A kingdom with a weather station of each level, in the middle of the town, to look at the model.
for (const level of [1, 2, 3, 4]) {
  const k = JSON.parse(JSON.stringify(base)), at = k.figures.find(f => f.type === 'Monument');
  const spots = g.spots('Station').sort((a, b) => Math.hypot(a.x - at.x, a.y - at.y) - Math.hypot(b.x - at.x, b.y - at.y));
  k.figures.push({ type: 'Station', x: spots[0].x, y: spots[0].y, level }); k.day = picks.fair;
  writeFileSync(`${out}/station${level}.json`, JSON.stringify(k));
}
