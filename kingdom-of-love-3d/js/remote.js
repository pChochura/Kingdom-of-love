// Talking to the server of the game, see server/API.md, and what this device needs for it: its key, and the session of who signed in.
// Nothing here runs by itself, and without a server (see config.js) nothing is ever sent. What comes back is not trusted.
import { SERVER } from './config.js';

const KEY = 'kingdom-of-love-device', SESSION = 'kingdom-of-love-session', FAIR = '#fair=';
const MOST = 4e6, PATIENCE = 15000; // bytes of an answer, and milliseconds to wait for it
export const served = SERVER !== '';

/** Browser storage for what is not a kingdom. set() tells whether it is really kept. */
export const kept = {
  get(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } },
  set(key, value) { try { const text = JSON.stringify(value); value === null ? localStorage.removeItem(key) : localStorage.setItem(key, text); return localStorage.getItem(key) === (value === null ? null : text); } catch { return false; } },
};

/** The server said no. code: from the list at the end of API.md, or 'away' when there was no answer that makes sense. */
export class Refusal extends Error {
  constructor(code, answer = {}) { super(code); this.code = code; this.answer = answer; }
}
async function textOf(response) {
  const reader = response.body?.getReader(), decoder = new TextDecoder();
  let text = '';
  for (let size = 0, part; reader && !(part = await reader.read()).done; text += decoder.decode(part.value, { stream: true })) if ((size += part.value.length) > MOST) { reader.cancel().catch(() => {}); throw new Error('Too much'); }
  return text + decoder.decode();
}
/** One call. as: what goes into Authorization. Gives the answer, or throws a Refusal. */
export async function ask(method, path, { body, as } = {}) {
  if (!served) throw new Refusal('away');
  let response, answer = null;
  try {
    response = await fetch(SERVER + path, {
      method, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', signal: AbortSignal.timeout(PATIENCE),
      headers: { ...(as && { Authorization: as }), ...(body !== undefined && { 'Content-Type': 'application/json' }) }, ...(body !== undefined && { body: JSON.stringify(body) }),
    });
    const text = await textOf(response);
    if (text) answer = JSON.parse(text);
  } catch { throw new Refusal('away'); }
  if (response.ok) { if (response.status !== 204 && (!answer || typeof answer !== 'object')) throw new Refusal('away'); return answer; }
  if (answer?.error === 'no_session' && as === asPlayer()) kept.set(SESSION, { ended: true }); // it has ended; every kingdom on this device stays
  throw new Refusal(typeof answer?.error === 'string' ? answer.error : 'away', answer ?? {});
}

const isKey = k => typeof k === 'string' && /^[\w-]{43}$/.test(k);
/** The secret with which this device changes what it shared, or null. make: makes one when there is none; still null where nothing can be kept. */
export function deviceKey(make = false) {
  const old = kept.get(KEY);
  if (isKey(old) || !make) return isKey(old) ? old : null;
  const key = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
  return kept.set(KEY, key) ? key : null;
}
export const asDevice = make => { const key = deviceKey(make); return key && `Device ${key}`; };

/** The session of who signed in: { token, provider } or null. */
export function session() { const s = kept.get(SESSION); return isKey(s?.token) && ['google', 'apple'].includes(s.provider) ? s : null; }
/** Whether somebody was signed in here and did not sign out themselves. */
export const sessionEnded = () => kept.get(SESSION)?.ended === true;
export const setSession = s => kept.set(SESSION, s);
export const asPlayer = () => { const s = session(); return s && `Session ${s.token}`; };

// ---- kingdoms at the World Fair
export const isId = id => typeof id === 'string' && /^[\w-]{1,40}$/.test(id);
const count = n => Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
const text = (s, most) => typeof s === 'string' ? s.slice(0, most) : '';
/** What everybody sees of a kingdom, made of nothing but plain numbers and short texts; null when it makes no sense. */
export function cardFrom(k) {
  if (!isId(k?.id)) return null;
  const picture = typeof k.picture === 'string' && /^\/v1\/fair\/kingdoms\/[\w-]{1,40}\/picture(\?v=\d+)?$/.test(k.picture) ? SERVER + k.picture : '';
  return { id: k.id, name: text(k.name, 40), day: count(k.day), people: count(k.people), islands: count(k.islands), start: text(k.start, 20), theme: text(k.theme, 10) || null, flowers: count(k.flowers), picture, hidden: k.hidden === true };
}
export const cardsFrom = list => Array.isArray(list) ? list.map(cardFrom).filter(Boolean) : [];
/** The kingdom of the fair that an address leads to, or null. */
export const fairIdIn = address => { const id = served && address.includes(FAIR) ? address.slice(address.indexOf(FAIR) + FAIR.length).trim() : ''; return isId(id) ? id : null; };
export const fairAddress = id => FAIR + id;
/** A kingdom to look around in: { name, save, card }. Nobody has checked the save. */
export async function fairKingdom(id) {
  const k = await ask('GET', `/v1/fair/kingdoms/${id}`), card = cardFrom(k);
  if (!card) throw new Refusal('away');
  return { name: card.name, save: k.save, card };
}
