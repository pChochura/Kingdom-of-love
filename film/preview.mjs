// The app preview for the App Store: node film/preview.mjs kingdom.json folder [--look]
// Apple takes 15 to 30 seconds, 886 by 1920 and 30 pictures a second. So some parts of the film are recorded again in that shape, and melt into each other. Each is as many bars of the music as it lasts, see score.js.
// --look: only one picture from the middle of each part.
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { city } from './city.js';
import { withIslands } from './islands.js';
import { openSet } from './set.mjs';
import { CUES, MELT, SECONDS } from './shots.js';

const RATE = 30, BAR = 2.4, wonder = i => ({ pass: i % 2, from: CUES.arrive[i], to: CUES.arrive[i] + BAR });
/** In seconds of the film: the town grows through the seasons, five of the wonders, and the heart with the title. */
const PARTS = [{ pass: 0, from: 4.8, to: 14.4 }, ...[0, 1, 3, 5, 6].map(wonder), { pass: 0, from: CUES.heart, to: SECONDS }].map((p, i, all) => ({ ...p, nr: i, until: i < all.length - 1 ? p.to + MELT : p.to }));
/** What is recorded at the same time; within one of these, the film only goes forwards. */
const LANES = [PARTS.slice(0, 1), PARTS.slice(1).filter(p => p.pass === 0), PARTS.filter(p => p.pass === 1)];
/** The sign is as wide as the picture allows. Nobody plays this one in a browser. */
const STYLE = '#film .title h1 { font-size: 60px !important; }', PITCH = 'Build your own kingdom';

const look = process.argv.includes('--look'), [file, out] = process.argv.slice(2).filter(a => a !== '--look'), kingdom = JSON.parse(await readFile(file, 'utf8')), save = withIslands(city(kingdom)), set = await openSet();
await mkdir(out, { recursive: true });
const part = nr => join(out, `part-${nr}.mp4`);

async function record(parts) {
  const p = await set.load(save, { width: 443, height: 960, sharp: 2 }); await p.addStyleTag({ content: STYLE }); await p.evaluate(pass => film.open(pass), parts[0].pass);
  const shoot = quality => p.screenshot({ type: 'jpeg', quality }), skip = n => p.evaluate(n => film.skip(n), n);
  const next = () => p.evaluate(pitch => { film.next(); film.next(); const sign = document.querySelector('#film .pitch'); if (sign) sign.textContent = pitch; }, PITCH); // the film has 60 a second
  let at = 0; // in pictures of the film
  for (const { nr, from, until } of parts) {
    const first = Math.round((look ? (from + until) / 2 : from) * 60); await skip(first - at); at = first;
    if (look) { await next(); at += 2; await writeFile(join(out, `part-${nr}.jpg`), await shoot(90)); continue; }
    const made = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', `${RATE}`, '-i', '-', '-c:v', 'libx264', '-crf', '12', '-preset', 'veryfast', part(nr)], { stdio: ['pipe', 'inherit', 'inherit'] }), done = once(made, 'close');
    for (let n = Math.round((until - from) * RATE); n > 0; n--) { await next(); at += 2; if (!made.stdin.write(await shoot(98))) await once(made.stdin, 'drain'); }
    made.stdin.end(); const [code] = await done; if (code) throw new Error('ffmpeg could not write the film');
  }
}
async function music() {
  const p = await set.load(kingdom), wav = await p.evaluate(async () => { const { CUES, LINES, SECONDS } = await import('/film/shots.js'); return (await (await import('/film/score.js')).score(CUES, SECONDS, LINES.map(l => l.from))).wav; });
  await writeFile(join(out, 'score.wav'), Buffer.from(wav, 'base64'));
}
await Promise.all([...LANES.map(record), ...look ? [] : [music()]]); await set.close();

if (!look) {
  const seconds = PARTS.reduce((n, p) => n + p.to - p.from, 0), graph = []; let last = '[0:v]', at = 0;
  for (const { nr, from, to } of PARTS.slice(0, -1)) { at += to - from; graph.push(`${last}[${nr + 1}:v]xfade=transition=fade:duration=${MELT}:offset=${at.toFixed(3)}[v${nr}]`); last = `[v${nr}]`; }
  graph.push(`${last}fade=t=out:st=${(seconds - 0.5).toFixed(2)}:d=0.5,scale=in_range=pc:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709,format=yuv420p,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709[v]`);
  // every part begins on the first beat of a bar, and that covers where the one before breaks off
  graph.push(`[${PARTS.length}:a]asplit=${PARTS.length}${PARTS.map(p => `[s${p.nr}]`).join('')}`, ...PARTS.map(({ nr, from, to }) => `[s${nr}]atrim=${from}:${to},asetpts=PTS-STARTPTS,afade=t=in:d=0.01,afade=t=out:st=${(to - from - 0.06).toFixed(3)}:d=0.06[a${nr}]`), `${PARTS.map(p => `[a${p.nr}]`).join('')}concat=n=${PARTS.length}:v=0:a=1,loudnorm=I=-14:TP=-1.5:LRA=11[a]`);
  const { status } = spawnSync('ffmpeg', ['-v', 'error', '-y', ...PARTS.flatMap(p => ['-i', part(p.nr)]), '-i', join(out, 'score.wav'), '-filter_complex', graph.join(';'), '-map', '[v]', '-map', '[a]', '-r', `${RATE}`, '-t', seconds.toFixed(2),
    '-c:v', 'libx264', '-preset', 'slow', '-profile:v', 'high', '-level', '4.0', '-b:v', '11M', '-maxrate', '12M', '-bufsize', '12M', '-ar', '48000', '-ac', '2', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', join(out, 'preview.mp4')], { stdio: 'inherit' });
  if (status) process.exit(status);
  console.log(`${join(out, 'preview.mp4')}: ${seconds.toFixed(1)} s`);
}
