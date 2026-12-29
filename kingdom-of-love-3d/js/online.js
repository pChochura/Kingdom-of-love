// Keeps the kingdoms of whoever signed in at the server as well, quietly while they play. The kingdom on this device always comes first: nothing here changes or
// replaces it, and without a connection it only waits. How versions and conflicts work stands in server/API.md.
import { visited } from './visit.js';
import { town } from './town.js';
import * as shelf from './shelf.js';
import { ask, asPlayer, isId, kept, served, session, sessionEnded } from './remote.js';

const MAP = 'kingdom-of-love-online', MINUTE = 60000, LONGEST_JOURNAL = 60000;
// { account: which one, kingdoms: { id on the shelf: { id, version, hash, day, ... } } }. hash: of what was sent last. off: 'gone' when another device removed it online, 'mine' when this one did;
// then it is only sent again when the player says so. twin: the other state after two devices played on. fresh: just opened, so it is the same as online. refused: hash of what the server does not take.
let map = { account: '', kingdoms: {} };
function load() { const m = kept.get(MAP); map = m && typeof m.account === 'string' && m.kingdoms && typeof m.kingdoms === 'object' ? m : { account: '', kingdoms: {} }; }
const store = () => kept.set(MAP, map);

/** One thing after the other, also between two tabs. */
let line = Promise.resolve();
const alone = work => line = line.catch(() => {}).then(() => { const run = async () => { load(); try { return await work(); } finally { store(); tell(); } }; return navigator.locks ? navigator.locks.request(MAP, run) : run(); });

const listeners = new Set();
let trouble = ''; // 'away', 'full', or '' when the last call worked
let entries = null; // what is online, as it was last asked
const tell = () => { for (const f of listeners) f(); };
export const onOnline = f => { listeners.add(f); };

const count = n => Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
function entryFrom(e) {
  if (!isId(e?.id) || !(count(e.version) > 0)) return null;
  const at = Date.parse(e.changed);
  return { id: e.id, version: count(e.version), name: shelf.nameFrom(e.name), day: count(e.day), people: count(e.people), islands: count(e.islands), retired: e.retired === true, copyOf: isId(e.copyOf) ? e.copyOf : null, at: at > 0 ? at : 0 };
}
/** What stands online: [{ id, version, name, day, people, islands, retired, copyOf, at }]. */
async function look() { const { kingdoms } = await ask('GET', '/v1/account/kingdoms', { as: asPlayer() }); entries = (Array.isArray(kingdoms) ? kingdoms : []).map(entryFrom).filter(Boolean); return entries; }

// ---- what is sent
let current = null, worth = () => false; // the kingdom on the screen, and whether there is anything in it yet
const sizeOf = o => new TextEncoder().encode(JSON.stringify(o)).length;
function bodyOf(local) {
  const me = shelf.playing(), k = local === me.id ? { name: me.name, save: JSON.parse(JSON.stringify(current)), journal: shelf.journalNow(), retired: false } : shelf.take(local);
  if (!k) return null;
  let journal = k.journal;
  while (journal.length && sizeOf(journal) > LONGEST_JOURNAL) journal = journal.slice(0, -1); // the oldest page goes first
  return { name: k.name, save: k.save, journal, retired: k.retired };
}
/** The clock of a long journey moves without anybody playing, so it does not count. */
async function hashOf(body) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(body, (key, value) => key === 'seen' ? undefined : value)));
  return Array.from(new Uint8Array(bytes).slice(0, 12), b => b.toString(16).padStart(2, '0')).join('');
}

/** Brings one kingdom up to date online. Returns whether anything was sent. */
async function send(local) {
  const { kingdoms } = map, was = kingdoms[local], as = asPlayer(), body = !was?.off && as && bodyOf(local);
  if (!body) return false;
  const hash = await hashOf(body);
  if (was?.fresh) { delete was.fresh; was.hash = hash; return false; }
  if (was?.hash === hash || was?.refused === hash) return false;
  const now = (entry, more) => { if (asPlayer() === as) kingdoms[local] = { id: entry.id, version: entry.version, hash, day: body.save.day, ...more }; };
  try {
    const e = entryFrom(was?.id ? await ask('PUT', `/v1/account/kingdoms/${was.id}`, { as, body: { ...body, version: was.version } }) : await ask('POST', '/v1/account/kingdoms', { as, body }));
    if (e) now(e, was?.twin && { twin: was.twin });
  } catch (e) {
    const kept = entryFrom(e.answer?.kept);
    if (e.code === 'conflict' && kept) now(kept, { twin: entryFrom(e.answer.current)?.id ?? was.id });
    else if (e.code === 'not_found' && was) was.off = 'gone';
    else if (['bad_save', 'bad_journal', 'too_large'].includes(e.code)) kingdoms[local] = { ...was, refused: hash, day: body.save.day };
    else throw e;
  }
  return true;
}

