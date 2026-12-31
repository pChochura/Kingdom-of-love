// The Seven Wonders: the mega structures as one goal for the time after the last crown. Pure rules: everything here is worked out from the kingdom as it stands today. Only which wonder the player follows is kept, as `wonder` in the save.
import { MEGA, STAGES, STAGE_DAYS, seaIsOpen } from './mega.js';

/** All of them, the cheapest first. */
export const WONDERS = Object.keys(MEGA).sort((a, b) => MEGA[a].price - MEGA[b].price);
const isStorm = type => MEGA[type].land === 'storm';
/** Whether nobody may know yet what it is: the Storm Palace, until all of Stormwatch is won. */
export const isSecret = (g, type) => isStorm(type) && !g.storm?.won;

/** Whether all seven stand finished today. */
export const allStand = g => WONDERS.every(type => g.allOf(type).some(f => f.stage === undefined));
/** What a kingdom is called: by its rank, until all seven stand. */
export const titleOf = (g, rank) => allStand(g) ? 'Kingdom of the Seven Wonders' : rank;

/** Of several of a kind the one that is furthest. */
const furthest = figures => figures.reduce((a, b) => !a || (b.stage ?? STAGES.length) > (a.stage ?? STAGES.length) ? b : a, null);
/** Islands of the player where this can still stand. */
const roomFor = (g, type) => g.settled.filter(l => !g.unfit(type, l));
/** The wonder that would lose its only place if `type` were built on this island, or null. */
export function costsPlaceOf(g, type, land) {
  const other = WONDERS.find(w => w !== type && MEGA[w].land === land.kind);
  return other && !g.allOf(other).length && !roomFor(g, other).some(l => l !== land) ? other : null;
}

/**
 * How far one of them is, as { type, state, ... }:
 * done: figure, land. stage: figure, stage, day of STAGE_DAYS. waits: figure, short: names of goods. next: figure, stage and cost of what can begin now.
 * place: land that is free for it. taken: land where another one stands, by. coming: name of an island that comes tomorrow. sale: name of one on offer. island: none of its kind in sight. secret: see isSecret().
 */
function wonderOf(g, type) {
  const figure = furthest(g.allOf(type)), { land: kind } = MEGA[type];
  if (figure) {
    if (figure.stage === undefined) return { type, state: 'done', figure, land: g.landOf(figure) };
    const site = g.sites.find(s => s.figure === figure);
    if (!site) return { type, state: 'next', figure, ...g.stageOffer(figure) };
    return site.works ? { type, state: 'stage', figure, stage: figure.stage, day: Math.min(figure.days + 1, STAGE_DAYS) } : { type, state: 'waits', figure, short: Object.keys(site.short) };
  }
  if (isSecret(g, type)) return { type, state: 'secret' };
  const free = roomFor(g, type).filter(l => !costsPlaceOf(g, type, l)), land = free.find(l => l.kind === 'plain') ?? free[0];
  if (land) return { type, state: 'place', land };
  if (isStorm(type)) {
    const on = g.settled.find(l => l.kind === kind), by = on && g.figures.find(f => MEGA[f.type] && g.landOf(f) === on);
    return by ? { type, state: 'taken', land: on, by: by.type } : { type, state: 'secret' };
  }
  const fits = o => o.kind === (kind ?? 'plain'), { coming = [], offers = [] } = g.sea ?? {}, soon = coming.find(fits), offer = offers.find(fits);
  return soon ? { type, state: 'coming', name: soon.name } : offer ? { type, state: 'sale', name: offer.name } : { type, state: 'island' };
}

/** null before the open sea begins, else { list: every wonder, see wonderOf(), built: how many stand finished today, followed: the one the board tells about, or null }. */
export function wondersOf(g) {
  if (!seaIsOpen(g)) return null;
  const list = WONDERS.map(type => wonderOf(g, type));
  return { list, built: list.filter(w => w.state === 'done').length, followed: list.find(w => w.type === g.wonder && w.state !== 'done') ?? null };
}
/** Whether a save can say that this one is followed. */
export const goodWonder = type => type === undefined || typeof type === 'string' && WONDERS.includes(type);
