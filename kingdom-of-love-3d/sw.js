// Lets the installed game start without a connection. Online the newest files always win; what is kept is only the fallback.
const KEPT = 'kingdom-of-love', FIXED = ['cdn.jsdelivr.net', 'fonts.gstatic.com']; // the addresses there carry a version: they never change
const MINE = [location.hostname, 'fonts.googleapis.com', ...FIXED]; // nothing else is kept: neither what the server of the game answers, nor the scripts for signing in
const SAME = { ignoreVary: true, ignoreSearch: false };

addEventListener('install', () => skipWaiting());
addEventListener('activate', e => e.waitUntil(clients.claim()));

addEventListener('fetch', e => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET' || !url.protocol.startsWith('http') || !MINE.includes(url.hostname) || url.pathname.startsWith('/v1/')) return;
  e.respondWith((async () => {
    const cache = await caches.open(KEPT), kept = () => cache.match(request, request.mode === 'navigate' ? { ...SAME, ignoreSearch: true } : SAME);
    const old = FIXED.includes(url.hostname) && await kept();
    if (old) return old;
    try {
      const fresh = await fetch(request);
      if (fresh.status === 200) { const copy = fresh.clone(); e.waitUntil(cache.put(request, copy).catch(() => {})); } // not the pieces of a sound, nor errors
      return fresh;
    } catch (error) {
      const last = await kept();
      if (last) return last;
      throw error;
    }
  })());
});
