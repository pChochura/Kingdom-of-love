// The outlines of the islands in the open sea: any set of tiles that hang together along their sides. Whole numbers and plain arithmetic only, so that every
// browser draws the same outline from the same seed. A save keeps the outline itself, not the seed: what is made here may change, how it is written down may not.

/** Random numbers from 0 to 1, the same in every browser. */
export function rngOf(seed) {
  let state = Math.imul(seed + 1, 0x9e3779b1);
  return () => {
    state = state + 0x6d2b79f5 | 0;
    let t = Math.imul(state ^ state >>> 15, 1 | state); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
export const SIDES = [[-1, 0], [0, -1], [1, 0], [0, 1]];
const LONGEST = 30, LEAST = 4, MOST = 200; // tiles along one side, and in all, that a save may hold
const at = (x, y) => (y + 512) * 1024 + x + 512;

// How each outline grows: from the first tile on, always the free neighbour that costs least. No cost: never land. Bays and holes are three tiles wide or more, so that water shows in them and boats get in.
const GROW = {
  round: (n, int, noise) => {
    const wide = 1 + int(0, 3) / 10, half = int(0, 1) / 2, rough = Math.sqrt(n) / 3;
    return (x, y) => (x - half) ** 2 + ((y - half) * wide) ** 2 + noise(x, y) * rough;
  },
  long: (n, int) => {
    const deep = n < 30 ? int(2, 3) : Math.max(3, Math.ceil(n / 28)), bends = [[int(2, 4), int(-1, 1)], [-int(2, 4), int(-1, 1)]], middle = x => bends.reduce((c, [from, by]) => (from > 0 ? x >= from : x <= from) ? c + by : c, 0);
    return (x, y) => { const row = y - middle(x); return row >= 0 && row < deep ? Math.abs(x) + row / 10 : undefined; };
  },
  crescent: (n, int) => {
    const inner = Math.max(2.1, Math.sqrt(n) * (38 + int(0, 8)) / 100), outer = Math.sqrt(inner * inner + n / 1.95);
    return (x, y) => { const far = Math.sqrt(x * x + y * y); return far >= inner && far <= outer + 0.3 ? x + far / 10 : undefined; };
  },
  ring: (n, int, noise) => {
    const w = n < 36 ? 3 : int(3, 4), h = n < 56 ? 3 : int(3, 4);
    return (x, y) => {
      const dx = Math.max(-x, x - w + 1, 0), dy = Math.max(-y, y - h + 1, 0), far = dx * dx + dy * dy;
      return far ? far + (far > 2 ? noise(x, y) * 3 : 0) : undefined; // the first row closes before the second begins
    };
  },
  halves: (n, int, noise) => {
    const gap = 3, deep = int(1, 2), share = int(38, 62) / 100, half = part => { const r = Math.sqrt(n * part / 3.2), most = Math.floor(r / 2); return { r, y: int(-most, most) }; };
    const west = half(share), east = half(1 - share);
    return (x, y) => {
      if (x >= 0 && x < gap) return y >= 0 && y < deep ? -1 : undefined;
      const { r, y: middle } = x < 0 ? west : east, dx = x < 0 ? x + r : x - gap + 1 - r, dy = y - middle;
      return (dx * dx + dy * dy) / (r * r) + noise(x, y) / 5;
    };
  },
  jagged: (n, int) => {
    const deep = n < 35 ? 2 : n < 60 ? 3 : n < 100 ? 4 : 5, first = [int(0, 4), int(0, 4)], points = new Map(); // two tiles of land, three of water, on both long sides
    for (const side of [0, 1]) for (let k = -8; k <= 8; k++) points.set(side + ',' + k, int(1, 3));
    return (x, y) => {
      if (y >= 0 && y < deep) return Math.abs(x);
      const side = y < 0 ? 0 : 1, from = x + first[side], out = side ? y - deep + 1 : -y, k = Math.floor(from / 5);
      return from - k * 5 < 2 && out <= points.get(side + ',' + k) ? Math.abs(x) + out / 2 : undefined;
    };
  },
};
/** The outlines there are: 'round', 'long' (and narrow), 'crescent', 'ring', 'halves' (joined by a strip) and 'jagged'. */
export const OUTLINES = Object.keys(GROW);

/** Random heights from 0 to 1 that change slowly from tile to tile. */
function noiseOf(rng) {
  const known = new Map(), corner = (i, j) => known.get(at(i, j)) ?? known.set(at(i, j), rng()).get(at(i, j));
  return (x, y) => {
    const i = Math.floor(x / 3), j = Math.floor(y / 3), a = (x - i * 3) / 3, b = (y - j * 3) / 3, [p, q, r, s] = [corner(i, j), corner(i + 1, j), corner(i, j + 1), corner(i + 1, j + 1)];
    return (p * (1 - a) + q * a) * (1 - b) + (r * (1 - a) + s * a) * b;
  };
}
function grow(n, cost) {
  const land = [], seen = new Set(), next = [], add = (x, y) => { const c = seen.has(at(x, y)) ? undefined : cost(x, y); seen.add(at(x, y)); if (c !== undefined) next.push({ x, y, c }); };
  let first = null;
  for (let y = -12; y <= 12; y++) for (let x = -12; x <= 12; x++) { const c = cost(x, y); if (c !== undefined && (!first || c < first.c)) first = { x, y, c }; }
  add(first.x, first.y);
  while (land.length < n && next.length) {
    const { x, y } = next.splice(next.reduce((best, o, i) => o.c < next[best].c ? i : best, 0), 1)[0];
    land.push([x, y]);
    for (const [dx, dy] of SIDES) add(x + dx, y + dy);
  }
  return land;
}
/** An outline of so many tiles (20 to 80; about 140 works too), varied and turned by the seed, as it stands in a save. */
export function makeShape(outline, tiles, seed) {
  for (let again = 0; again < 50; again++) {
    const rng = rngOf(seed + again * 7919), int = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1)), land = grow(tiles, GROW[outline](tiles, int, noiseOf(rng)));
    const turn = int(0, 7), code = writeShape(land.map(([x, y]) => { if (turn & 1) x = -x; if (turn & 2) y = -y; return turn & 4 ? [y, x] : [x, y]; }));
    if (land.length === tiles && readShape(code)) return code;
  }
  throw new Error(`No ${outline} island of ${tiles} tiles`);
}

