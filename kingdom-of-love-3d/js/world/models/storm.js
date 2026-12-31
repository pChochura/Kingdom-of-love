// What stands on Stormwatch, the island of the Storm Queen: the harbour fort and the wall until they are won, the castle for ever. And what her enemies and those before her left there.
import * as THREE from 'three';
import { PALETTE as P, glow, metal, rngFrom, part, box, cyl, cone, ball, prism, bake } from '../kit.js';
import { mix, dark, group, at, door, chimney, sack, lantern, log, beam } from './buildings.js';
import { arch, archWindow, taper } from './landmarks.js';
import { bit, battlements, slit } from './realm.js';
import { models as opensea } from './opensea.js';
import { FORT, WALL, CASTLE, CAMP, REMAINS } from '../../rules/land/storm-map.js';

const { PI, sin, cos } = Math, HALF = PI / 2;
const STONE = '#8b94a3', LIGHT = '#aeb6c2', DARK = '#646c7b', SLATE = ['#46507a', '#53608c'], VIOLET = '#8262b4', FRIEND = P.heart, EARTH = '#a98a62', STUBBLE = '#c9ad62';

/** A flag that hangs still: nobody is close enough to see it move. */
const pennant = ([x, y, z], h, color) => at([x, y, z], 0, cyl(0.011, 0.014, h, P.woodDark, [0, 0, 0], { sides: 5 }), ball(0.024, P.gold, [0, h + 0.012, 0], { detail: 0 }), prism([[0, -0.08], [0.3, -0.05], [0.22, 0], [0.3, 0.05], [0, 0.08]], 0.014, color, [0.008, h - 0.09, 0]));
/** Long cloth on a wall, facing +z. */
const cloth = ([x, y, z], w, h, color) => at([x, y, z], 0, box(w + 0.04, 0.02, 0.025, P.gold), prism([[-w / 2, 0], [-w / 2, -h], [0, -h + w * 0.45], [w / 2, -h], [w / 2, 0]], 0.016, color), prism([[-w * 0.1, -h * 0.2], [w * 0.16, -h * 0.2], [w * 0.03, -h * 0.42], [w * 0.17, -h * 0.42], [-w * 0.12, -h * 0.72], [-w * 0.01, -h * 0.5], [-w * 0.15, -h * 0.5]], 0.024, P.cream)); // a flash of lightning
/** A round tower with a crown of battlements and a pointed roof. */
function tower([x, y, z], r, h, { roof = SLATE[0], sharp = 1.9, windows = 2, flag } = {}) {
  const g = at([x, y, z], 0, cyl(r * 1.03, r * 1.22, h * 0.22, DARK, [0, 0, 0], { sides: 12 }), cyl(r * 0.96, r * 1.03, h * 0.8, STONE, [0, h * 0.2, 0], { sides: 12 }), cyl(r * 1.24, r * 0.98, 0.09, LIGHT, [0, h - 0.06, 0], { sides: 12 }), cyl(r * 1.24, r * 1.24, 0.05, STONE, [0, h + 0.03, 0], { sides: 12 }));
  for (let i = 0; i < 8; i++) { const a = i * PI / 4 + 0.2; g.add(part(new THREE.BoxGeometry(r * 0.42, 0.09, 0.05), LIGHT, [sin(a) * r * 1.15, h + 0.12, cos(a) * r * 1.15], { rot: [0, a, 0] })); }
  // stones of another tone, so that the wall does not look cast
  for (let i = 0; i < 7; i++) { const a = i * 2.4, k = 0.24 + (i * 0.37 % 0.62); g.add(part(new THREE.BoxGeometry(r * 0.44, 0.05, 0.03), i % 2 ? LIGHT : DARK, [sin(a) * r * 0.99, h * k, cos(a) * r * 0.99], { rot: [0, a, 0] })); }
  if (roof) g.add(cyl(r * 0.82, r * 0.9, 0.16, STONE, [0, h + 0.07, 0], { sides: 10 }), cone(r * 1.22, r * sharp, roof, [0, h + 0.2, 0], { sides: 10 }), cone(r * 0.72, r * sharp * 0.6, SLATE[1], [0, h + 0.21 + r * sharp * 0.42, 0], { sides: 10 }));
  for (let i = 0; i < windows; i++) g.add(slit(0.075, 0.17, [0, h * (0.42 + i * 0.26), r * (1.01 - i * 0.02)]));
  if (windows) g.add(slit(0.065, 0.15, [r, h * 0.6, 0], HALF), slit(0.065, 0.15, [-r, h * 0.6, 0], -HALF));
  if (flag) g.add(pennant([0, h + 0.16 + (roof ? r * sharp : 0), 0], 0.34, flag));
  return g;
}
/** A high wall between two spots, with a walk on top. */
function rampart([ax, az], [bx, bz], h, thick, color = STONE) {
  const long = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.round(long / 0.22)), g = at([(ax + bx) / 2, 0, (az + bz) / 2], Math.atan2(bx - ax, bz - az), box(thick + 0.08, h * 0.16, long, DARK), box(thick, h, long, color), box(thick + 0.09, 0.05, long, LIGHT, [0, h, 0]));
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) if (i % 2 === 0) g.add(box(0.05, 0.1, long / n, LIGHT, [s * (thick / 2 + 0.02), h + 0.05, (i + 0.5) / n * long - long / 2]));
  for (let i = 0; i < n; i++) g.add(box(thick + 0.02, 0.05, 0.13, i % 3 ? LIGHT : DARK, [0, h * (0.25 + (i * 0.31 % 0.6)), (i + 0.5) / n * long - long / 2]));
  return g;
}
/** An arched gate with bars, facing +z. */
const gate = (pos, w, h, open) => at(pos, 0, prism(arch(w + 0.12, h + 0.07), 0.06, LIGHT), prism(arch(w, h), 0.075, open ? '#4a3a3a' : P.woodDark), ...(open ? [-1, 1].map(s => at([s * w * 0.5, 0, 0.04], s * 1.15, box(w * 0.46, h * 0.72, 0.03, P.wood, [-s * w * 0.23, 0, 0]))) : [-2, -1, 0, 1, 2].map(i => box(0.018, h * (0.96 - Math.abs(i) * 0.08), 0.018, P.iron, [i * w * 0.18, 0, 0.045])).concat([0.3, 0.6].map(k => box(w * 0.92, 0.018, 0.018, P.iron, [0, h * k, 0.047])))));

