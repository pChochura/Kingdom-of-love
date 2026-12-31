// The script of a battle: who runs where and when, from what the rules say happened (see takeBattles() in rivals.js).
// The rules have decided everything before; this only shows it. It knows nothing of the screen, so it can be tested without one.
// Every place is a matter of the time alone: at() tells where somebody is at any second, so a scene can be skipped, hurried or stopped anywhere.
import { SIZE, TYPES, hasDoor, landAt, middleOf, roomIn, tilesOf } from '../../rules/kingdom.js';
import { rngOf } from '../../rules/land/shapes.js';
import { boxOf } from '../../rules/land/lands.js';

const HALF = (SIZE - 1) / 2;
/** Most fighters of a side that are drawn. Above that one stands for several. */
export const MOST_A_SIDE = 60;
const FOLK = 8, ONLOOKERS = 8, ARCHERS = 4; // most villagers who fight, who run for their doors, and most towers that shoot
const GAP = 0.25; // between two people in a row
const DECK = 0.36, SHIP = 0.75; // how far to both sides of its middle a jetty is in the way of people, and of ships
const LAND = 4, MEET = 10; // seconds: the ships touch the beach, the two sides meet
const RUN = 1.15, WALK = 0.42; // tiles a second
/** The floor of a watchtower by its level, and how far from the middle an archer stands on it. */
const TOWER = [[0.67, 0.03], [0.54, 0.05], [0.95, 0.14], [1.23, 0.2]];
/** The colours of the player: what the soldiers wear, and the sail of their ships. */
export const MINE = '#d1495b', SAIL = '#e0607e';
const TOOLS = ['broom', 'fork', 'hoe'];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const away = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** What somebody does, one thing after another: { from, to, x0, z0, x1, z1, motion, face, hold, s0, s1 }; s: size, 0 is out of sight. */
class Track {
  constructor({ x, z }, t = 0, hold = 'none') { Object.assign(this, { x, z, t, hold, s: 0, steps: [] }); }
  #add(to, { x = this.x, z = this.z, motion = null, face = null, s = this.s } = {}) {
    this.steps.push({ from: this.t, to, x0: this.x, z0: this.z, x1: x, z1: z, motion, face, hold: this.hold, s0: this.s, s1: s });
    Object.assign(this, { x, z, s, t: to });
    return this;
  }
  /** Until second `to`. face: a point to look at. */
  stay(to, motion = 'idle', face = null) { return to > this.t ? this.#add(to, { motion, face }) : this; }
  /** To each of these points, around whatever is in the way as far as route is known, see stage(). */
  go(points, speed = RUN) { for (const p of points) for (const { x, z } of this.route?.(this, p) ?? [p]) { const d = Math.hypot(x - this.x, z - this.z); if (d > 0.01) this.#add(this.t + d / speed, { x, z }); } return this; }
  appear() { return this.#add(this.t + 0.2, { s: 1 }); }
  vanish() { return this.#add(this.t + 0.2, { s: 0 }); }
  take(hold) { this.hold = hold; return this; }
}
const lengthOf = (points, from) => points.reduce((n, p) => { n += away(from, p); from = p; return n; }, 0);
/** Where the owner of a track is at second t: { x, z, s, speed, motion, face, hold, yaw }; yaw only on the way. */
export function at({ steps }, t) {
  let i = steps.length - 1; while (i > 0 && steps[i].from > t) i--;
  const { from, to, x0, z0, x1, z1, motion, face, hold, s0, s1 } = steps[i], k = to > from ? clamp((t - from) / (to - from), 0, 1) : 1, d = Math.hypot(x1 - x0, z1 - z0), over = t > to && i === steps.length - 1;
  const going = d > 0.005 && !over;
  return { x: x0 + (x1 - x0) * k, z: z0 + (z1 - z0) * k, s: t < from ? 0 : s0 + (s1 - s0) * k, speed: going ? d / (to - from) : 0, motion, face, hold, yaw: going ? Math.atan2(x1 - x0, z1 - z0) : null };
}

/** The tiles of a land with a strip of beach around them, and the ways over what is open there. */
function netOf(own, figures) {
  const land = boxOf(own), w = land.w + 2, h = land.h + 2, open = new Uint8Array(w * h), what = Array(w * h).fill(null); // open: 1 ground, 2 road
  const cell = (x, z) => { const i = Math.round(x + HALF) - land.x + 1, j = Math.round(z + HALF) - land.y + 1; return i < 0 || j < 0 || i >= w || j >= h ? -1 : j * w + i; };
  const middle = c => ({ x: land.x + c % w - 1 - HALF, z: land.y + Math.floor(c / w) - 1 - HALF });
  for (const f of figures) if (!TYPES[f.type].onTop) for (const [x, y] of tilesOf(f)) { const c = cell(x - HALF, y - HALF); if (c >= 0) what[c] = f; }
  const around = c => { const x = c % w, y = Math.floor(c / w), out = []; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if ((i || j) && x + i >= 0 && x + i < w && y + j >= 0 && y + j < h) out.push([c + j * w + i, i && j]); return out; };
  const mine = (c, i = 0, j = 0) => landAt(land.x + c % w - 1 + i, land.y + Math.floor(c / w) - 1 + j) === own, rim = c => !mine(c) && [-1, 0, 1].some(j => [-1, 0, 1].some(i => mine(c, i, j)));
  // Wild land has trees and rocks: people stay on the ground the town has cleared, as in people.js, and on the beach.
  for (let c = 0; c < open.length; c++) open[c] = rim(c) ? 1 : what[c] ? what[c].type === 'Road' ? 2 : 0 : around(c).some(([o]) => what[o]) ? 1 : 0;
  const beside = c => around(c).filter(([o, corner]) => !corner && open[o]).map(([o]) => o);
  /** The way from every cell to one of them: { next, cost }, next -1 where none leads there. */
  function flood(goal) {
    const next = new Int32Array(w * h).fill(-1), cost = new Float64Array(w * h).fill(Infinity), queue = [goal];
    next[goal] = goal; cost[goal] = 0;
    for (let q = 0; q < queue.length; q++) {
      const a = queue[q];
      for (const [b, corner] of around(a)) {
        if (!open[b]) continue;
        if (corner) { const x = Math.floor(a / w) * w + b % w, y = Math.floor(b / w) * w + a % w; if (open[x] !== 1 || open[y] !== 1 || open[a] !== 1 || open[b] !== 1) continue; } // across open ground only
        const c = cost[a] + (corner ? 1.42 : 1);
        if (c < cost[b] - 1e-9) { cost[b] = c; next[b] = a; queue.push(b); }
      }
    }
    return { next, cost };
  }
  /** Whether one can walk straight from a to b without going through a house. */
  function clear(a, b) {
    const n = Math.ceil(away(a, b) / 0.1);
    for (let i = 1; i < n; i++) { const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n, c = cell(x, z); if (c >= 0 && what[c] && !open[c]) { const m = middle(c); if (Math.abs(x - m.x) < 0.38 && Math.abs(z - m.z) < 0.38) return false; } }
    return true;
  }
  const floods = new Map();
  function route(a, b) {
    if (clear(a, b)) return [b];
    const near = p => { const c = cell(clamp(p.x + HALF, land.x - 1, land.x + land.w) - HALF, clamp(p.z + HALF, land.y - 1, land.y + land.h) - HALF), all = open[c] ? [c] : around(c).filter(([o]) => open[o]).map(([o]) => o); return all.sort((i, j) => away(middle(i), p) - away(middle(j), p))[0]; };
    const from = near(a), to = near(b); if (from === undefined || to === undefined) return [b];
    if (!floods.has(to)) floods.set(to, flood(to));
    const { next } = floods.get(to), points = []; let c = from; if (next[c] < 0) return [b];
    for (;;) { points.push(middle(c)); if (next[c] === c) break; c = next[c]; }
    // No need to go to the middle of every tile: on to the farthest point that can be reached straight.
    const out = []; let here = a;
    for (points.push(b); points.length;) { let i = points.length - 1; while (i > 0 && !clear(here, points[i])) i--; here = points[i]; out.push(here); points.splice(0, i + 1); }
    return out;
  }
  return { cell, middle, open, beside, flood, route };
}

/**
 * The whole scene. facts: one battle of takeBattles(). land: where. figures: all that stands there now. shore: the place where ships put in,
 * { x, z, dx, dz, inland(x, z), mooring }, see shoreOf() in sea/fleet.js: dx, dz point out to sea, inland tells how far from the water a spot is.
 * Returns { actors, ships, arrows, hits, flag, shots, cues, turn, end, ... }, all times in seconds from the beginning:
 *   actors: [{ track, side: 'attack' | 'defend' | 'ally' | 'folk', color, nr, beat, post }], ships: [{ way: [{ t, x, z, yaw }], color }],
 *   hits: [{ t, figure, x, z }], the moments when buildings lose their level, shots: [{ t, x, z, far, yaw }], where the camera should be by then.
 */
export function stage(facts, { land, figures, shore }) {
  const rng = rngOf(facts.army * 7919 + facts.attackers * 31 + facts.defenders), between = (a, b) => a + rng() * (b - a), pick = list => list[Math.floor(rng() * list.length)];
  const net = netOf(land, figures), { won, raid } = facts, colorA = facts.own ? MINE : facts.color, colorD = facts.own ? facts.color : MINE;
  // A spot by how far along the shore and how far out to sea it lies from the tile of the quay.
  const spot = (a, o) => ({ x: shore.x + shore.dx * o + shore.dz * a, z: shore.z + shore.dz * o - shore.dx * a, a, o });
  const room = s => { let n = 0; while (landAt(Math.round(spot(s * (n + 1), 0).x + HALF), Math.round(spot(s * (n + 1), 0).z + HALF)) === land) n++; return n; };
  const left = room(-1), right = room(1), side = right >= left ? 1 : -1;
  const edge = a => { let o = 0.55; while (o < 5 && shore.inland(spot(a, o).x, spot(a, o).z) > 0) o += 0.05; return o; }; // where the water begins

  // ---- who fights. Villagers take up what they have when there are too few soldiers.
  const scaled = (n, lost) => { const shown = Math.min(n, MOST_A_SIDE); return { shown, lost: lost && Math.min(shown, Math.max(1, Math.round(lost * shown / n))) }; };
  const attack = scaled(facts.attackers, facts.attackersLost), defend = scaled(facts.defenders, facts.defendersLost);
  const allies = facts.helpers.flatMap(h => Array.from({ length: Math.min(h.soldiers, 20) }, () => h.color)).slice(0, MOST_A_SIDE - defend.shown);
  const doors = figures.filter(hasDoor).flatMap(f => { const cells = [...new Set(tilesOf(f).flatMap(([x, y]) => net.beside(net.cell(x - HALF, y - HALF))))]; return cells.length ? [{ f, cells }] : []; });
  const lived = figures.reduce((n, f) => n + (TYPES[f.type].military ? 0 : roomIn(f)), 0), brave = clamp(attack.shown + 1 - defend.shown - allies.length, 0, Math.min(FOLK, lived));
  const homeCount = defend.shown + allies.length + brave;

  // ---- the field: rows of places on the beach beside the jetty, the first row of both sides face to face
  const crowdOf = Math.max(attack.shown, homeCount), wide = clamp(Math.ceil(crowdOf / 3), Math.min(crowdOf, 5), 18) * GAP, half = wide / 2;
  const planks = shore.decks.map(d => ({ a: (d.x - shore.x) * shore.dz - (d.z - shore.z) * shore.dx, same: d.dx === shore.dx && d.dz === shore.dz })).filter(d => d.same).map(d => d.a), dry = (a, room) => planks.every(p => Math.abs(p - a) > room);
  // Where most of it is free of jetties, close to the quay.
  const middles = []; for (let a = -left - 0.2; a <= right + 0.2; a += GAP) { let bad = Math.abs(a) * 0.5 + Math.max(0, a + half - right - 0.6, -left - 0.6 - a + half) * 3; for (let b = -half; b <= half; b += GAP) if (!dry(a + b, DECK)) bad += 1; middles.push({ a, bad }); }
  const c0 = middles.reduce((a, b) => b.bad < a.bad ? b : a).a, columns = [];
  for (let a = -left - 0.7; a <= right + 0.7; a += GAP) { const e = edge(a); if (e > 0.95) columns.push({ a, edge: e, front: 0.5 + clamp((e - 0.5) * 0.45, 0.3, 0.9), far: Math.max(0, Math.abs(a - c0) - half) }); }
  const muster = net.cell(spot(c0, 1).x, spot(c0, 1).z), home = net.flood(muster);
  const free = p => home.cost[net.cell(p.x, p.z)] < Infinity; // one can stand there, and get there
  function places(n, sign) {
    const out = [];
    for (const c of columns) for (let row = 0; row < 9; row++) {
      const o = c.front + sign * (0.15 + row * 0.23), p = spot(c.a + (row % 2 ? GAP / 2 : 0) + between(-0.035, 0.035), o + (row && between(-0.04, 0.04)));
      if (dry(p.a, DECK - 0.1) && (sign > 0 ? o < c.edge + 0.3 : o > 0.5 || free(p))) out.push({ ...p, row, rank: row + c.far / GAP * 0.8 + Math.abs(c.a - c0) * 0.01 });
    }
    out.sort((p, q) => p.rank - q.rank);
    for (let i = 0; out.length < n; i++) { const o = out[i].o + 0.08 * sign, p = spot(out[i].a + GAP / 2, o); out.push({ ...out[i], ...(sign > 0 || o > 0.5 || free(p) ? p : spot(p.a, 0.5 + (i % 5) * 0.04)), row: 9 }); } // a tiny island: closer together
    return out;
  }
  const front = columns.reduce((a, b) => Math.abs(b.a - c0) < Math.abs(a.a - c0) ? b : a).front, field = spot(c0, front);
  /** From a cell to the field, each on their own line, and back again. */
  const way = (cell, shift = { x: between(-0.16, 0.16), z: between(-0.16, 0.16) }) => { const out = []; for (let c = cell; c >= 0; c = home.next[c]) { const m = net.middle(c); out.push({ x: m.x + shift.x, z: m.z + shift.z }); if (home.next[c] === c) break; } return out; };
  const reached = doors.map(({ f, cells }) => ({ f, cell: cells.reduce((a, b) => home.cost[b] < home.cost[a] ? b : a) })).filter(d => home.cost[d.cell] < Infinity).sort((a, b) => home.cost[a.cell] - home.cost[b.cell]);
  const homes = reached.filter(d => d.f.type !== 'Barracks').slice(0, 14), barracks = reached.filter(d => d.f.type === 'Barracks');
  /** The spot right before a door. */
  const step = ({ f, cell }) => { const m = net.middle(cell), [x, y] = tilesOf(f).reduce((a, b) => Math.hypot(b[0] - HALF - m.x, b[1] - HALF - m.z) < Math.hypot(a[0] - HALF - m.x, a[1] - HALF - m.z) ? b : a); return { x: m.x + (x - HALF - m.x) * 0.52, z: m.z + (y - HALF - m.z) * 0.52 }; };

  const flag = [1, -1].map(s => spot(c0 + s * side * (half + 0.55), 0.62)).find(p => dry(p.a, DECK) && p.a > -left - 0.8 && p.a < right + 0.8) ?? spot(c0, 0.6);
  const fight = homeCount > 0, turn = MEET + (fight ? clamp(8 + (attack.shown + homeCount) / 8, 9, 15) : 1.5), actors = [], cues = [], hits = [], shots = [];
  const cast = (track, side, color, more) => { track.route = net.route; const one = { track, side, color, beat: rng() * 7, post: null, ...more, nr: actors.length }; actors.push(one); return one; };

  // ---- the ships: out of the haze to the beach, and back the same way
  const count = Math.min(3, attack.shown), berths = [];
  for (let i = 0; i < count; i++) { // as close as they can lie to each other and to the field
    let best = c0; for (let off = 0; off < 8; off += 0.1) { const a = [c0 + off, c0 - off].find(a => dry(a, SHIP) && berths.every(b => Math.abs(b.a - a) > 1)); if (a !== undefined) { best = a; break; } }
    berths.push(spot(best, edge(best) + 0.42));
  }
  const inward = Math.atan2(-shore.dx, -shore.dz), out = Math.atan2(shore.dx, shore.dz);
  const ships = berths.map((b, i) => { const m = shore.mooring, s = spot(b.a, b.o + 2.2 + i * 0.4), from = { x: m.x + (b.x - field.x) * 0.8, z: m.z + (b.z - field.z) * 0.8 }; return { berth: b, color: facts.own ? SAIL : facts.color, way: [{ t: 0, ...from, yaw: Math.atan2(s.x - from.x, s.z - from.z) || inward }, { t: LAND - 1.6 + i * 0.3, x: s.x, z: s.z, yaw: inward }, { t: LAND + i * 0.3, x: b.x, z: b.z, yaw: inward }], from, off: s }; });
  const bow = i => { const b = ships[i % count].berth; return spot(b.a + between(-0.12, 0.12), b.o - 0.5); };

  // ---- the attackers jump ashore and form up
  const slots = places(attack.shown + attack.lost, 1), stands = places(homeCount + defend.lost, -1);
  const raiders = Array.from({ length: attack.shown }, (_, i) => {
    const start = LAND + (i % count) * 0.3 + 0.3 + Math.floor(i / count) * Math.min(0.3, 2.6 / Math.ceil(attack.shown / count)), one = cast(new Track(bow(i), start, 'spear'), 'attack', colorA, { ship: i % count, slot: slots[i] });
    one.track.appear().go([slots[i]]);
    return one;
  });
  // ---- the defenders come running from their houses
  const guards = [...Array.from({ length: defend.shown }, () => ['defend', colorD]), ...allies.map(color => ['ally', color]), ...Array.from({ length: brave }, () => ['folk', null])];
  const towers = figures.filter(f => f.type === 'Watchtower').map(f => ({ f, x: f.x - HALF, z: f.y - HALF })).filter(p => away(p, field) < 9).sort((a, b) => away(a, field) - away(b, field)).slice(0, Math.min(ARCHERS, Math.floor(homeCount / 2), Math.max(0, homeCount - defend.lost - 1)));
  // Whoever shoots from a tower is one of them, and nobody up there is hit.
  const line = [];
  guards.forEach(([side, color], i) => {
    const tower = towers[guards.length - 1 - i];
    if (tower) {
      const [y, r] = TOWER[tower.f.level - 1], d = away(tower, field) || 1, one = cast(new Track({ x: tower.x + (field.x - tower.x) / d * r, z: tower.z + (field.z - tower.z) / d * r }, 0, 'bow'), side, color, { post: y, beat: rng() });
      one.track.s = 1; one.track.stay(LAND + 1.5, 'idle', field).stay(turn + 0.5, 'shoot', field).stay(turn + 1, won ? 'idle' : 'cheer', field);
      return;
    }
    const slot = stands[line.length], from = side === 'folk' ? homes[line.length % homes.length] : barracks[i % barracks.length] ?? homes[i % homes.length];
    let points = from ? [step(from), ...way(from.cell)] : [spot(slot.a, 0.55)];
    const speed = RUN * between(0.95, 1.15); while (points.length > 1 && lengthOf([...points.slice(1), slot], points[0]) / speed > MEET - 1.2) points = points.slice(1); // from too far away: they are on their way already
    const [start, ...rest] = points, takes = lengthOf([...rest, slot], start) / speed;
    const one = cast(new Track(start, Math.max(0.4, Math.min(MEET - 0.7 - takes, 2.5) + between(-0.3, 0.3)), side === 'folk' ? TOOLS[line.length % 3] : 'spear'), side, color, { slot });
    one.track.appear().go([...rest, slot], speed);
    line.push(one);
  });

  // ---- the fight. Whoever is hit stumbles back out of the way and sits down; the next in line steps forward.
  const casualties = [];
  function plan(team, able, lost, all, foes) {
    const spare = all.slice(team.length), standing = new Set(team), list = [];
    for (let i = 0; i < lost; i++) {
      const t = MEET + 1.6 + (turn - MEET - 2.6) * (i + between(0.2, 0.8)) / lost, inFront = [...standing].filter(able).sort((p, q) => p.slot.rank - q.slot.rank), who = inFront[Math.floor(rng() * Math.min(inFront.length, Math.max(3, foes)))];
      standing.delete(who);
      spare.sort((p, q) => away(p, who.slot) - away(q, who.slot)); const rest = spare.shift(), left = who.slot;
      const heir = [...standing].filter(o => o.slot.row > left.row).sort((p, q) => p.slot.row - q.slot.row || away(p.slot, left) - away(q.slot, left))[0];
      if (heir) { spare.push(heir.slot); list.push({ t: t + 0.5, who: heir, to: left }); heir.slot = left; }
      list.push({ t, who, rest }); who.rest = rest; casualties.push(who);
    }
    return list;
  }
  const events = fight ? [...plan(raiders, () => true, attack.lost, slots, homeCount), ...plan(line, o => o.side === 'defend', Math.min(defend.lost, line.length), stands, attack.shown)].sort((a, b) => a.t - b.t) : [];
  for (const [team, foes] of [[raiders, line], [line, raiders]]) for (const one of team) {
    const { track } = one, own = events.filter(e => e.who === one), duel = p => p.row === 0 && foes.length > 0 ? 'duel' : 'wary';
    let place = (team === raiders ? slots : stands)[team.indexOf(one)]; // one.slot is where they end up
    const facing = p => spot(p.a, p.o + (team === raiders ? -1 : 1));
    one.beat = team === raiders ? 0 : 1.1; // half a blow apart
    track.stay(MEET, 'wary', facing(place));
    for (const e of own) { track.stay(e.t, duel(place), facing(place)); if (e.rest) { track.go([e.rest], 0.55).stay(turn, 'hurt', facing(e.rest)); break; } track.go([e.to], 0.8); place = e.to; }
    if (!one.rest) track.stay(turn + between(0, 0.6), duel(place), facing(place));
  }
  // An arrow leaves each tower every other second and comes down among the raiders.
  const arrows = [];
  for (const one of actors) if (one.post !== null) for (let t = LAND + 2.9 - one.beat * 0.5 + rng(); t < turn; t += 2) { const aim = at(pick(raiders).track, t + 0.7), from = one.track; if (aim.s > 0) arrows.push({ t, long: 0.7, x0: from.x, y0: one.post + 0.17, z0: from.z, x1: aim.x + between(-0.18, 0.18), z1: aim.z + between(-0.18, 0.18) }); }

  // ---- how it ends
  const fit = raiders.filter(r => !r.rest), firm = line.filter(d => !d.rest), hurtA = raiders.filter(r => r.rest), hurtD = line.filter(d => d.rest);
  const aboard = []; // when the last one is on each ship
  const board = (one, speed) => { const { track } = one; track.go([bow(one.ship)], speed).vanish(); aboard[one.ship] = Math.max(aboard[one.ship] ?? 0, track.t); };
  /** The hurt of a side get a comrade to lean on, as far as there are any, and leave together. */
  function helpHome(hurt, helpers, leave) {
    for (const one of hurt) {
      const by = helpers.sort((p, q) => away(p.track, one.track) - away(q.track, one.track)).shift();
      if (by) { by.track.take('none').go([{ x: one.track.x + 0.1, z: one.track.z + 0.05 }]).stay(by.track.t + 0.8, 'support', one.track); one.track.stay(by.track.t, 'hurt'); one.track.take('none'); leave(one, WALK); leave(by, WALK); }
      else { one.track.stay(one.track.t + between(1.2, 2.2), 'hurt'); leave(one, WALK * 0.85); }
    }
  }
  const inside = one => { // to the nearest door
    const { track } = one, door = homes.length && homes[one.nr % Math.min(homes.length, 5)], back = door ? [...way(door.cell)].reverse() : [spot(track.x, 0)];
    one.door = door; if (door) track.go([...back, step(door)], one.rest ? WALK : RUN * 1.15).vanish(); else track.go([spot(c0 - side * between(1, 2), 0.7)], RUN).vanish();
  };
  let end, sail;
  if (!won) { // held out: they run for their ships
    helpHome(hurtA, fit, board);
    for (const one of fit) board(one, RUN * 1.2);
    sail = Math.max(turn + 3, ...aboard.filter(Boolean)) + 0.2; end = Math.max(turn + 7, sail + 3.5);
    const idle = [...firm];
    for (const one of hurtD) { const by = idle.shift(); one.track.stay(end, 'hurt'); if (by) by.track.take('none').go([{ x: one.track.x - 0.1, z: one.track.z + 0.06 }], 0.8).stay(end, 'support', one.track); }
    for (const one of idle) one.track.stay(end, 'cheer', shore.mooring);
    cues.push({ t: turn + 1, sound: 'cheer' });
  } else {
    for (const one of firm) inside(one);
    const freeHands = [...fit];
    if (raid) {
      // To the houses the rules picked, and to others on the way; whoever finds something carries it to the ships.
      const goal = f => { const all = tilesOf(f).flatMap(([x, y]) => net.beside(net.cell(x - HALF, y - HALF))); return all.reduce((a, b) => home.cost[b] < home.cost[a] ? b : a, all[0] ?? muster); };
      const struck = facts.hit.filter(f => figures.includes(f)), others = reached.map(d => d.f).filter(f => !struck.includes(f)).slice(0, 4), aims = [...struck, ...others].map(f => ({ f, cell: home.cost[goal(f)] < Infinity ? goal(f) : muster }));
      const runners = aims.length ? freeHands.slice(0, Math.max(aims.length, Math.ceil(freeHands.length * 0.6))) : [], seen = new Map();
      runners.forEach((one, i) => {
        const { f, cell } = aims[i % aims.length], to = [...way(cell)].reverse(), last = net.middle(cell), house = { x: f.x - HALF, z: f.y - HALF }, spread = { x: last.x + (house.x - last.x) * 0.25 + between(-0.2, 0.2), z: last.z + (house.z - last.z) * 0.25 + between(-0.2, 0.2) }, speed = clamp(lengthOf(to, one.track) / 4.5, RUN, 2.3);
        one.track.go([...to.slice(0, -1), spread], speed);
        const there = one.track.t; one.track.stay(there + 1.5, struck.includes(f) ? 'duel' : 'bend', house);
        if (struck.includes(f)) seen.set(f, Math.min(seen.get(f) ?? Infinity, there + 0.8));
        if (facts.loot > 0) one.track.take(pick(['crate', 'sack', 'sack']));
        one.track.go(to.slice(0, -1).reverse(), speed * 0.8);
        board(one, RUN);
      });
      freeHands.splice(0, runners.length);
      for (const f of struck) { const { x, y } = middleOf(f); hits.push({ t: seen.get(f) ?? turn + 3, figure: f, x: x - HALF, z: y - HALF }); }
      helpHome(hurtA, freeHands, board);
      const last = Math.max(turn + 6, ...aboard.filter(Boolean));
      for (const one of freeHands) { one.track.stay(last - 1.6, 'wary', field); board(one, RUN); }
      sail = Math.max(last, ...aboard.filter(Boolean)) + 0.2; end = sail + 3;
      const middle = aims.length ? aims.slice(0, Math.max(1, struck.length)).map(a => ({ x: a.f.x - HALF, z: a.f.y - HALF })) : [field], mean = k => middle.reduce((n, p) => n + p[k], 0) / middle.length;
      const back = Math.max(turn + 5.5, ...hits.map(h => h.t + 1.6));
      shots.push({ t: turn + 2.6, x: mean('x'), z: mean('z'), far: 7.5 }, { t: back, hold: true }, { t: back + 2.4, x: field.x, z: field.z, far: clamp(5 + wide * 1.5, 6.5, 12) });
    } else { // the land is theirs: they gather around the flag
      const pole = flag; end = turn + 9.5;
      // On dry ground that no house stands on; whoever finds no place there cheers from where they are.
      const rings = [0, 1, 2].flatMap(ring => Array.from({ length: 9 }, (_, i) => { const a = i * 0.7 + ring, r = 0.45 + ring * 0.24; return { x: pole.x + Math.sin(a) * r, z: pole.z + Math.cos(a) * r }; })).filter(p => shore.inland(p.x, p.z) > -0.2 && free(p));
      freeHands.forEach((one, i) => { if (rings[i]) one.track.go([rings[i]]); one.track.stay(turn + 4.6, 'wary', pole).stay(end, 'cheer', pole); });
      for (const one of hurtA) one.track.stay(end, 'hurt');
      cues.push({ t: turn + 4.6, sound: 'horn' });
      shots.push({ t: turn + 3, x: (pole.x + field.x) / 2, z: (pole.z + field.z) / 2, far: 5.6 });
    }
    // Their own hurt are looked after once it is quiet.
    const calm = raid ? sail - 1 : end - 3;
    for (const one of hurtD) one.track.stay(calm, 'hurt');
    const kind = firm.filter(o => o.door).sort((p, q) => p.track.t - q.track.t);
    for (const one of hurtD) { const by = kind.shift(); if (by && by.track.t < calm - 1) { by.track.stay(calm - 1).take('none'); by.track.go([]).appear(); by.track.go([...way(by.door.cell).slice(0, -1), { x: one.track.x - 0.1, z: one.track.z + 0.06 }], RUN * 1.2).stay(Math.max(end, by.track.t + 1), 'support', one.track); } one.track.stay(end + 3, 'hurt'); }
  }
  if (sail) ships.forEach((s, i) => s.way.push({ t: sail + i * 0.25, x: s.berth.x, z: s.berth.z, yaw: inward }, { t: sail + 1.6 + i * 0.25, x: s.off.x, z: s.off.z, yaw: inward + Math.PI * 0.55 }, { t: sail + 4 + i * 0.25, ...s.from, yaw: Math.atan2(s.from.x - s.off.x, s.from.z - s.off.z) || out }));

  // ---- the people of the town: indoors at once, and out again when it is over
  const plain = homes.slice(0, ONLOOKERS), extra = Math.max(0, Math.min(ONLOOKERS, Math.round(lived * 0.4)) - brave);
  for (let i = 0; i < Math.min(extra, plain.length * 2); i++) {
    const door = plain[i % plain.length], points = way(door.cell), start = Math.min(points.length - 1, 1 + i % 3), one = cast(new Track(points[start], 0), 'folk', null, { door }), { track } = one;
    track.s = 1; track.stay(0.5 + between(0, 0.8), 'idle', field).go([...points.slice(0, start).reverse(), step(door)], RUN).vanish();
    const again = won ? raid ? sail + 0.4 : turn + 4 : turn + 1.2 + i * 0.25;
    track.stay(again).appear().go(points.slice(0, won ? 1 : Math.min(points.length, 3)), won ? WALK : RUN).stay(end + 3, won ? 'idle' : 'cheer', field);
  }

  Object.assign(flag, { from: colorD, to: won && !raid ? colorA : null, t: turn + 3 });
  // ---- the camera: along the shore, a little from the sea
  const south = Math.atan2(shore.dx, shore.dz), yaw = south * 0.35 + (Math.abs(south) < 0.5 ? 0.5 * side : 0), view = spot(c0, front + 0.35);
  shots.unshift({ t: 3.4, x: view.x, z: view.z, far: clamp(4.2 + wide * 1.7, 5.8, 13), yaw }, { t: turn, x: view.x, z: view.z, far: clamp(3.4 + wide * 1.5, 4.9, 11), yaw });
  cues.push({ t: 0.2, sound: 'alarm' }, { t: LAND + 0.4, sound: 'horn' });
  if (fight) for (let t = MEET + 0.4; t < turn - 0.4; t += 1.1) cues.push({ t, sound: 'clash' });
  for (const { t } of hits) cues.push({ t, sound: 'destroy' });
  return { actors, ships, arrows, hits, flag, shots, cues: cues.sort((a, b) => a.t - b.t), turn, end, field, half, land: LAND, meet: MEET, brave, allies: allies.length, casualties };
}
