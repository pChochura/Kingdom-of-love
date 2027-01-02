// How money, love and other numbers are written, and what to say when money is missing.
import { tx } from '../../language/lang.js';

export const signed = (n, d = 0) => (n < 0 ? '−' : '+') + Math.abs(n).toFixed(d);
// Money and love a day look the same wherever they are shown: +$15, −$1,200, +0.5%.
const WHOLE = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }); // made once: that is the slow part
export const num = n => WHOLE.format(Math.abs(n));
export const dec = n => { const a = Math.abs(n); return String(+a.toFixed(a < 0.1 ? 2 : 1)); };
export const signedCash = n => (n < 0 ? '−' : '+') + '$' + num(n);
export const signedLove = n => (n < 0 ? '−' : '+') + dec(n) + '%';
export const percent = n => `${Math.round(n * 100)}%`;

/** What to say when money is missing, or ''. */
export const lack = (have, cost) => cost > 0 && have < cost ? tx`You need $${Math.ceil(cost - have)} more.` : '';

/** Days until money is back that brings this much a day, or null. */
export const paidBack = (cost, money) => { const days = cost / money; return days > 0 && days < 100 ? Math.max(1, Math.round(days)) : null; };
export const nice = n => n < 100 ? Math.round(n) : Math.round(n / 5) * 5;
export const short = n => String(n < 0.1 ? Math.round(n * 100) / 100 : Math.round(n * 10) / 10);
export const amounts = (money, love) => [Math.round(money) && signedCash(money), Math.abs(love) >= 0.005 && tx`${signedLove(love)} love`].filter(Boolean).join(', ');
