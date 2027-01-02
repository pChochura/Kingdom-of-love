// Films a shot of the Studio, picture by picture. One of 60 a second is always drawn, also for a film with 30: the game draws with fewer pixels where it believes the computer is slow.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { openSet } from './set.mjs';
import { secondsOf, SHAPES } from './studio/shot.js';

/**
 * still: only one picture, a png, of that second. tell(done, all): how far it is, in pictures. stopped(): whether to give up; then there is no whole film.
 * Returns whether it is finished.
 */
export async function shoot(save, shot, out, { still = null, tell = () => {}, stopped = () => false } = {}) {
  const big = shot.large ? 2 : 1, [width, height] = SHAPES[shot.shape].map(n => n * big / 2), set = await openSet({ sharpest: true }); let made = null;
  try {
    const p = await set.load(save, { width, height, sharp: 2 }), step = 60 / shot.rate, all = still === null ? Math.max(1, Math.round(secondsOf(shot) * shot.rate)) : 1;
    await p.evaluate(async ([shot, from]) => {
      const { createStage } = await import('/film/studio/stage.js'), { poseAt } = await import('/film/studio/shot.js'), stage = createStage(film); let n = 0;
      film.each = stage.hold; stage.dress(shot.look); film.stand(poseAt(shot, from)); film.run(6);
      window.nextPicture = step => { for (let i = 0; i < step; i++, n++) { film.stand(poseAt(shot, from + (n - i) / 60)); tick(1000 / 60); } };
    }, [shot, still ?? 0]);
    const next = () => p.evaluate(step => window.nextPicture(step), step);
    tell(0, all);
    if (still !== null) { await next(); await p.screenshot({ path: out, type: 'png' }); tell(1, 1); return true; }
    made = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', `${shot.rate}`, '-i', '-', '-vf', 'scale=in_range=pc:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709,format=yuv420p,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709',
      '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-profile:v', 'high', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
    let broken = null; made.once('error', e => { broken = e.code === 'ENOENT' ? new Error('ffmpeg is not installed') : e; }); made.stdin.on('error', () => {});
    const done = new Promise(r => made.once('close', r));
    for (let i = 0; i < all; i++) {
      if (stopped()) return false;
      await next(); const picture = await p.screenshot({ type: 'jpeg', quality: 98 });
      if (broken || made.exitCode !== null) throw broken ?? new Error('ffmpeg gave up');
      if (!made.stdin.write(picture)) await Promise.race([once(made.stdin, 'drain'), done]);
      tell(i + 1, all);
    }
    made.stdin.end(); if (await done) throw new Error('ffmpeg could not write the film');
    return true;
  } finally { if (made?.exitCode === null) made.kill('SIGKILL'); await set.close(); }
}
