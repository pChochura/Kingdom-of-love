// What several parts of the player's kingdom use, see game.js.
import { tx } from '../../language/lang.js';
import { GOODS, MOST_CHEER } from '../kingdom.js';

export const cash = n => `$${Math.round(n).toLocaleString('en-US')}`;
export const some = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export const upper = text => text[0].toUpperCase() + text.slice(1), lower = text => text[0].toLowerCase() + text.slice(1);
export const soon = days => days <= 1 ? 'tonight' : days === 2 ? 'tomorrow night' : tx`in ${days} nights`;
/** Love that chores bring the same night, a day's work on homes each. */
export const cheerOf = chores => Math.min(MOST_CHEER, chores.reduce((n, { kind, figure }) => n + (kind === 'repair' ? figure.level / 5 : 0), 0));
/** Extra lives for the plants people look after. */
export const helpOf = chores => new Map(chores.flatMap(({ kind, figure }) => kind === 'water' ? [[figure, 1]] : kind === 'tend' ? [[figure, 2]] : []));
export const pick = (g, list) => list[Math.floor(g.random() * list.length)];
/** Goods a merchant can have for sale: none that the player has never heard of. */
const CRAFTS = { Furniture: 'Carpenter', Cloth: 'Weaver', Cheese: 'ShepherdHut', Truffles: 'Walnut' };
export const missing = g => GOODS.filter(good => !g.goods.includes(good) && (!CRAFTS[good] || g.unlocked(CRAFTS[good])));
export const SPICED = 0.1, FORGED = 0.02, MOST_ABROAD = 5;
