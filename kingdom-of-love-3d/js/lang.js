// The language of the game. All rules and saves speak English; text is translated when it is put together (tx) or shown (tr).
import { TEXTS, NOUNS } from './pl.js';

export const LANGUAGES = { en: 'English', pl: 'Polski' };
const KEY = 'kingdom-of-love-language';
const stored = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
/** Chosen by the player, else what the browser speaks. It holds until the page is loaded again. */
export const language = Object.hasOwn(LANGUAGES, stored() ?? '') ? stored() : globalThis.navigator?.language?.startsWith('pl') ? 'pl' : 'en';
export function setLanguage(id) { try { localStorage.setItem(KEY, id); } catch { /* private window */ } }

const upper = s => s.charAt(0).toUpperCase() + s.slice(1), lower = s => s.charAt(0).toLowerCase() + s.slice(1);
const CASES = ['nom', 'gen', 'acc', 'ins', 'loc', 'dat'];
const words = new Map(); // English word, one or many, in small letters -> { one: [cases], many: [nominative, genitive], plural, proper }
for (const [english, polish] of Object.entries(NOUNS)) {
  const [one, many = ''] = polish.replace('!', '').split(';').map(s => s.split(',')), proper = polish.startsWith('!');
  english.split('|').forEach((w, i) => words.set(w.toLowerCase(), { one, many, plural: i > 0, proper }));
}
const loose = new Map(Object.entries(TEXTS).map(([k, v]) => [k.toLowerCase(), v])); // for "Your ally" in the middle of a sentence

/** 0: one, 1: a few, 2: many. Polish says 1 dom, 3 domy, 5 domów, 22 domy. */
const formOf = n => n === 1 ? 0 : Number.isInteger(n) && n % 10 > 1 && n % 10 < 5 && !(n % 100 > 11 && n % 100 < 15) ? 1 : 2;
const numbers = s => s.replace(/(\d),(?=\d{3}(?!\d))/g, '$1\u00a0').replace(/(\d)\.(?=\d)/g, '$1,');
const numberIn = s => { const m = /\d[\d,]*(\.\d+)?/.exec(s); return m ? Number(m[0].replaceAll(',', '')) : 1; };

function noun(text, form) {
  const bare = text.replace(/^(an?|the|your|this) /i, ''), w = words.get(bare.toLowerCase());
  if (!w) return null;
  const word = w.plural ? w.many[form === 'gen' ? 1 : 0] : w.one[CASES.indexOf(form)] ?? w.one[0];
  return w.proper ? word : /^\p{Lu}/u.test(text) ? upper(word) : word;
}
function polish(text, form = 'nom') {
  const exact = TEXTS[text], known = form === 'nom' ? exact ?? noun(text, form) : noun(text, form) ?? exact;
  if (known !== undefined && known !== null) return known;
  const [, before, core, after] = /^(\s*)(.*?)(\s*)$/s.exec(text);
  if (core !== text) return before + polish(core, form) + after;
  const counted = /^([\d,.]+)(\s)(.+)$/.exec(text), w = counted && words.get(counted[3]);
  if (w) { const f = formOf(numberIn(counted[1])); return numbers(counted[1]) + counted[2] + (f === 0 ? noun(counted[3].toLowerCase(), form) && w.one[CASES.indexOf(form)] : w.many[form === 'gen' ? 1 : f - 1]); }
  const low = loose.get(text.toLowerCase());
  if (low !== undefined) return /^\p{Lu}/u.test(text) ? low : lower(low);
  if (text.includes(', ')) return text.split(', ').map(part => polish(part, form)).join(', ');
  return numbers(text);
}

/** A text to show. What is not known stays as it is. */
export const tr = text => language === 'en' || typeof text !== 'string' || !/[\p{L}\d]/u.test(text) ? text : polish(text);

/**
 * tx`Build ${what}`: the sentence is looked up as "Build {0}". In a translation {0} is the translated value, {0:acc} the same in another case,
 * and {0#dzień|dni|dni} the word that goes with the number in it.
 */
export function tx(parts, ...values) {
  const english = parts.reduce((all, part, i) => all + values[i - 1] + part);
  if (language === 'en') return english;
  const text = TEXTS[parts.reduce((all, part, i) => `${all}{${i - 1}}${part}`)];
  if (text === undefined) return parts.reduce((all, part, i) => all + polish(String(values[i - 1])) + part);
  const out = text.replace(/\{(\d)(?::(\w+))?(?:#([^}]*))?\}/g, (_, i, form, forms) => forms ? forms.split('|')[formOf(numberIn(String(values[i])))] : polish(String(values[i]), form));
  return /^\p{Lu}/u.test(english) ? upper(out) : out;
}
