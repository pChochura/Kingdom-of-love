// Checks the bars for food, comfort and luxury in kingdoms the bot builds: node --no-warnings sim/needs.mjs [seed=1] [days=48]
// or in one that was saved, which takes no time to play: sim/needs.mjs kingdom.json. It has to be a City (rank 3) at least.
// Every good has its part, new ones are announced first, love never passes its ceiling, and saves and undo keep all of it.
import { readFileSync } from 'node:fs';
import { Game, COMFORTS, TYPES } from '../js/rules/game.js';
import { NEW_DAYS, OLD_DAYS, SINKS, groupOf, maker } from '../js/rules/needs.js';
import { play } from './bot.mjs';

const args = process.argv.slice(2), file = args[0]?.endsWith('.json') && args[0], [seed = 1, days = 48] = args.map(Number);
let checks = 0; const ok = (test, what) => { checks++; if (!test) { console.error('WRONG', what); process.exitCode = 1; } };
const copy = (g, change) => { const s = JSON.parse(JSON.stringify(g)); change?.(s); return new Game(s); }, state = g => JSON.stringify([g.needs, g.fed, g.feast]);
let was = {}, told = {}, last, slept;
const look = g => {
  last = g;
  for (const [good, day] of Object.entries(g.needs)) {
    ok(g.unlocked(maker(good)), `${good} is asked for but cannot be made`);
    if (!(good in was)) { told[good] = g.day; ok(day === g.day + NEW_DAYS || day === g.day - 1 + NEW_DAYS, `${good}, new on day ${g.day}, counts from ${day}`); }
    else ok(day === was[good], `${good} moved to another day`);
  }
  was = { ...g.needs };
  for (const b of g.bars) {
    const c = g.comforts.find(c => c.id === b.id);
    ok(b.share >= 0 && b.share <= 1, `${b.id} at ${b.share}`);
    if (b.state !== 'on') { ok(!c || c.share === 1, `${b.id} holds something back though nothing counts`); continue; }
    ok(b.parts.filter(p => p.state === 'on').length === c.counts, `${b.id}: as many segments as goods that count`);
    if (b.parts.some(p => p.state === 'on' && !p.have)) ok(c.share < 1, `${b.id} is full without one of its goods`);
    ok(c.share <= c.supplied + 1e-9, `${b.id}: the bar is fuller than the tables`);
  }
  const before = g.love; g.batch(() => { ok(g.loveTonight <= Math.max(0, g.ceiling - g.love) + 1e-9, 'the forecast passes the ceiling'); });
  if (slept !== undefined && g.fed < 1) ok(g.pace < 1 && g.pace >= 0.75, 'hungry people work slower');
  slept = before; ok(state(copy(g)) === state(g), `a save on day ${g.day} forgets something`);
};
// A saved kingdom has had its first bars for long: it is looked at for ten days, and nobody builds.
let end;
if (file) { const g = new Game(JSON.parse(readFileSync(file, 'utf8'))); was = { ...g.needs }; for (let i = 0; i < 10 && !g.over; i++) { look(g); g.nextDay(); } end = { reached: g.rank }; } else end = play({ seed: seed * 7919, maxDays: days, before: look });
ok(end.reached >= 3, file ? 'the saved kingdom is a City' : `the bot reaches City by day ${days}`);

// Nobody makes food: love stops at 60% and sinks slowly, food makers keep working, nothing is lost.
const hungry = copy(last, s => { s.figures = s.figures.filter(f => groupOf(TYPES[f.type].good)?.id !== 'food'); s.needs = { Flour: 1, Fish: 1, Cheese: 1 }; s.love = 90; s.festival = null; });
ok(hungry.ceiling < 100 && hungry.bars.find(b => b.id === 'food').share < 1, 'hunger lowers the ceiling');
const top = hungry.ceiling; ok(hungry.loveTonight >= -SINKS - 1e-9 || hungry.loveDrift < 0, 'love above the ceiling sinks slowly'); hungry.addLove(50); ok(hungry.love === 90, 'nothing lifts love above the ceiling');
hungry.love = top - 1; hungry.addLove(50); ok(Math.abs(hungry.love - top) < 1e-9, 'love reaches the ceiling'); hungry.nextDay(); ok(hungry.pace < 1, 'people are slower after a hungry night');

// Houses need comfort, the great need luxury.
const bare = copy(last, s => { s.rank = 5; s.figures = s.figures.filter(f => !['comfort', 'luxury'].includes(groupOf(TYPES[f.type].good)?.id)); s.needs = Object.fromEntries(COMFORTS.flatMap(c => c.goods).filter(good => last.unlocked(maker(good))).map(good => [good, 1])); });
ok(bare.heldBack('House', 5) && !bare.heldBack('House', 4), 'larger houses need comfort');
ok(bare.heldBack('Church', 7) && !bare.heldBack('Church', 6) && bare.heldBack('Inn', 4), 'the top levels need luxury');
const mega = Object.keys(TYPES).find(type => TYPES[type].mega); ok(bare.heldBack(mega, 1), 'the great buildings need luxury');

// A kingdom from before there were bars.
const old = copy(last, s => { s.edition = 5; delete s.needs; delete s.fed; delete s.feast; });
ok(Object.values(old.needs).length > 0 && Object.values(old.needs).every(d => d === old.day + OLD_DAYS) && old.pace === 1 && old.ceiling === 100, 'an old kingdom gets ten days');
for (const bad of [{ needs: { Gold: 3 } }, { needs: { Fish: 1e6 } }, { needs: [1] }, { fed: 2 }, { feast: { nights: 9, last: 0 } }]) { let threw = false; try { copy(last, s => Object.assign(s, bad)); } catch { threw = true; } ok(threw, `reads ${JSON.stringify(bad)}`); }

// Full bars for five nights bring a feast, once in ten days.
const rich = copy(last, s => { s.festival = null; s.love = 50; }); let feasts = [];
Object.defineProperty(rich, 'comforts', { get: () => COMFORTS.map(c => ({ ...c, need: 1, have: 1, supplied: 1, share: 1, counts: 1, goods: {} })) });
for (let i = 0; i < 17 && !rich.over; i++) { rich.nextDay(); if (rich.festival?.feast) { feasts.push(rich.day); ok(state(copy(rich)) === state(rich) && copy(rich).festival.feast, 'a feast is kept in the save'); } }
ok(feasts.length === 2 && feasts[1] - feasts[0] === 10, `feasts on ${feasts}`);
console.log(`${file || `seed ${seed}, ${days} days`}: rank ${end.reached}, ${Object.keys(told).length} goods announced, ${checks} checks, ${process.exitCode ? 'some WRONG' : 'all fine'}`);
