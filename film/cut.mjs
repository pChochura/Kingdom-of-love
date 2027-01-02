// Puts the two recorded passes and the music together, see shots.js: node film/cut.mjs kingdom.json folder film.mp4 [--store]
import { spawnSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { openSet } from './set.mjs';
import { EDITIONS, MELT, SECOND } from './shots.js';

const args = process.argv.slice(2), { lead } = EDITIONS[args.includes('--store') ? 'store' : 'short'], [file, folder, out] = args.filter(a => a !== '--store'), set = await openSet(), p = await set.load(JSON.parse(await readFile(file, 'utf8')));
const { top, wav, end } = await p.evaluate(async lead => { const { CUES, LINES, SECONDS } = await import('/film/shots.js'); const later = c => Array.isArray(c) ? c.map(later) : c + lead, end = lead + SECONDS, cues = Object.fromEntries(Object.entries(CUES).map(([name, c]) => [name, later(c)]));
  return { end, ...await (await import('/film/score.js')).score(cues, end, LINES.map(l => later(l.from))) };
}, lead);
await set.close();
const sound = join(folder, 'score.wav'); await writeFile(sound, Buffer.from(wav, 'base64'));
// the second pass lies over the first one, and comes and goes softly
const start = SECOND[0][0], parts = SECOND.map(([a, b], i) => `[b${i}]trim=${(a - start).toFixed(3)}:${(b - start).toFixed(3)},setpts=PTS-STARTPTS,format=yuva420p,fade=t=in:d=${MELT}:alpha=1,fade=t=out:st=${(b - a - MELT).toFixed(3)}:d=${MELT}:alpha=1,setpts=PTS+${a.toFixed(3)}/TB[o${i}]`);
const laid = SECOND.map((_, i) => `[${i ? `v${i}` : '0:v'}][o${i}]overlay=eof_action=pass[v${i + 1}]`);
const graph = [`[1:v]split=${SECOND.length}${SECOND.map((_, i) => `[b${i}]`).join('')}`, ...parts, ...laid, lead // the edition that opens with the title is never black
  ? `[v${SECOND.length}]fps=60,settb=1/60[film];[3:v]fps=60,settb=1/60[opening];[opening][film]xfade=transition=fade:duration=${MELT}:offset=${lead},format=yuv420p[v]`
  : `[v${SECOND.length}]fade=t=in:d=0.4,fade=t=out:st=${(end - 0.5).toFixed(2)}:d=0.5,format=yuv420p[v]`].join(';');
const command = ['-v', 'error', '-y', '-i', join(folder, 'take.mp4'), '-i', join(folder, 'between.mp4'), '-i', sound, ...lead ? ['-i', join(folder, 'opening.mp4')] : [], '-filter_complex', graph, '-map', '[v]', '-map', '2:a', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '48000',
  '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-profile:v', 'high', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', out];
const { status } = spawnSync('ffmpeg', command, { stdio: 'inherit' }); if (status) process.exit(status);
console.log(`${out}: ${end.toFixed(2)} s, loudest sample before levelling ${top.toFixed(2)}`);
