// How long a day lasts to look at: as long as the last days of this player did, so that evening falls about when they are used to end the day.
// Only the light follows it. The day ends when the player says so, however late it is.
const SHORTEST = 45, LONGEST = 900, FIRST = 150, RECENT = 5; // seconds; how many days count
const clamp = n => Math.min(LONGEST, Math.max(0, n)), good = n => Number.isFinite(n) && n >= 0;

/** Seconds from morning to evening after days that took so long. The one in the middle counts: a phone left on the table for an hour changes nothing. */
export function lengthOf(days) {
  if (!days.length) return FIRST;
  const sorted = [...days].sort((a, b) => a - b), half = sorted.length >> 1;
  return Math.max(SHORTEST, clamp(sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2));
}

/** kept: what `state` gave the last time, unchecked. day: the one that is played now; if it was begun before, it goes on where it was. */
export function createPace(kept, day) {
  const days = Array.isArray(kept?.days) ? kept.days.filter(good).map(clamp).slice(-RECENT) : [];
  let spent = kept?.day === day && good(kept.spent) ? clamp(kept.spent) : 0, length = lengthOf(days);
  return {
    /** How far the day has gone, 0 to 1. At 1 it stays evening. */ get hour() { return Math.min(1, spent / length); },
    /** Only while the player is here. */ pass(dt) { spent = clamp(spent + dt); },
    next(to) { days.push(spent); if (days.length > RECENT) days.shift(); spent = 0; day = to; length = lengthOf(days); },
    get state() { return { days: days.map(Math.round), day, spent: Math.round(spent) }; },
  };
}
