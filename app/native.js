// Only in the app, before the game starts: a second copy of everything the game keeps.
// The system may clear what a web view stores when the device runs out of room. The preferences of an app stay.
const MINE = 'kingdom-of-love', ask = (method, options) => window.Capacitor.nativePromise('Preferences', method, options);
const mine = () => Object.keys(localStorage).filter(k => k.startsWith(MINE));

/** Puts the copy back when nothing at all is left. */
export async function restore() {
  if (mine().length) return;
  for (const key of (await ask('keys')).keys) if (key.startsWith(MINE)) {
    const { value } = await ask('get', { key });
    if (value !== null) localStorage.setItem(key, value);
  }
}

const copied = new Map(); // key -> value
async function copy() {
  const now = mine();
  for (const key of now) { const value = localStorage.getItem(key); if (copied.get(key) !== value) { copied.set(key, value); await ask('set', { key, value }); } }
  if (!now.length) return; // rather an old copy than none
  for (const key of (await ask('keys')).keys) if (key.startsWith(MINE) && !now.includes(key)) { copied.delete(key); await ask('remove', { key }); }
}
let running = Promise.resolve();
const later = () => { running = running.then(copy).catch(e => console.warn('No second copy of the kingdom.', e)); };
/** Copies when the player leaves the app, and now and then before. */
export function keepCopies() {
  document.addEventListener('visibilitychange', () => { if (document.hidden) later(); });
  setInterval(later, 60000); later();
}
