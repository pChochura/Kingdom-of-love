// Yearly taxes after the Great Wedding, and the royal project that may be paid for once a year. Pure rules: the Game keeps the state and never changes it
// in place, so that undo can put an old one back. state: null before the wedding, else { since: the day the counting began, earned: money since then,
// last: null | { days, average, bill }: the last year that was paid for, project: the year of the last royal project, 0 for none }.
import { TYPES } from './kingdom.js';

/** Of what a day brings, the part above `from` is taxed at `rate`, up to the next line. */
export const RATES = [{ from: 0, rate: 0 }, { from: 10000, rate: 0.05 }, { from: 30000, rate: 0.15 }, { from: 60000, rate: 0.3 }];
const taxOn = income => RATES.reduce((sum, { from, rate }, i) => sum + rate * Math.max(0, Math.min(income, RATES[i + 1]?.from ?? Infinity) - from), 0);
/** What is due for so many days in which so much was earned. */
export const billOf = (earned, days) => days > 0 ? Math.round(taxOn(earned / days) * days) : 0;

/** What only a royal project can bring, in the order in which they come. */
export const PROJECTS = Object.keys(TYPES).filter(t => TYPES[t].project);
const PROJECT_DAYS = 16; // days of the income of last year that one costs
/** The project of a year: one the kingdom has least of. */
export const projectOf = (last, keepsakes) => ({
  type: PROJECTS.reduce((best, t) => (keepsakes[t] ?? 0) < (keepsakes[best] ?? 0) ? t : best),
  cost: Math.max(1000, Math.round(last.average * PROJECT_DAYS / 1000) * 1000),
});

export const startTax = day => ({ since: day, earned: 0, last: null, project: 0 });
/** The state on the first morning of a year. */
export const closeYear = (tax, day) => {
  const days = day - tax.since;
  return { ...tax, since: day, earned: 0, last: { days, average: Math.round(tax.earned / days), bill: billOf(tax.earned, days) } };
};

/** The state out of a save, checked against the calendar of its kingdom. */
export function readTax(t, { day, year, yearDay, yearDays }) {
  if (t === undefined) return null;
  const int = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi, num = (n, lo, hi) => Number.isFinite(n) && n >= lo && n <= hi, l = t?.last;
  if (!(t && int(t.since, day - yearDay + 1, day) && num(t.earned, -1e15, 1e15) && int(t.project, 0, year) && (l === null || l && int(l.days, 1, yearDays) && int(l.average, -1e15, 1e15) && int(l.bill, 0, 1e15)))) throw new Error('Unreadable save');
  return { since: t.since, earned: t.earned, last: l && { days: l.days, average: l.average, bill: l.bill }, project: t.project };
}
