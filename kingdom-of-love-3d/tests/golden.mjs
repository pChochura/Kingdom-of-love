// What the rules make of some kingdoms, day by day, as short sums: whoever only moves code must not change any of them.
//   node tests/golden.mjs            compares, and says on which day a kingdom went another way
//   node tests/golden.mjs --write    after a change of the rules that was meant: writes them anew (npm run golden)
import './english.mjs';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { Game } from '../js/rules/game.js';
import { STARTS } from '../js/rules/land/lands.js';
import { openTown } from '../js/rules/daily/rescue.js';
import { townOn } from '../js/saves/town.js';
import { busyDay, dice, lateSave, load, saved } from './player.mjs';

const FILE = new URL('./golden.json', import.meta.url);
const fresh = (start, difficulty = 'normal') => new Game(null, 4242, difficulty, start);
export const KINGDOMS = {
  young: { days: 25, make: () => load(saved('young')) },
  hard: { days: 25, make: () => load(saved('hard')) },
  grown: { days: 25, make: () => load(saved('grown')) },
  late: { days: 75, purse: 300000, make: () => load(lateSave()) },
  'late, peaceful': { days: 45, purse: 300000, make: () => load(lateSave({ difficulty: 'peaceful' })) },
  ...Object.fromEntries(STARTS.map(({ id }) => [`new, ${id}`, { days: 15, make: () => fresh({ id, ...(id === 'random' && { seed: 77 }) }) }])),
  'new, easy': { days: 15, make: () => fresh({ id: 'classic' }, 'easy') },
  'town of the day': { days: 9, make: () => openTown(townOn('2026-12-30')) },
  'rescue of the day': { days: 9, make: () => openTown(townOn('2026-12-31')) },
};
// The last digits of a number may differ from one processor to the next.
const plain = o => JSON.stringify(o, (key, v) => typeof v === 'number' && !Number.isInteger(v) ? Number(v.toPrecision(9)) : v);
/** did: see busyDay(). */
export function sumsOf({ make, days, purse }, did) {
  const g = make(), roll = dice(5), out = [];
  for (let i = 0; i < days && !g.over; i++) {
    const { report, died, grown } = busyDay(g, roll, did, purse);
    out.push(createHash('sha256').update(plain([g, report.money, report.love, report.lines.map(l => l.text), died, grown.length])).digest('hex').slice(0, 8));
  }
  return out;
}
export const known = () => JSON.parse(readFileSync(FILE, 'utf8'));

if (process.argv[1] === import.meta.filename) {
  const did = new Map(), write = process.argv.includes('--write'), was = write ? {} : known(), now = {};
  for (const [name, kingdom] of Object.entries(KINGDOMS)) {
    const start = performance.now(), sums = now[name] = sumsOf(kingdom, did).join(' '), days = sums.split(' '), old = was[name]?.split(' ') ?? [], other = days.findIndex((s, i) => s !== old[i]);
    console.log(`${name.padEnd(20)}${String(days.length).padStart(3)} days ${(performance.now() - start).toFixed(0).padStart(6)} ms  ${write ? '' : other < 0 && days.length === old.length ? 'the same' : `DIFFERENT from its day ${other + 1} on`}`);
    if (!write && sums !== was[name]) process.exitCode = 1;
  }
  console.log([...did].map(([name, n]) => `${name} ${n}`).join(', '));
  if (write) writeFileSync(FILE, JSON.stringify(now, null, 2) + '\n');
}
