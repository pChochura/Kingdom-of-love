// The reign that follows the first win: every year the player may choose one royal wish, and granting it brings a keepsake. Also the clock of the long
// journey. Pure rules without a state of their own: the Game keeps the reign and never changes it in place, so that undo can put an old one back.
import { TYPES, COMFORTS } from './kingdom.js';
import { tx } from '../language/lang.js';

/** Real time after which the ship of a long journey is home, whatever day it is in the kingdom. */
export const JOURNEY_TIME = 8 * 3600 * 1000;
export const KEEPSAKES = Object.keys(TYPES).filter(t => TYPES[t].keepsake);
/** What only a long journey can bring. The first one it brings is always this. */
export const RARE = 'StarGlobe';
const FOUND = KEEPSAKES.filter(t => !TYPES[t].project), GIFTS = FOUND.filter(t => t !== RARE), RARELY = 0.2; // FOUND: all but those of royal projects. // RARELY: how often a journey brings a keepsake instead of money

const CRAFTS = 8; // kinds of goods that can be made on any land
const FOOD = COMFORTS[0], ADORING = 75, FIGHTS = ['battle', 'raided', 'invaded', 'defended'], LOST = -1, AGAIN = -2; // what counts for a wish: how much more, or one of these
const atMost = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const homeMade = g => Object.values(g.made).filter(n => n > 0).length;
/** How many people a day the food would do for that the kingdom makes itself and does not give away. */
const fedAtHome = g => FOOD.goods.reduce((n, good) => n + Math.max(0, (g.made[good] ?? 0) - (g.flows.out[good] ?? 0)), 0) * FOOD.each;
const plants = g => g.figures.filter(f => TYPES[f.type].maxLife).length;
/** Nights until the year is over, the coming one too. */
export const nightsLeft = g => g.yearDays - g.yearDay + 1;

// target: how much is asked of this kingdom when the wish is chosen. days: nights it takes at least. text: what the player reads, w: { target, size }.
// fits: whether it can be offered. hurdle: why it cannot be chosen just now. size: a second number that stays as it was.
// How far it is: have(g, w) looks at the kingdom; without it `w.have` counts: night(g, w, before) says what one night adds, or LOST, or AGAIN to start from nothing;
// hears(kind, event) does the same for news. nights: every one of them is needed. last: only the last morning of the year decides.
export const WISHES = [
  { id: 'food', name: 'Our own bread', days: () => 8, target: g => Math.ceil(Math.max(50, fedAtHome(g) + Math.max(25, g.population / 4)) / 5) * 5, have: fedAtHome,
    text: w => tx`Make enough flour, fish and cheese for ${w.target} people a day. What you sell to others does not count.` },
  { id: 'adored', name: 'Every single heart', days: () => 10, target: () => 100, have: g => Math.floor(g.love), last: true, unit: '%', text: () => 'End the year with 100% love. Only the last night counts.' },
  { id: 'festivals', name: 'Music and lanterns', days: g => 25 + atMost(g.nextFestivalDay - g.day, 0, 11), target: () => 3, hears: kind => kind === 'festival' ? 1 : 0, text: () => 'Hold 3 festivals on your plaza.' },
  { id: 'peace', name: 'Quiet shores', days: () => 20, target: nightsLeft, fits: g => g.rules.raids && g.rivals.kingdoms.some(r => r.status !== 'ally'), hurdle: g => g.rivals.threats.length || g.rivals.armies?.some(a => !a.back) ? 'Soldiers are on their way already.' : '',
    nights: true, night: () => 1, hears: kind => FIGHTS.includes(kind) ? LOST : 0, text: () => 'Get through the rest of the year without a single battle. Gifts and alliances help.' },
  { id: 'deals', name: 'Good neighbours', days: () => 14, target: () => 3, fits: g => g.rivals.ports.length > 0 || g.rivals.kingdoms.some(r => !r.atWar), hears: (kind, e) => kind === 'dealEnded' && e.kept ? 1 : 0, text: () => 'Bring 3 deals with other kingdoms to a good end.' },
  { id: 'voyages', name: 'White sails', days: () => 24, target: g => atMost(5 * (g.ships - g.ferries), 6, 25), size: g => g.voyagesDone, have: (g, w) => g.voyagesDone - w.size, text: w => tx`Bring ${w.target} voyages home.` },
  { id: 'plants', name: 'A green year', days: () => 22, target: () => 20, size: g => Math.max(20, Math.floor(plants(g) * 0.8)), nights: true, night: (g, w, { died }) => !died && plants(g) >= w.size ? 1 : AGAIN,
    text: w => tx`Have ${w.size} plants or more, and let none wither for 20 nights in a row.` },
  { id: 'warm', name: 'A warm winter', days: () => 1, target: g => g.seasonsOf().find(s => s.id === 'winter').days, hurdle: g => g.season.id === 'winter' ? 'Winter is here already.' : '',
    nights: true, night: (g, w, { winter, cold }) => !winter ? 0 : cold || g.love < ADORING ? LOST : 1, text: () => tx`Keep every home warm and love at ${ADORING}% or more, all winter long.` },
  { id: 'comforts', name: 'Nobody goes without', days: () => 14, target: () => 10, nights: true, night: (g, w, { cared }) => cared ? 1 : 0, text: () => 'Give every home all the food and comfort it wants, on 10 nights.' },
  { id: 'crafts', name: 'Made by hand', days: () => 8, fits: g => homeMade(g) < CRAFTS, target: g => Math.min(CRAFTS, Math.max(5, homeMade(g) + 2)), have: homeMade, text: w => tx`Make ${w.target} kinds of goods yourselves, all at the same time.` },
];
const wishOf = id => WISHES.find(w => w.id === id);

