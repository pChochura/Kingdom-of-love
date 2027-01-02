// Checks how fast love fades: node --no-warnings sim/fading.mjs [seed=1]
// The limit follows the share of love that is missing, the night takes what was foretold, and rivals keep their own limit.
import { Game, FADE, FADES, fading, missingOf } from '../js/rules/game.js';
import { freshGame, play } from './bot.mjs';

const seed = Number(process.argv[2] ?? 1) * 7919;
let checks = 0; const ok = (test, what) => { checks++; if (!test) { console.error('WRONG', what); process.exitCode = 1; } }, near = (a, b) => Math.abs(a - b) < 1e-9;
for (const need of [50, 100, 600]) {
  for (const [share, most] of [[0.1, 6], [0.5, 10], [1, 15], [2, 15]]) ok(near(fading(-share * need, need), -Math.min(share * need, most)), `${share} of ${need} missing`);
  for (let was = 0, i = 0; i <= 100; i++) { const now = fading(-need * i / 100, need); ok(now <= was, 'more missing fades no slower'); was = now; }
}
ok(fading(-2, 8) === -2 && fading(3, 8) === 3 && fading(0, 0) === 0 && missingOf(1, 8) === 0, 'small towns lose what is missing, and gains are left alone');

let deep = 0, last;
play({ seed, maxDays: 30, before: g => { last = g; } });
// The same town with its homes full and ever fewer trees: no night takes more than the limit.
for (let keep = 4; keep >= 0; keep--) {
  const s = JSON.parse(JSON.stringify(last)); let n = 0;
  s.figures = s.figures.filter(f => !['Tree', 'Conifer', 'Cherry', 'Walnut', 'Church', 'Library'].includes(f.type) || n++ % 4 < keep);
  for (const f of s.figures) if (f.type === 'House') f.level = 7;
  s.wish = null; const g = new Game(s), { loveProduction: raw, drain, love } = g;
  ok(near(g.loveChange, fading(raw, drain)), `the limit with ${keep} of 4 left`);
  if (g.loveChange > raw) deep++;
  ok(g.loveTonight >= g.loveChange - 1e-9, 'chores only give love back');
  const { report } = g.nextDay();
  if (!report.lines.some(l => l.love < 0)) ok(love - g.love <= FADE + FADES + 1e-9, `the night took ${love - g.love}`);
}
ok(deep > 0, 'the limit was reached at all');
const r = freshGame({ seed }).rivals.list[0]; r.loveProduction = -50; ok(r.loveChange === -6, 'rivals keep their limit');
console.log(`${checks} checks, ${deep} of 5 towns at the limit`);
