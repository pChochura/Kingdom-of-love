// Records the film: node film/record.mjs kingdom.json folder            (the whole film, then cut.mjs)
//                 or: node film/record.mjs kingdom.json folder --look 26.5 28 ...   (only the pictures at these seconds)
// With --store it is the edition for Google Play; the seconds of its opening are those before 0.
// The film is one take in two passes, see shots.js. One browser records all of a pass: in another one some villagers would take other steps. For single pictures that does not matter, and some are taken at the same time.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { city } from './city.js';
import { withIslands } from './islands.js';
import { openSet } from './set.mjs';
import { EDITIONS, passAt, SECOND } from './shots.js';

const AT_ONCE = 4, args = process.argv.slice(2), edition = args.includes('--store') ? 'store' : 'short', [file, out, look, ...seconds] = args.filter(a => a !== '--store'), save = withIslands(city(JSON.parse(await readFile(file, 'utf8')))), set = await openSet();
await mkdir(out, { recursive: true });
const shoot = (p, quality) => p.screenshot({ type: 'jpeg', quality });

/** One pass, from one second to another, or to the end. */
async function record(pass, name, from = 0, to = Infinity) {
  const p = await set.load(save), all = await p.evaluate(([pass, edition]) => film.open(pass, edition), [pass, edition]), first = Math.round(from * 60), frames = Math.min(all, Math.round(to * 60)) - first;
  await p.evaluate(n => film.skip(n), first);
  const made = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', '60', '-i', '-', '-c:v', 'libx264', '-crf', '12', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', join(out, `${name}.mp4`)], { stdio: ['pipe', 'inherit', 'inherit'] }), done = once(made, 'close');
  for (let i = 0; i < frames; i++) {
    await p.evaluate(() => film.next());
    if (!made.stdin.write(await shoot(p, 98))) await once(made.stdin, 'drain');
  }
  made.stdin.end(); const [code] = await done; if (code) throw new Error('ffmpeg could not write the film');
  console.log(`${name}: ${frames} pictures`);
}
if (look === '--look') {
  const wanted = seconds.map(Number).sort((a, b) => a - b), groups = [0, 1, 'opening'].flatMap(pass => { const mine = wanted.filter(s => passAt(s) === pass); return Array.from({ length: AT_ONCE / 2 }, (_, i) => mine.filter((_, k) => k % (AT_ONCE / 2) === i)); });
  await Promise.all(groups.filter(g => g.length).map(async group => {
    const p = await set.load(save); await p.evaluate(([pass, edition]) => film.open(pass, edition), [passAt(group[0]), edition]); let at = 0;
    for (const s of group) { const n = Math.round((s < 0 ? s + EDITIONS[edition].lead : s) * 60) + 1; await p.evaluate(n => film.skip(n), n - at); at = n; await writeFile(join(out, `at-${s.toFixed(2).padStart(5, '0')}.jpg`), await shoot(p, 90)); }
  }));
} else await Promise.all([record(0, 'take'), record(1, 'between', SECOND[0][0], SECOND.at(-1)[1]), ...EDITIONS[edition].lead ? [record('opening', 'opening')] : []]);
await set.close();