/** Tiles as a short text: a number for each row from north to south, with a bit for each tile from west to east. */
export function writeShape(tiles) {
  const x0 = Math.min(...tiles.map(t => t[0])), y0 = Math.min(...tiles.map(t => t[1])), rows = [];
  for (const [x, y] of tiles) rows[y - y0] = (rows[y - y0] ?? 0) + 2 ** (x - x0);
  return Array.from(rows, n => (n ?? 0).toString(36)).join('.');
}
/** Such a text, not trusted: { w, h, tiles: [[x, y]] } row by row from the corner at 0, 0; null when it is not the outline of an island. */
export function readShape(text) {
  if (typeof text !== 'string' || text.length > LONGEST * 7 || !/^[0-9a-z]+(\.[0-9a-z]+)*$/.test(text)) return null;
  const rows = text.split('.').map(r => parseInt(r, 36)), tiles = [];
  if (rows.length > LONGEST || rows.some(n => n >= 2 ** LONGEST)) return null;
  rows.forEach((n, y) => { for (let x = 0; x < LONGEST; x++) if (n >> x & 1) tiles.push([x, y]); });
  if (tiles.length < LEAST || tiles.length > MOST || writeShape(tiles) !== text) return null; // there is one way to write each
  const left = new Set(tiles.map(([x, y]) => at(x, y))), way = [tiles[0]]; left.delete(at(...tiles[0]));
  for (const [x, y] of way) for (const [dx, dy] of SIDES) if (left.delete(at(x + dx, y + dy))) way.push([x + dx, y + dy]);
  return left.size ? null : { w: Math.max(...tiles.map(t => t[0])) + 1, h: rows.length, tiles };
}