/** Four tiles by four. ours: the Storm Queen is a friend. */
function castle(ours) {
  const root = group(), cloths = ours ? FRIEND : VIOLET, y = 0.16;
  // the rock it grew out of
  root.add(taper(3.9, 0.2, 3.9, 3.6, 3.6, '#7f7a78', [0, 0, 0]), box(3.45, 0.03, 3.45, '#958f8a', [0, 0.17, 0]));
  const r = rngFrom(5); for (let i = 0; i < 22; i++) { const a = i / 22 * PI * 2, d = 1.86 + r() * 0.07; root.add(ball(0.12 + r() * 0.09, i % 2 ? '#7f7a78' : '#6b6768', [Math.max(-1.86, Math.min(1.86, cos(a) * d * 1.35)), 0.03, Math.max(-1.86, Math.min(1.86, sin(a) * d * 1.35))], { detail: 0, scale: [1, 0.8, 1] })); }
  // the ring of walls with a tower at every corner
  const c = 1.38, wall = at([0, y, 0], 0, rampart([-c, -c], [c, -c], 0.78, 0.24), rampart([-c, -c], [-c, c], 0.72, 0.24), rampart([c, -c], [c, c], 0.72, 0.24), rampart([-c, c], [-0.4, c], 0.64, 0.24), rampart([0.4, c], [c, c], 0.64, 0.24));
  root.add(wall, tower([-c, y, c], 0.31, 1.12, { flag: cloths }), tower([c, y, c], 0.31, 1.12, { flag: cloths }), tower([-c, y, -c], 0.35, 1.55), tower([c, y, -c], 0.35, 1.4));
  // the gatehouse
  root.add(at([0, y, c - 0.02], 0, bit(0.86, 0.86, 0.46, STONE, [0, 0, 0]), bit(0.94, 0.06, 0.54, LIGHT, [0, 0.84, 0]), gate([0, 0, 0.235], 0.36, 0.52, ours), slit(0.07, 0.14, [-0.29, 0.5, 0.235]), slit(0.07, 0.14, [0.29, 0.5, 0.235]), battlements([0, 0.9, 0], 0.54, 3, LIGHT, 0.1), bit(0.14, 0.1, 0.5, LIGHT, [-0.38, 0.9, 0]), bit(0.14, 0.1, 0.5, LIGHT, [0.38, 0.9, 0])));
  root.add(cloth([-0.62, y + 0.6, c + 0.13], 0.17, 0.42, cloths), cloth([0.62, y + 0.6, c + 0.13], 0.17, 0.42, cloths));
  // the way up, and lanterns beside it
  for (let i = 0; i < 3; i++) root.add(box(0.5 - i * 0.03, 0.055 * (i + 1), 0.1, i % 2 ? '#a49d96' : '#958f8a', [0, 0, 1.93 - i * 0.08]));
  root.add(lantern([-0.34, y + 0.3, c + 0.36]), box(0.02, 0.3, 0.02, P.iron, [-0.34, y, c + 0.36]), lantern([0.34, y + 0.3, c + 0.36]), box(0.02, 0.3, 0.02, P.iron, [0.34, y, c + 0.36]));
  // the great hall
  root.add(at([0.42, y, -0.35], 0, bit(1.25, 0.98, 0.86, STONE, [0, 0, 0]), bit(1.33, 0.05, 0.94, LIGHT, [0, 0.96, 0]), prism([[-0.5, 0], [0.5, 0], [0, 0.56]], 1.3, SLATE[0], [0, 1, 0], { rot: [0, HALF, 0] }), ...[-0.4, 0, 0.4].map(x => archWindow(0.16, 0.42, [x, 0.36, 0.435], 0, glow, LIGHT)), chimney([0.42, 1.12, -0.2], 0.42, 0.12)));
  for (const x of [0.02, 0.42, 0.82]) root.add(at([x, y + 1.02, 0.1], 0, box(0.15, 0.17, 0.12, STONE), prism([[-0.11, 0], [0.11, 0], [0, 0.12]], 0.18, SLATE[1], [0, 0.17, 0]), box(0.07, 0.09, 0.126, glow, [0, 0.04, 0])));
  // the high tower, and on top of it the lamp that sees every storm coming
  root.add(tower([-0.5, y, -0.42], 0.46, 2.02, { roof: null, windows: 3 }), cloth([-0.5, y + 1.32, 0.045], 0.22, 0.62, cloths));
  root.add(at([-0.5, y + 2.08, -0.42], 0, cyl(0.3, 0.34, 0.1, DARK, [0, 0, 0], { sides: 10 }), ...[0, 1, 2, 3, 4, 5].map(i => cyl(0.025, 0.025, 0.34, LIGHT, [sin(i * PI / 3) * 0.25, 0.08, cos(i * PI / 3) * 0.25], { sides: 5 })), ball(0.15, glow, [0, 0.25, 0]), cyl(0.33, 0.33, 0.05, LIGHT, [0, 0.42, 0], { sides: 10 }), cone(0.4, 0.62, SLATE[0], [0, 0.46, 0], { sides: 10 }), cone(0.22, 0.36, SLATE[1], [0, 0.74, 0], { sides: 10 }), ball(0.05, metal, [0, 1.1, 0])));
  root.add(at([-0.92, y, 0.44], 0.3, bit(0.44, 0.34, 0.36, STONE, [0, 0, 0]), prism([[-0.25, 0], [0.25, 0], [0, 0.2]], 0.42, SLATE[1], [0, 0.34, 0]), door([0, 0, 0.185], 0.11, 0.2, P.woodDark)));
  if (ours) for (let i = 0; i < 9; i++) root.add(ball(0.05, [P.heart, P.gold, P.cream][i % 3], [-1.0 + i * 0.25, y + 0.03, 0.98 + (i % 2) * 0.09], { detail: 0 })); // roses in the yard
  return bake(root);
}
/** Two tiles by two. */
function fort() {
  const root = group(), y = 0.06, c = 0.68;
  root.add(taper(1.94, 0.08, 1.94, 1.86, 1.86, '#857f7a', [0, 0, 0]));
  root.add(at([0, y, 0], 0, rampart([-c, -c], [c, -c], 0.5, 0.17), rampart([-c, -c], [-c, c], 0.5, 0.17), rampart([c, -c], [c, c], 0.5, 0.17), rampart([-c, c], [-0.22, c], 0.5, 0.17), rampart([0.22, c], [c, c], 0.5, 0.17)));
  for (const [x, z] of [[-c, c], [c, c], [c, -c]]) root.add(at([x, y, z], 0, bit(0.34, 0.72, 0.34, STONE, [0, 0, 0]), bit(0.38, 0.05, 0.38, LIGHT, [0, 0.7, 0]), battlements([0, 0.75, 0], 0.38, 3, LIGHT, 0.08), slit(0.055, 0.13, [0, 0.42, 0.175])));
  root.add(tower([-c + 0.1, y, -c + 0.1], 0.3, 1.18, { flag: VIOLET }));
  root.add(at([0, y, c], 0, bit(0.52, 0.62, 0.24, STONE, [0, 0, 0]), bit(0.58, 0.05, 0.3, LIGHT, [0, 0.6, 0]), battlements([0, 0.65, 0], 0.3, 2, LIGHT, 0.08), gate([0, 0, 0.125], 0.26, 0.38)), cloth([-0.42, y + 0.42, c + 0.095], 0.12, 0.3, VIOLET), cloth([0.42, y + 0.42, c + 0.095], 0.12, 0.3, VIOLET));
  // a hut, and catapults that look out to sea
  root.add(at([0.26, y, -0.28], 0, bit(0.52, 0.28, 0.4, mix(STONE, P.wood, 0.4), [0, 0, 0]), prism([[-0.27, 0], [0.27, 0], [0, 0.2]], 0.58, SLATE[1], [0, 0.28, 0], { rot: [0, HALF, 0] }), door([0.05, 0, 0.205], 0.1, 0.18, P.woodDark)));
  root.add(at([0.3, y, 0.3], -0.3, box(0.24, 0.05, 0.17, P.wood, [0, 0.05, 0]), beam([-0.1, 0.09, 0], [0.12, 0.34, 0], 0.024, P.woodLight), ball(0.045, DARK, [0.13, 0.36, 0], { detail: 0 }), ...[-1, 1].map(s => part(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 8), P.woodDark, [0.07, 0.05, s * 0.1], { rot: [HALF, 0, 0] }))), ...[[-0.3, 0.32], [-0.22, 0.4], [-0.3, 0.44]].map(([x, z]) => ball(0.045, DARK, [x, y + 0.03, z], { detail: 0 })));
  return bake(root);
}
/** The whole wall, from the cliff in the north to the water in the south, around the middle of its box. */
const spots = WALL.map(([x, y]) => [x, y]), low = i => Math.min(...spots.map(s => s[i])), high = i => Math.max(...spots.map(s => s[i]));
const WALL_BOX = { x: low(0), y: low(1), w: high(0) - low(0) + 1, h: high(1) - low(1) + 1 };
function wall() {
  const root = group(), at0 = ([x, y]) => [x - WALL_BOX.x - (WALL_BOX.w - 1) / 2, y - WALL_BOX.y - (WALL_BOX.h - 1) / 2], line = spots.map(at0), h = 0.86, first = [line[0][0], line[0][1] - 0.42], last = line.at(-1), end = [last[0], last[1] + 0.42];
  const path = [first, ...line.slice(1, -1), end];
  for (let i = 1; i < path.length; i++) root.add(rampart(path[i - 1], path[i], h, 0.27));
  for (const p of path) root.add(tower([p[0], 0, p[1]], p === first || p === end ? 0.27 : 0.21, p === first || p === end ? 1.3 : 1.08, { roof: p === first || p === end ? SLATE[0] : null, windows: 1, flag: p === path[2] || p === end ? VIOLET : undefined }));
  // the gate faces the shore that is won first
  const [a, b] = [path[1], path[2]];
  root.add(at([(a[0] + b[0]) / 2 - 0.02, 0, (a[1] + b[1]) / 2], 0, bit(0.4, h + 0.18, 0.52, STONE, [0, 0, 0]), bit(0.46, 0.05, 0.58, LIGHT, [0, h + 0.16, 0]), at([-0.205, 0, 0], -HALF, gate([0, 0, 0], 0.27, 0.46))));
  return bake(root);
}
/** An old field: furrows, and grain that sowed itself. */
function field(seed) {
  const r = rngFrom(seed), root = group();
  for (let i = 0; i < 5; i++) root.add(box(0.86 - r() * 0.12, 0.028, 0.085, i % 2 ? EARTH : dark(EARTH, 0.1), [(r() - 0.5) * 0.05, 0, -0.34 + i * 0.17]));
  for (let i = 0; i < 26; i++) { const row = Math.floor(r() * 5); if (r() < 0.75) root.add(part(new THREE.ConeGeometry(0.02, 0.13 + r() * 0.08, 4), r() < 0.6 ? STUBBLE : '#a7b35c', [(r() - 0.5) * 0.76, 0.08, -0.34 + row * 0.17], { rot: [(r() - 0.5) * 0.4, 0, (r() - 0.5) * 0.4] })); }
  root.add(beam([-0.44, 0, 0.44], [-0.44, 0.17, 0.44], 0.02, P.woodDark), beam([-0.44, 0.13, 0.44], [-0.1, 0.09, 0.45], 0.013, P.wood));
  return bake(root);
}
/** The army before the castle, two tiles by two: tents around a fire, and the towers it brought. */
function camp(towers) {
  const root = group(), tent = (x, z, turn, color, s = 1) => at([x, 0, z], turn, prism([[-0.24 * s, 0], [0.24 * s, 0], [0, 0.36 * s]], 0.46 * s, color), prism([[-0.08 * s, 0], [0.08 * s, 0], [0, 0.24 * s]], 0.475 * s, P.woodDark), ball(0.018, P.gold, [0, 0.37 * s, 0.22 * s], { detail: 0 }));
  root.add(box(1.9, 0.012, 1.9, '#b89a72'), tent(0.52, -0.56, -0.4, P.cream), tent(0.6, 0.12, -1.1, P.heart, 1.12), tent(0.42, 0.66, -2, P.cream), pennant([0.76, 0, 0.5], 0.78, P.heart));
  root.add(...[0, 1, 2].map(i => at([0.02, 0.02, 0.2], i * 1.05, box(0.17, 0.03, 0.035, P.woodDark))), cone(0.045, 0.1, '#ff9a4a', [0.02, 0.04, 0.2], { sides: 6 }), ball(0.024, glow, [0.02, 0.06, 0.2]), sack([-0.1, 0.012, 0.62], 1), sack([0.0, 0.012, 0.68], 0.9), log(0.035, 0.3, [0.05, 0.045, -0.1]));
  for (let i = 0; i < Math.min(3, towers); i++) root.add(at([-0.6, 0.012, -0.6 + i * 0.58], 0, ...[-1, 1].flatMap(a => [-1, 1].map(b => beam([a * 0.15, 0.06, b * 0.15], [a * 0.11, 0.86, b * 0.11], 0.03, P.woodDark))), box(0.27, 0.32, 0.27, P.wood, [0, 0.1, 0]), box(0.24, 0.3, 0.24, P.woodLight, [0, 0.45, 0]), box(0.3, 0.03, 0.3, P.wood, [0, 0.82, 0]), battlements([0, 0.85, 0], 0.3, 2, P.wood, 0.07), ...[-1, 1].flatMap(a => [-1, 1].map(b => part(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 8), P.woodDark, [a * 0.17, 0.05, b * 0.1], { rot: [0, 0, HALF] })))));
  return bake(root);
}

