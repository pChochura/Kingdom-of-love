// Checks how long a day lasts to look at: node sim/pace.mjs
import { createPace, lengthOf } from '../js/world/pace.js';
let checks = 0; const ok = (test, what) => { checks++; if (!test) { console.error('WRONG', what); process.exitCode = 1; } };
const play = (p, seconds, day) => { for (let s = 0; s < seconds; s++) p.pass(1); const { hour } = p; p.next(day); return hour; };

ok(lengthOf([]) === 150 && lengthOf([200, 100, 3000]) === 200 && lengthOf([100, 200]) === 150, 'the day in the middle counts');
ok(lengthOf([1, 2, 1]) === 45 && lengthOf([9e9]) === 900, 'neither a flicker nor endless');
const p = createPace(null, 1);
ok(p.hour === 0, 'a day begins in the morning');
for (let d = 2; d < 8; d++) play(p, 300, d);
p.pass(150); ok(Math.abs(p.hour - 0.5) < 1e-9, 'after days of 5 minutes, half of one is 2.5');
p.pass(9999); ok(p.hour === 1, 'it stays evening'); p.next(9);
p.pass(150); ok(Math.abs(p.hour - 0.5) < 1e-9, 'one long day changes nothing');
const back = createPace(JSON.parse(JSON.stringify(p.state)), 9), other = createPace(p.state, 4);
ok(back.hour === p.hour && other.hour === 0, 'a page that loads anew goes on with the same day only');
for (let d = 10; d < 15; d++) play(p, 60, d);
p.pass(30); ok(Math.abs(p.hour - 0.5) < 1e-9, 'it follows a player who gets faster');
for (const bad of [7, 'x', { days: 5 }, { days: [null, -3, 'a', NaN] }, { days: [], day: 1, spent: -1 }]) ok(createPace(bad, 1).hour === 0, 'broken storage: ' + JSON.stringify(bad));
console.log(`${checks} checks, ${process.exitCode ? 'some WRONG' : 'all fine'}`);