export const freshReign = () => ({ year: 0, offer: [], wish: null, declined: false, won: [], keepsakes: {} });
/** What has to be known about a night before it falls. died is told later: whether a plant withered. */
export const beforeNight = g => ({ open: isOpen(g.reign), died: false, winter: g.season.id === 'winter', cold: g.coldHomes.size > 0, cared: g.comforts.slice(0, 2).every(c => c.share >= 1) });

/** Three wishes for a new year, those with time left and those that were granted least first. It has dice of its own, so that the rest of the kingdom goes on as it would have. */
export function openYear(g) {
  let seed = (g.seed + g.year * 7919) % 2147483646 + 1;
  const { won, keepsakes, offer: last } = g.reign, roll = () => (seed = seed * 48271 % 2147483647) / 2147483647;
  const order = (list, ...keys) => list.map(o => [o, ...keys.map(k => Number(k(o))), roll()]).sort((a, b) => { for (let i = 1; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; }).map(([o]) => o);
  roll();
  const wishes = order(WISHES.filter(w => !w.fits || w.fits(g)), w => Boolean(hurdleOf(g, w)), w => won.filter(o => o.id === w.id).length, w => last.some(o => o.id === w.id)).slice(0, 3), gifts = order(GIFTS, t => keepsakes[t] ?? 0);
  return { ...g.reign, year: g.year, wish: null, declined: false, offer: wishes.map((w, i) => ({ id: w.id, gift: gifts[i] })) };
}
/** Why a wish cannot be chosen now; '' when it can. */
const hurdleOf = (g, w) => w.hurdle?.(g) || (nightsLeft(g) < w.days(g) ? 'There is not enough of the year left for it.' : '');

/** The reign with this wish chosen, or null when it cannot be. */
export function choose(g, id) {
  const offered = g.reign.offer.find(o => o.id === id), w = wishOf(id);
  if (!offered || g.reign.wish || hurdleOf(g, w)) return null;
  return { ...g.reign, declined: false, wish: { ...offered, state: 'open', day: g.day, target: w.target(g), have: 0, ...(w.size && { size: w.size(g) }) } };
}
/** How far the wish of this year is. */
const haveOf = (g, w) => Math.max(0, wishOf(w.id).have?.(g, w) ?? w.have);
const isOpen = r => r.wish?.state === 'open';
const change = (r, more) => ({ ...r, wish: { ...r.wish, ...more } });
/** What a night or some news adds to a wish: the new reign. */
const count = (r, n) => n === LOST ? change(r, { state: 'missed' }) : n === AGAIN ? change(r, { have: 0 }) : n ? change(r, { have: r.wish.have + n }) : r;
export const hear = (r, kind, event) => isOpen(r) ? count(r, wishOf(r.wish.id).hears?.(kind, event) ?? 0) : r;
export function night(g, before) {
  const r = g.reign;
  if (!isOpen(r)) return r;
  const w = wishOf(r.wish.id), next = count(r, w.night?.(g, r.wish, before) ?? 0);
  // When there are fewer nights left than are missing, it is better to know.
  return w.nights && isOpen(next) && next.wish.have < next.wish.target && next.wish.have + (g.year > r.year ? 0 : nightsLeft(g)) < next.wish.target ? change(next, { state: 'missed' }) : next;
}
/** Whether the wish is granted now. over: the year has just ended. */
export const isGranted = (g, over = false) => isOpen(g.reign) && (over || !wishOf(g.reign.wish.id).last) && g.batch(() => haveOf(g, g.reign.wish)) >= g.reign.wish.target;
export const grant = r => change(give({ ...r, won: [...r.won, { id: r.wish.id, year: r.year }] }, r.wish.gift), { state: 'granted', have: r.wish.target });
export const miss = r => isOpen(r) ? change(r, { state: 'missed' }) : r;
export const give = (r, type) => ({ ...r, keepsakes: { ...r.keepsakes, [type]: (r.keepsakes[type] ?? 0) + 1 } });

/** The keepsake for a full page of stamps, see town.js: one of those the player has least of. */
export const leastOwned = ({ keepsakes: own }) => GIFTS.reduce((a, b) => (own[b] ?? 0) < (own[a] ?? 0) ? b : a);

/** What a long journey brings home: the type of a keepsake, or null for its money. */
export function treasure(g) {
  if (g.random() >= RARELY) return null;
  const { keepsakes: own } = g.reign, least = Math.min(...FOUND.map(t => own[t] ?? 0)), list = own[RARE] ? FOUND.filter(t => (own[t] ?? 0) === least) : [RARE];
  return list[Math.floor(g.random() * list.length)];
}

/** The royal wishes as the player sees them, see Game.royal. */
export function describeReign(g) {
  const r = g.reign, told = (w, o) => ({ id: w.id, gift: o.gift, name: w.name, unit: w.unit ?? '' });
  const offer = r.offer.map(o => { const w = wishOf(o.id); return { ...told(w, o), text: w.text({ target: w.target(g), size: w.size?.(g) }), reason: hurdleOf(g, w) }; });
  const wish = r.wish && { ...told(wishOf(r.wish.id), r.wish), text: wishOf(r.wish.id).text(r.wish), state: r.wish.state, target: r.wish.target, have: r.wish.state === 'granted' ? r.wish.target : Math.min(r.wish.target, haveOf(g, r.wish)), fresh: r.wish.state === 'open' && r.wish.day === g.day };
  return { year: r.year, left: nightsLeft(g), next: g.day + nightsLeft(g), offer, wish, waits: !wish && !r.declined && offer.some(o => !o.reason), granted: r.won.length };
}

/** A reign out of a save, checked; kingdoms from before have none. */
export function readReign(r) {
  if (r === undefined) return freshReign();
  const ok = test => { if (!test) throw new Error('Unreadable save'); }, int = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi, list = (a, most) => Array.isArray(a) && a.length <= most;
  const known = o => o && typeof o.id === 'string' && Boolean(wishOf(o.id)), gift = o => GIFTS.includes(o.gift);
  ok(r && int(r.year, 0, 1e9) && typeof r.declined === 'boolean');
  ok(list(r.offer, 3) && r.offer.every(o => known(o) && gift(o)) && new Set(r.offer.map(o => o.id)).size === r.offer.length);
  ok(list(r.won, 10000) && r.won.every(o => known(o) && int(o.year, 1, 1e9)));
  ok(r.keepsakes && typeof r.keepsakes === 'object' && Object.entries(r.keepsakes).every(([t, n]) => KEEPSAKES.includes(t) && int(n, 1, 1000)));
  const w = r.wish;
  ok(w === null || known(w) && gift(w) && ['open', 'granted', 'missed'].includes(w.state) && int(w.day, 1, 1e9) && int(w.target, 1, 1e6) && int(w.have, 0, 1e6) && (wishOf(w.id).size ? int(w.size, 0, 1e9) : w.size === undefined));
  return {
    year: r.year, offer: r.offer.map(({ id, gift }) => ({ id, gift })),
    wish: w && { id: w.id, gift: w.gift, state: w.state, day: w.day, target: w.target, have: w.have, ...(w.size !== undefined && { size: w.size }) },
    declined: r.declined, won: r.won.map(({ id, year }) => ({ id, year })), keepsakes: { ...r.keepsakes },
  };
}