/** What the world shows on Stormwatch today: [{ key, build, x, y, w, h, lit, tiles }], x, y the first tile, tiles: those it covers. Empty as long as nobody has seen the island. */
export function sightsOf(game) {
  const { storm } = game, land = storm?.land;
  if (!land) return [];
  const { stands } = storm, here = (key, build, [i, j], w = 1, h = w, lit = false, on) => ({ key: 'storm ' + key, build, x: land.x + i, y: land.y + j, w, h, lit, tiles: (on ?? Array.from({ length: w * h }, (_, n) => [i + n % w, j + Math.floor(n / w)])).map(([a, b]) => [land.x + a, land.y + b]) }), out = [here('castle ' + stands.won, () => castle(stands.won), CASTLE[0], 4, 4, true)];
  if (stands.fort) out.push(here('fort', fort, FORT[0], 2, 2, true));
  if (stands.wall) out.push(here('wall', wall, [WALL_BOX.x, WALL_BOX.y], WALL_BOX.w, WALL_BOX.h, true, WALL));
  if (stands.siege) out.push(here('camp ' + storm.trip.towers, () => camp(storm.trip.towers), CAMP, 2, 2, true));
  for (const o of REMAINS) if (!game.figureAt(land.x + o.x, land.y + o.y)) { const seed = 1 + (o.x * 5 + o.y) % 3; out.push(here(o.kind + seed, () => o.kind === 'field' ? field(seed) : opensea.OldWall(1, seed), [o.x, o.y])); }
  return out;
}
