// The old kingdom: whoever retires finds the kingdom they left across the sea of the next one, as it stood on that day. Only a picture in the save: nobody
// ages, builds or is counted there, and it never changes again, whatever becomes of the real one on the shelf. What it does for the new kingdom is here too.
import { TYPES, LANDS, Kingdom, shoreSides, tilesOf, canTurn } from './kingdom.js';
import { KEEPSAKES } from './reign.js';

const SIZE = 15, LONGEST_NAME = 40; // of its land, see oldLand in lands.js
const plant = t => Boolean(t.maxLife) || t.category === 'Plant';
/** What must not be missing in the picture of a town, when its home is larger than the land it gets. */
const weightOf = ({ type, level }) => { const t = TYPES[type]; return t.unique || t.fixed || t.keepsake ? 12 : type === 'Road' ? 0.3 : plant(t) ? 0.4 + level / 10 : 2 + level; };
const whole = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;
const atEdge = (x, y) => x === 0 || y === 0 || x === SIZE - 1 || y === SIZE - 1;

/** The keepsake a kingdom hands down: the one it has most of, else the statue. */
export const heirloomOf = g => KEEPSAKES.reduce((best, t) => (g.reign.keepsakes[t] ?? 0) > (g.reign.keepsakes[best] ?? 0) ? t : best, 'Statue');
/** The money it gives for the beginning: a help, but no shortcut. */
export const purseOf = people => Math.min(120, 60 + Math.round(people / 25) * 5);

/** The home island of a kingdom as it goes into the save of the next one. The map of the kingdom must be the one in use. */
export function portraitOf(g, name = '') {
  const [home] = LANDS, spare = SIZE - home.size, here = g.figures.filter(f => !TYPES[f.type].onTop && f.x >= home.x && f.y >= home.y && f.x < home.x + home.size && f.y < home.y + home.size);
  const shore = here.filter(f => TYPES[f.type].shore), inland = here.filter(f => !TYPES[f.type].shore);
  // A smaller home lies in the middle. Of a larger one the part with most in it is kept, the middle before others.
  let ox = spare / 2, oy = spare / 2;
  if (spare < 0) {
    let most = -1;
    for (let i = 0; i <= -spare; i++) for (let j = 0; j <= -spare; j++) {
      const worth = inland.reduce((n, f) => { const x = f.x - home.x - i, y = f.y - home.y - j; return x >= 0 && y >= 0 && x < SIZE && y < SIZE ? n + weightOf(f) : n; }, 0) - (Math.abs(i + spare / 2) + Math.abs(j + spare / 2)) / 100;
      if (worth > most) { most = worth; ox = -i; oy = -j; }
    }
  }
  // What stands on several tiles comes along only as a whole; turned is told at the end, when it is.
  const tiles = new Map(), put = (type, x, y, level, turned) => {
    const f = [type, x, y, level, ...(turned ? [1] : [])], all = tilesOf({ type, x, y, turned });
    return all.every(([i, j]) => i >= 0 && j >= 0 && i < SIZE && j < SIZE && !tiles.has(j * SIZE + i)) && (all.forEach(([i, j]) => tiles.set(j * SIZE + i, f)), true);
  };
  const clamp = n => Math.max(0, Math.min(SIZE - 1, n)), lanes = [];
  // Harbours and the like move along to the new shore, with a road behind them.
  for (const f of shore.sort((a, b) => b.level - a.level)) {
    const x = clamp(f.x - home.x + ox), y = clamp(f.y - home.y + oy), [dx, dy] = shoreSides(f.x, f.y)[0], edge = d => (d < 0 ? 0 : SIZE - 1);
    const tx = dx ? edge(dx) : x, ty = dy ? edge(dy) : y;
    for (const by of [0, 1, -1, 2, -2, 3, -3]) if (put(f.type, spare ? tx + (dx ? 0 : by) : x, spare ? ty + (dy ? 0 : by) : y, f.level)) {
      if (by === 0) for (let lx = x, ly = y; lx !== tx || ly !== ty; lx += dx, ly += dy) lanes.push([lx, ly]);
      break;
    }
  }
  for (const f of inland) if (!f.stage) put(f.type, f.x - home.x + ox, f.y - home.y + oy, f.level, f.turned);
  for (const [x, y] of lanes) put('Road', x, y, 1);
  return { name: name.trim().slice(0, LONGEST_NAME), year: g.year, people: g.population, love: Math.floor(g.love), gift: heirloomOf(g), figures: [...new Set([...tiles].sort(([a], [b]) => a - b).map(([, f]) => f))] };
}

/** An old kingdom out of a save, checked; undefined stands for none and gives null. */
export function readOld(o) {
  if (o === undefined) return null;
  const used = new Set(), type = t => typeof t === 'string' && Object.hasOwn(TYPES, t);
  const ok = o && typeof o.name === 'string' && o.name.length <= LONGEST_NAME && whole(o.year, 1, 1e8) && whole(o.people, 0, 1e6) && whole(o.love, 0, 100) && KEEPSAKES.includes(o.gift)
    && Array.isArray(o.figures) && o.figures.length > 0 && o.figures.length <= SIZE ** 2 && o.figures.every(f => {
      if (!Array.isArray(f) || !type(f[0]) || !(f.length === 4 || f.length === 5 && f[4] === 1 && canTurn(f[0]))) return false;
      const [name, x, y, level] = f, t = TYPES[name];
      return whole(x, 0, SIZE - 1) && whole(y, 0, SIZE - 1) && tilesOf({ type: name, x, y, turned: f.length === 5 }).every(([i, j]) => i < SIZE && j < SIZE && !used.has(j * SIZE + i) && used.add(j * SIZE + i)) && !t.lays && !t.land && name !== 'Landing' && (!t.shore || atEdge(x, y)) && whole(level, 1, name === 'Road' ? 3 : t.cost.length);
    });
  if (!ok) throw new Error('Unreadable save');
  return { name: o.name, year: o.year, people: o.people, love: o.love, gift: o.gift, figures: o.figures.map(f => [...f]) };
}

/** Its town on the land of the map in use, for the scene alone: the rules never see it. day: for what blooms. */
export function townOf(old, day) {
  const land = LANDS.find(l => l.old), town = new Kingdom([land.name], 1);
  town.day = day;
  town.figures = old.figures.map(([type, x, y, level, turned]) => { const f = { type, x: land.x + x, y: land.y + y, level, ...(turned && { turned: true }) }, t = TYPES[type]; if (t.maxLife) f.life = t.maxLife(f); return f; });
  return town;
}

// ---- what it does
/** The day of every year but the first on which its ship brings a gift, and how much love comes along. */
export const GIFT_DAY = 4, GIFT_LOVE = 3;
/** The money it brings, by the income of the day: a present, not a living. */
export const giftOf = g => Math.max(60, Math.round(g.moneyProduction * 0.15) * 10);
/** The day its ship comes next. */
export const nextGift = g => { const left = GIFT_DAY - g.yearDay; return g.day + left + (left > 0 && g.year > 1 ? 0 : g.yearDays); };
/** How much better it pays than strangers do for the same cargo, and the love a crew brings home from there. */
export const FRIENDLY = 1.15, FRIENDLY_LOVE = 1;
