// What food, comfort and luxury do for the player's kingdom. Each group has a bar with one part for every good that can be made, and one good never stands in for another.
// Food decides how well people work and how high love can go, comfort how far houses can be raised, luxury what is grand. Nothing that stands is ever taken away.
import { COMFORTS, TYPES } from './kingdom.js';
import { tx } from '../language/lang.js';

/** NEW_DAYS: how long a good is only announced before it counts, OLD_DAYS: the same for a kingdom from before there were bars. */
export const NEW_DAYS = 5, OLD_DAYS = 10;
/** SLOWEST: share of the work that is lost when nobody has eaten. HUNGER: how much lower love stops then, in %. SINKS: how much of what is above that fades a night. */
export const SLOWEST = 0.25, HUNGER = 40, SINKS = 3;
/** When every bar was full for so many nights in a row, people hold a feast, at most once in `rest` days. love: at once, income: share on top for a day. */
export const FEAST = { nights: 5, rest: 10, love: 5, income: 0.1 };
/** Share of a bar that a level takes, and the great buildings of the open sea. */
export const HOUSE_LEVELS = { 5: 0.5, 6: 0.75, 7: 1 }, TOP_LEVELS = { Church: 7, Library: 7, Inn: 4, Plaza: 4, Guildhall: 4 }, TOP = 0.75, GREAT = 1;

const makerOf = Object.fromEntries(COMFORTS.flatMap(c => c.goods).map(good => [good, Object.keys(TYPES).find(t => TYPES[t].good === good)]));
/** The type of building that makes a good. */
export const maker = good => makerOf[good];
export const groupOf = good => COMFORTS.find(c => c.goods.includes(good));

/** Writes down from which day on goods count: { good: day }. A good that begins to be needed, by a new rank or a new island, gets some days first; one that cannot be made any more is forgotten. Returns the new ones. */
export function announce(needs, { rank, day, open }, wait = NEW_DAYS) {
  const next = {}, fresh = [];
  for (const c of COMFORTS) if (rank >= c.rank) for (const good of c.goods) if (open(good)) { next[good] = needs[good] ?? day + wait; if (!(good in needs)) fresh.push(good); }
  return { needs: next, fresh };
}

/** Why a building cannot get its next level, or a great building cannot be begun: '' when nothing is missing. comforts: see Kingdom.comfortsFor. */
export function heldBack(comforts, type, level) {
  const [id, share] = type === 'House' ? ['comfort', HOUSE_LEVELS[level] ?? 0] : TYPES[type].mega ? ['luxury', GREAT] : level >= TOP_LEVELS[type] ? ['luxury', TOP] : [];
  const c = id && comforts.find(c => c.id === id);
  if (!c || c.share >= share) return '';
  const have = Math.floor(c.share * 100 + 1e-9);
  return id === 'comfort' ? tx`Needs ${share * 100}% comfort. You have ${have}%.` : tx`Needs ${share * 100}% luxury. You have ${have}%.`;
}

const whole = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;
/** Reads { needs, fed, feast } of a save; throws when it cannot be right. */
export function readNeeds({ needs = {}, fed = 1, feast = { nights: 0, last: 0 }, day }) {
  const good = needs && typeof needs === 'object' && Object.entries(needs).every(([k, d]) => groupOf(k) && whole(d, 1, day + OLD_DAYS)) && Number.isFinite(fed) && fed >= 0 && fed <= 1
    && feast && whole(feast.nights, 0, FEAST.nights) && whole(feast.last, 0, day);
  if (!good) throw new Error('Unreadable save');
  return { needs: { ...needs }, fed, feast: { nights: feast.nights, last: feast.last } };
}
