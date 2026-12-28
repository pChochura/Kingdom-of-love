// The Season Clock, the treasure of the Storm Queen: once a year, in spring, it holds one season on one island until the year is over. Pure rules; the Game keeps the choice as
// `clock`: null or { year, land, season }. What a season does at a place is up to Kingdom.seasonAt, and how it looks to the world.
import { ISLANDS, SEASONS } from './kingdom.js';

/** Islands it does not work on: where it is always winter, no other season holds. */
const STUBBORN = ['snowy'];
const able = l => !STUBBORN.includes(l.kind);
/** The season that holds now: null or { land, season }. */
export function lastingOf(g) {
  const { clock } = g, land = clock && clock.year === g.year && ISLANDS.find(l => l.name === clock.land);
  return land && g.lands.includes(land.name) ? { land, season: SEASONS.find(s => s.id === clock.season) } : null;
}
/** Whether it can be set today: { ok, reason, lands: the islands it works on, now: see lastingOf }. null as long as it is not the player's. */
export function clockOffer(g) {
  if (!g.storm?.won) return null;
  const lands = ISLANDS.filter(l => able(l) && g.lands.includes(l.name) && g.isSettled(l));
  const reason = g.clock?.year === g.year ? 'It is set for this year.' : g.season.id !== 'spring' ? 'It can only be set in spring.' : '';
  return { ok: !reason, reason, lands, now: lastingOf(g) };
}
/** The new choice, or null when it cannot be. */
export function setClock(g, name, season) {
  const o = clockOffer(g);
  return o?.ok && o.lands.some(l => l.name === name) && SEASONS.some(s => s.id === season) ? { year: g.year, land: name, season } : null;
}
/** A choice out of a save, checked. */
export function readClock(c, year, won) {
  if (c === undefined) return null;
  if (!won || !c || !Number.isInteger(c.year) || c.year < 1 || c.year > year || !SEASONS.some(s => s.id === c.season) || !ISLANDS.some(l => l.name === c.land && able(l))) throw new Error('Unreadable save');
  return { year: c.year, land: c.land, season: c.season };
}
