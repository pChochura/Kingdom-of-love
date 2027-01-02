// The film studio: npm run studio [-- kingdom.json]. It serves the game to your own browser with the Studio over it. Only this server adds it: what players get has no such thing.
// It works on a copy of the kingdom, writes shots into film/shots/ and films into film/out/, and the page it serves cannot reach the server of the game.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { city } from './city.js';
import { withIslands } from './islands.js';
import { FAR, serve } from './set.mjs';
import { shoot } from './shoot.mjs';
import { fileOf, shotFrom } from './studio/shot.js';

const here = fileURLToPath(new URL('.', import.meta.url)), SHOTS = join(here, 'shots'), OUT = join(here, 'out'), TRAILER = join(here, 'kingdom.json'), PORT = +(process.env.PORT ?? 8321), MOST = 2e7;
const [file] = process.argv.slice(2), read = async path => JSON.parse(await readFile(path, 'utf8'));
/** The kingdom that is filmed: the one that was asked for, or the town of the promo film as it stands there, or none. */
let save = file ? await read(file) : existsSync(TRAILER) ? withIslands(city(await read(TRAILER))) : null;
let job = null; // the film that is being made, or the last one: { name, done, all, state: 'busy' | 'ready' | 'stopped' | 'failed', file, error }

const MINE = 'kingdom-of-love', KEEP = 'studio-';
/** Before the game loads: this kingdom and nothing else of an earlier visit, in English as in the film. */
const begin = () => `<script>{ for (const k of Object.keys(localStorage)) if (!k.startsWith('${KEEP}')) localStorage.removeItem(k); sessionStorage.clear();
const save = ${JSON.stringify(save && JSON.stringify(save)).replace(/</g, '\\u003c')}; if (save) localStorage.setItem('${MINE}', save); localStorage.setItem('${MINE}-language', 'en'); }
for (const type of ['keydown', 'keyup', 'visibilitychange']) addEventListener(type, e => window.studioHears?.(e), true); // first of all, so before the game
</script>`;
const page = html => html.replace('<head>', () => `<head>\n<meta http-equiv="Content-Security-Policy" content="connect-src 'self' ${FAR.map(h => 'https://' + h).join(' ')}">${begin()}`);

async function bodyOf(req) { const parts = []; let size = 0; for await (const c of req) { if ((size += c.length) > MOST) throw new Error('Too much'); parts.push(c); } return JSON.parse(Buffer.concat(parts).toString() || 'null'); }
/** A name for a film that is not taken yet. */
async function freeName(name, end) { await mkdir(OUT, { recursive: true }); const taken = new Set(await readdir(OUT)); let i = 1, n = name + end; while (taken.has(n)) n = `${name}-${++i}${end}`; return n; }
async function film(shot, still) {
  const name = await freeName(fileOf(shot.name), still === null ? '.mp4' : '.png'), mine = job = { name, done: 0, all: 0, state: 'busy', file: join(OUT, name) }; let whole = false;
  try { whole = await shoot(save, shot, mine.file, { still, tell: (done, all) => Object.assign(mine, { done, all }), stopped: () => mine.stop }); mine.state = whole ? 'ready' : 'stopped'; } catch (e) {
    console.error(e); Object.assign(mine, { state: 'failed', error: /Executable doesn't exist/.test(e.message) ? 'The browser that films is missing. Run: npx playwright install chromium' : String(e.message).split('\n')[0] });
  } finally { if (!whole) await rm(mine.file, { force: true }); }
}
const DOES = {
  'GET shots': async () => (await readdir(SHOTS).catch(() => [])).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)).sort(),
  'GET shot': async (_, q) => shotFrom(await read(join(SHOTS, fileOf(q.get('name')) + '.json'))),
  'POST shot': async body => { const shot = shotFrom(body), name = fileOf(shot.name); await mkdir(SHOTS, { recursive: true }); await writeFile(join(SHOTS, name + '.json'), JSON.stringify(shot, null, 2) + '\n'); return { name }; },
  'POST kingdom': async body => { if (!Array.isArray(body?.figures)) throw new Error('Not a kingdom'); save = body; return {}; },
  'GET film': async () => job,
  'POST film': async ({ shot, still = null }) => { if (job?.state === 'busy') throw new Error('Another film is being made'); const s = shotFrom(shot); if (!s.points.length) throw new Error('The shot has no points yet'); film(s, still); return {}; },
  'POST stop': async () => { if (job) job.stop = true; return {}; },
};
/** Only the page of the Studio itself may ask: another site in the same browser could reach this server too. */
let host = '';
async function answer(req, res, path) {
  if (req.headers.host !== host) { res.writeHead(403).end(); return true; }
  if (path === '/sw.js') { res.writeHead(404).end(); return true; }
  if (!path.startsWith('/studio/')) return false;
  const reply = (code, what) => res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(what)), run = DOES[`${req.method} ${path.slice(8)}`];
  if (!run || req.method !== 'GET' && req.headers.origin !== `http://${host}`) { reply(403, { error: 'Not allowed' }); return true; }
  try { reply(200, await run(req.method === 'GET' ? null : await bodyOf(req), new URL(req.url, 'http://x').searchParams)); } catch (e) { reply(400, { error: e.code === 'ENOENT' ? 'There is no such file' : e.message }); }
  return true;
}

const { url } = await serve({ port: PORT, page, answer, more: 'import { openStudio } from "/film/studio/studio.js"; openStudio(window.film);\n' }).catch(e => { if (e.code !== 'EADDRINUSE') throw e; console.error(`Something else is at port ${PORT}, maybe another Studio. Close it, or choose another port: PORT=8322 npm run studio`); process.exit(1); });
host = new URL(url).host;
console.log(`The Studio is open at ${url}\n${save ? '' : 'There is no film/kingdom.json yet: load a kingdom in the Studio.\n'}Press Ctrl+C here to close it.`);
if (process.platform === 'darwin' && !process.env.STAY) spawn('open', [url], { stdio: 'ignore' });
