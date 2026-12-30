// The test battles of Warlord: one fixed town, one army, and a few attackers to choose from. Opened by its address, #battle. Nothing of it is saved.
// It stands apart from every kingdom, until it is clear that giving orders is fun; see war.js for the battle itself.
import { Game } from './game.js';
import { startNow } from './lands.js';

const MAP = `
..hs..rh.hl..tt
t.hh.hrhkhh...t
..h.hhrhh.h.t..
.rrrrrrrrrrr..t
..gh.hrh.ih....
t.ch..PM.hh..tt
..hh.hrh.bh....
.rrrrrrrrrrr...
t.fh..r..hf..t.
w.....r.....ww.
w.O#######O.ww.
.t....r....t...
......r........
.t....r....t..t
......r........`;
const WHAT = { h: ['House', 3], s: ['Sawmill', 2], l: ['Library', 1], k: ['Market', 1], g: ['Granary', 1], i: ['Inn', 1], c: ['Church', 1], b: ['Barracks', 2], f: ['Farm', 2], r: ['Road', 2], P: ['Plaza', 2], M: ['Monument', 1], O: ['Watchtower', 2], '#': ['Wall', 1], t: ['Tree', 2], w: ['Wheat', 1] };
/** Of the wall, the piece the road leads through: it has a gate in its model. */
export const GATE_AT = { x: 6, y: 10 };
/** Where the enemy lands: the south beach. */
export const BEACH = { x: 6, y: 14, dx: 0, dz: 1 };

export function trialSave() {
  const g = new Game(null, 12, 'hard', { id: 'classic', ...startNow(), old: undefined });
  g.figures = MAP.trim().split('\n').flatMap((row, y) => [...row].flatMap((c, x) => { const [type, level] = WHAT[c] ?? []; return type ? [{ type, x, y, level }] : []; }));
  for (const f of g.figures) if (g.maxLife(f)) f.life = g.maxLife(f);
  Object.assign(g, { rank: 3, money: 5000, love: 80, guide: null });
  return JSON.parse(JSON.stringify(g));
}

/** The player's army: up to four groups, and the tiles where they stand at first. */
export const ARMY = [{ kind: 'spear', n: 10, x: 5, y: 9 }, { kind: 'spear', n: 8, x: 8, y: 9 }, { kind: 'archer', n: 10, x: 6, y: 8 }, { kind: 'rider', n: 6, x: 11, y: 8 }];
export const FOES = [
  { id: 'odile', name: 'Queen Odile raids', text: 'Archers and riders. They come around the side and go for the houses.', raid: true, color: '#2f7f86', groups: [['rider', 7, 0], ['archer', 12, 1], ['spear', 10, 2]] },
  { id: 'garrick', name: 'Lord Garrick raids', text: 'Spearmen with a ram, straight at the gate.', raid: true, color: '#5a5f8a', groups: [['spear', 20, 0], ['ram', 3, 1], ['spear', 20, 2]] },
  { id: 'invasion', name: 'An invasion', text: 'All kinds at once. They want to hold the square.', raid: false, color: '#5a5f8a', groups: [['spear', 17, 0], ['archer', 12, 1], ['rider', 7, 2], ['ram', 1, 1]] },
];