// ---- when
let soon = 0, last = 0, wait = MINUTE, first = true, running = false;
const pause = ms => new Promise(r => setTimeout(r, ms));
/** all: every kingdom of this device, else only the one being played. */
async function pass(all) {
  if (visited || town || !session() || shelf.overtaken()) return;
  if (running) return later(3000);
  running = true; clearTimeout(soon); soon = 0;
  try {
    const me = shelf.playing().id, others = all ? shelf.list().filter(k => !k.damaged).map(k => k.id) : [];
    if (all) await alone(async () => {
      const there = new Map((await look()).map(e => [e.id, e]));
      for (const [local, k] of Object.entries(map.kingdoms)) if (local !== me && !others.includes(local)) delete map.kingdoms[local]; else if (!k.off && k.id && !there.has(k.id)) k.off = 'gone';
    });
    let sent = false;
    for (const local of [...worth() ? [me] : [], ...others]) { // each on its own, so that the player can do something in between
      if (sent) await pause(2500); // the server takes 30 calls a minute
      if (!session()) break;
      sent = await alone(() => send(local));
      if (local === me && sent) last = Date.now();
    }
    if (all) first = false;
    if (sent) await alone(look);
    trouble = ''; wait = MINUTE;
  } catch (e) {
    trouble = e.code === 'full' ? 'full' : 'away';
    wait = Math.min(wait * 2, 15 * MINUTE); // quietly, and less and less often
    if (session()) soon = setTimeout(() => pass(first), wait);
  } finally { running = false; tell(); }
}
function later(ms) { if (!soon) soon = setTimeout(() => { soon = 0; pass(first); }, ms); }

/** Begins when the page has loaded. worthy(): whether the kingdom on the screen is worth keeping. */
export function startOnline(game, worthy) {
  if (!served || visited || town) return;
  current = game; worth = worthy; load();
  if (session()) later(3000); // the town comes first
  addEventListener('online', () => { if (session()) { clearTimeout(soon); soon = 0; later(2000); } });
  // Whoever leaves in the middle of a day finds it on the next device as they left it.
  document.addEventListener('visibilitychange', () => { if (document.hidden && !first && Date.now() - last > MINUTE) pass(false); });
}
/** After every change to the kingdom. A new day is sent once; whatever else was done waits for the next one, or until the player leaves. */
export function playedOn(game) {
  if (!served || visited || town) return;
  current = game;
  const k = map.kingdoms[shelf.playing().id];
  if (session() && !k?.off && k?.day !== game.day) later(Math.max(2000, last + MINUTE - Date.now()));
}

// ---- signing in and out
/** Somebody signed in. What this device knows about another account does not count for this one. */
export async function begun() {
  const { provider, created } = await ask('GET', '/v1/account', { as: asPlayer() }), account = `${provider} ${created}`;
  await alone(async () => { if (map.account !== account) map = { account, kingdoms: {} }; });
  first = true; trouble = ''; clearTimeout(soon); soon = 0; pass(true);
}
/** The account is gone: nothing online is left to remember. */
export const forgotten = () => { entries = null; return alone(async () => { map = { account: '', kingdoms: {} }; }); };
export const ended = () => { entries = null; clearTimeout(soon); soon = 0; tell(); };

// ---- what the page of the account shows and does
/** How the kingdom being played stands online: { kind, day }. */
export function stateNow() {
  if (!session()) return { kind: sessionEnded() ? 'ended' : 'out' };
  const k = map.kingdoms[shelf.playing().id], there = entries?.find(e => e.id === k?.id);
  if (k?.off) return { kind: k.off };
  if (k?.twin && (!entries || entries.some(e => e.id === k.twin))) return { kind: 'twin' };
  if (there && there.version > k.version) return { kind: 'newer', day: there.day };
  if (k?.refused) return { kind: 'refused' };
  if (trouble) return { kind: trouble };
  return k?.hash ? { kind: 'saved', day: k.day } : { kind: 'none' };
}
/** All kingdoms online, each with where it is on this device: here is its id on the shelf or null, playing whether it is on the screen, behind whether another device went on with it. */
export async function onlineList() {
  return alone(async () => (await look()).map(e => {
    const [here, k] = Object.entries(map.kingdoms).find(([, k]) => k.id === e.id && !k.off) ?? [null];
    return { ...e, here, playing: here !== null && here === shelf.playing().id, behind: here !== null && k.version < e.version };
  }));
}
export async function fetchOnline(id) { const k = await ask('GET', `/v1/account/kingdoms/${id}`, { as: asPlayer() }); return { ...entryFrom(k), save: k.save, journal: Array.isArray(k.journal) ? k.journal : [] }; }
/**
 * The kingdom that came from online has just taken the place of the one being played. behind: the id of an older state of it on this device. That one leaves the shelf when nothing
 * was done in it that is not online too; otherwise it stays and is saved as a kingdom of its own. The page loads anew right after this, so all of it happens at once.
 */
export function settled(entry, behind) {
  load();
  const old = behind && map.kingdoms[behind];
  if (old && behindClean.has(behind) && (shelf.take(behind)?.save.day ?? 0) <= entry.day) { shelf.remove(behind); delete map.kingdoms[behind]; }
  map.kingdoms[shelf.playing().id] = { id: entry.id, version: entry.version, hash: '', day: entry.day, fresh: true };
  store();
}
const behindClean = new Set();
/** Finds out whether the state on this device is the same as what was sent last. */
export async function compare(local) { const body = bodyOf(local); if (body && await hashOf(body) === map.kingdoms[local]?.hash) behindClean.add(local); else behindClean.delete(local); }

export async function removeOnline({ id, version }) {
  await alone(async () => {
    try { await ask('DELETE', `/v1/account/kingdoms/${id}?version=${version}`, { as: asPlayer() }); } catch (e) { if (e.code !== 'not_found') throw e; }
    for (const k of Object.values(map.kingdoms)) { if (k.id === id && !k.off) k.off = 'mine'; if (k.twin === id) delete k.twin; }
    if (entries) entries = entries.filter(e => e.id !== id);
  });
}
/** Both states stay: there is nothing left to choose. */
export const keepBoth = () => alone(async () => { delete map.kingdoms[shelf.playing().id]?.twin; });
/** The player wants the kingdom online again after it was removed there. */
export async function saveAgain() { await alone(async () => { delete map.kingdoms[shelf.playing().id]; }); await pass(true); }
