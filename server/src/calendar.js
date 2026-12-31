// The theme of the week and the map of the month. The calendar chooses them, unless the owner did. Weeks begin on Monday, and all times are UTC.
import { codeOf, SEEDS } from '../../kingdom-of-love-3d/js/rules/land/lands.js';
import { bad } from './http.js';
import { startFrom } from './saves.js';

const DAY = 86400000;
/** They come round in this order. */
const THEMES = [
  { en: 'Gardens and flowers', pl: 'Ogrody i kwiaty' }, { en: 'By the water', pl: 'Nad wodą' }, { en: 'A tiny village', pl: 'Maleńka wioska' }, { en: 'The great forest', pl: 'Wielki las' },
  { en: 'Harbours and ships', pl: 'Porty i statki' }, { en: 'Fields of wheat', pl: 'Pola pszenicy' }, { en: 'Lights at night', pl: 'Nocne światła' }, { en: 'Crossroads', pl: 'Rozstaje dróg' },
  { en: 'Everything in rows', pl: 'Wszystko w rzędach' }, { en: 'Far islands', pl: 'Dalekie wyspy' }, { en: 'A town to stroll in', pl: 'Miasto na spacer' }, { en: 'Side by side with nature', pl: 'W zgodzie z naturą' },
];

/** The week of a time: { id: '2026-W53', number: of weeks since 1970, ends }. A week belongs to the year of its Thursday. */
export function weekOf(now) {
  const number = Math.floor((now / DAY + 3) / 7), monday = (number * 7 - 3) * DAY, thursday = new Date(monday + 3 * DAY), year = thursday.getUTCFullYear();
  const week = 1 + Math.floor((thursday - Date.UTC(year, 0, 1)) / DAY / 7);
  return { id: `${year}-W${String(week).padStart(2, '0')}`, number, ends: monday + 7 * DAY };
}
function monthOf(now) {
  const d = new Date(now);
  return { id: d.toISOString().slice(0, 7), number: d.getUTCFullYear() * 12 + d.getUTCMonth(), ends: Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) };
}
/** Any map will do, as long as it is always the same one in a month and nothing like the one before. SEEDS is a power of two, so an odd factor never brings a map back too soon. */
const mapOf = number => codeOf(Math.imul(number, 0x9e3779b1) >>> 0 & SEEDS - 1);

export async function calendar({ db, now }) {
  const week = weekOf(now), month = monthOf(now);
  const chosen = Object.fromEntries((await db.all('SELECT period, value FROM calendar WHERE period IN (?, ?)', week.id, month.id)).map(r => [r.period, JSON.parse(r.value)]));
  return {
    week: { id: week.id, theme: chosen[week.id] ?? THEMES[week.number % THEMES.length], ends: new Date(week.ends).toISOString() },
    month: { id: month.id, start: chosen[month.id] ?? mapOf(month.number), ends: new Date(month.ends).toISOString() },
  };
}

// ---- for the owner
const isWeek = p => /^20\d\d-W(0[1-9]|[1-4]\d|5[0-3])$/.test(p), isMonth = p => /^20\d\d-(0[1-9]|1[0-2])$/.test(p);
const periodOf = ({ params: { period } }) => { if (!isWeek(period) && !isMonth(period)) throw bad('bad_period', 'Write a week as 2026-W53 or a month as 2026-12.'); return period; };
const words = t => typeof t === 'string' && t.trim().length > 0 && t.length <= 60;

export const chosenPeriods = async ({ db }) => (await db.all('SELECT period, value FROM calendar ORDER BY period DESC LIMIT 200')).map(r => ({ period: r.period, [isWeek(r.period) ? 'theme' : 'start']: JSON.parse(r.value) }));
/** body: { theme: { en, pl } } for a week, { start } for a month. */
export async function choose(call, { theme, start }) {
  const period = periodOf(call), value = isWeek(period) ? words(theme?.en) && words(theme?.pl) ? { en: theme.en.trim(), pl: theme.pl.trim() } : null : startFrom(start);
  if (!value) throw bad('bad_choice', 'A week needs a theme in English and Polish, a month needs a map.');
  await call.db.all('INSERT INTO calendar (period, value) VALUES (?, ?) ON CONFLICT (period) DO UPDATE SET value = excluded.value', period, JSON.stringify(value));
}
export const unchoose = call => call.db.all('DELETE FROM calendar WHERE period = ?', periodOf(call));
