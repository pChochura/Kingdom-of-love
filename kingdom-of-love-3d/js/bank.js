// The bank: how much it lends and what comes back every night. Pure rules: the Game keeps the loan and never changes it in place, so that undo can put an old one back.
// loan: null | { owed: all that is still to pay back, night: what goes back every night, rate: the share of interest in it }.

/** Per level: how many days of income it lends, and over how many nights they come back. */
const LENDS = [{ days: 3, nights: 15 }, { days: 5, nights: 20 }, { days: 8, nights: 30 }, { days: 12, nights: 40 }];
const VAULT = { days: 16, nights: 50 }, RATE = 0.1, FAIR = 0.05;
/** What a bank offers: { days, nights, rate }. */
export const lendsOf = ({ level, path }) => ({ ...(path === 'vault' ? VAULT : LENDS[level - 1]), rate: path === 'fair' ? FAIR : RATE });

const round = n => { const step = n >= 20000 ? 1000 : n >= 2000 ? 100 : 10; return Math.floor(n / step) * step; };
/** The most that a kingdom with this income can borrow. */
export const mostOf = (bank, income) => round(Math.max(0, income) * lendsOf(bank).days);
/** The loan of a sum. */
export function loanOf(bank, sum) {
  const { nights, rate } = lendsOf(bank), owed = Math.round(sum * (1 + rate));
  return { owed, night: Math.ceil(owed / nights), rate };
}
/** Three sums to choose from, the largest first: [{ sum, owed, night, nights }]. */
export const sumsOf = (bank, most) => [...new Set([1, 1 / 2, 1 / 4].map(share => round(most * share)))].filter(sum => sum > 0).map(sum => { const loan = loanOf(bank, sum); return { sum, ...loan, nights: Math.ceil(loan.owed / loan.night) }; });
/** What it takes to be rid of a loan now: the interest of the nights to come is saved. */
export const payoffOf = ({ owed, rate }) => Math.ceil(owed / (1 + rate));

/** The loan out of a save. */
export function readLoan(l) {
  if (l === undefined) return null;
  const whole = n => Number.isInteger(n) && n > 0 && n <= 1e13;
  if (!(l && whole(l.owed) && whole(l.night) && (l.rate === RATE || l.rate === FAIR))) throw new Error('Unreadable save');
  return { owed: l.owed, night: l.night, rate: l.rate };
}
