// Checks the scenes of battles without a screen: every land, every outcome, few and many fighters, empty land and land full of buildings.
//   node --no-warnings sim/battles.mjs
// What is seen has to agree with what the rules said: how many come, how many are hurt, which buildings are hit; and nobody stands in a house or gets lost.
import { SIZE, landAt } from '../js/rules/kingdom.js';
import { rngOf } from '../js/rules/land/shapes.js';
import { MOST_A_SIDE, at, stage } from '../js/world/battle/battle-scene.js';
import { LANDS, shoreSides } from '../js/rules/land/lands.js';

const HALF = (SIZE - 1) / 2, faults = new Map(), say = (what, where) => faults.set(what, [...faults.get(what) ?? [], where]);
let scenes = 0, longest = 0;
/** A shore as sea/fleet.js tells of it, with a beach of the least width there is. */
function shoreAt(land, x, y, figures, width) {
  const [dx, dz] = shoreSides(x, y)[0], off = (px, pz) => Math.hypot(Math.max(land.x - 0.5 - HALF - px, 0, px - (land.x + land.w - 0.5 - HALF)), Math.max(land.y - 0.5 - HALF - pz, 0, pz - (land.y + land.h - 0.5 - HALF)));
  const decks = figures.filter(f => ['Harbour', 'Landing', 'Fishery'].includes(f.type) && shoreSides(f.x, f.y).length).map(f => ({ x: f.x - HALF, z: f.y - HALF, dx: shoreSides(f.x, f.y)[0][0], dz: shoreSides(f.x, f.y)[0][1], length: 2 }));
  return { x: x - HALF, z: y - HALF, dx, dz, decks, inland: (px, pz) => width - off(px, pz), mooring: { x: x - HALF + dx * 5, z: y - HALF + dz * 5 } };
}
function town(land, share, rng) {
  const out = [], quay = land.landing ?? { x: land.x + land.w - 1, y: land.y + land.h - 4 };
  for (let y = land.y; y < land.y + land.h; y++) for (let x = land.x; x < land.x + land.w; x++) {
    if (landAt(x, y) !== land) continue;
    if (x === quay.x && y === quay.y) out.push({ type: land === LANDS[0] ? 'Harbour' : 'Landing', x, y, level: 1 });
    else if (rng() < share) out.push({ type: ['House', 'House', 'Road', 'Tree', 'Barracks', 'Watchtower', 'Mill', shoreSides(x, y).length ? 'Fishery' : 'House'][Math.floor(rng() * 8)], x, y, level: 1 + Math.floor(rng() * 4) });
  }
  return { figures: out, quay };
}
function check(facts, land, figures, shore, name) {
  const play = stage(facts, { land, figures, shore }), { actors, end, turn } = play; scenes++; longest = Math.max(longest, end);
  const shown = (n, lost) => n > MOST_A_SIDE ? lost && Math.max(1, Math.round(lost * MOST_A_SIDE / n)) : lost, team = side => actors.filter(a => a.side === side), hurt = side => play.casualties.filter(a => a.side === side).length;
  if (team('attack').length !== Math.min(facts.attackers, MOST_A_SIDE)) say('number of attackers', name);
  if (team('defend').length !== Math.min(facts.defenders, MOST_A_SIDE)) say('number of defenders', name);
  if (team('defend').length + team('ally').length > MOST_A_SIDE) say('too many defenders', name);
  if (team('attack').length && team('defend').length + team('ally').length + team('folk').length && hurt('attack') !== shown(facts.attackers, facts.attackersLost)) say('attackers hurt', `${name} ${hurt('attack')}/${facts.attackersLost}`);
  if (hurt('defend') !== shown(facts.defenders, facts.defendersLost)) say('defenders hurt', `${name} ${hurt('defend')}/${facts.defendersLost}`);
  if (hurt('folk') || hurt('ally')) say('villagers or allies hurt', name);
  if (play.hits.length !== facts.hit.length || play.hits.some(h => !facts.hit.includes(h.figure) || !(h.t > turn && h.t < end))) say('buildings hit', `${name} ${play.hits.map(h => h.t.toFixed(1))} of ${end.toFixed(1)}`);
  if (Boolean(play.flag.to) !== (facts.won && !facts.raid)) say('flag', name);
  if (!(end > turn && end < 75)) say('length', `${name} ${end}`);
  const loot = actors.some(a => a.side === 'attack' && a.track.steps.some(s => ['crate', 'sack'].includes(s.hold))); if (loot && !(facts.loot > 0 && facts.won && facts.raid)) say('loot that nobody took', name);
  const built = new Set(figures.filter(f => !['Road', 'Landing', 'Harbour'].includes(f.type)).map(f => f.x + ',' + f.y));
  for (const a of actors) {
    for (let i = 1; i < a.track.steps.length; i++) if (a.track.steps[i].from < a.track.steps[i - 1].to - 1e-6) say('time runs backwards', name);
    for (let t = 0; t <= end; t += 0.5) {
      const p = at(a.track, t);
      if (![p.x, p.z, p.s, p.speed].every(Number.isFinite)) { say('no number', name); break; }
      if (p.s < 0.5 || a.post !== null) continue;
      const i = Math.round(p.x + HALF), j = Math.round(p.z + HALF), deep = Math.max(Math.abs(p.x + HALF - i), Math.abs(p.z + HALF - j));
      if (built.has(i + ',' + j) && deep < 0.24 && landAt(i, j) === land) { say('inside a building', `${name} ${a.side} ${t}`); break; }
      if (shore.inland(p.x, p.z) < -0.75) { say('out at sea', `${name} ${a.side} ${t}`); break; }
    }
    if (a.side === 'attack' && (facts.raid || !facts.won) && at(a.track, end).s > 0.5) say('left behind', name);
  }
}
for (const share of [0, 0.35, 0.7, 1]) for (const land of LANDS.filter(l => !l.shape && !l.old)) for (const own of land.rival ? [true, false] : [false, true]) {
  const rng = rngOf(Math.round(share * 100) * 977 + land.x * 131 + land.y + (own ? 7 : 0)), { figures, quay } = town(land, share, rng);
  for (const [n, d, helpers] of [[1, 0, []], [3, 0, []], [7, 4, []], [6, 0, [{ color: '#fff', soldiers: 4 }]], [20, 35, [{ color: '#fff', soldiers: 30 }]], [60, 60, []], [140, 90, []]]) for (const won of [true, false]) for (const raid of [true, false]) for (const width of [0.86, 2.2]) {
    const lost = k => Math.min(k, Math.round(k * (won ? 0.15 : 0.45) * (0.8 + rng() * 0.4))), strong = figures.filter(f => f.level > 1 && f.type !== 'Road');
    const facts = { army: Math.floor(rng() * 50) + 1, own, raid, land: land.name, rival: 'Rosmere', color: '#2f7f86', won, attackers: n, attackersLost: n === 1 && rng() < 0.5 ? 1 : lost(n), defenders: d, defendersLost: lost(d), helpers, loot: won && raid ? 200 : 0, hit: won && raid ? strong.slice(0, 2) : [], text: '' };
    check(facts, land, figures, shoreAt(land, quay.x, quay.y, figures, width), `${land.name} ${share} ${n}:${d} ${own ? 'own ' : ''}${raid ? 'raid' : 'invasion'} ${won ? 'won' : 'lost'} beach ${width}`);
  }
}
for (const [what, where] of faults) console.log(`${what}: ${where.length}, such as\n  ${where.slice(0, 3).join('\n  ')}`);
console.log(`${scenes} scenes, the longest ${longest.toFixed(0)} seconds, ${faults.size ? 'with faults' : 'no faults'}`);
process.exitCode = faults.size ? 1 : 0;
