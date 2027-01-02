// The sound of the film: a tune written for it, played by the same little band as the sounds of the game, and the town and the sea as the game lets them be heard.
// One bar is 2.4 seconds, and every part of the film begins on one.
import { createBand, recordBed, recordVoice, SOUNDS } from '/js/sound/sound.js';

const BEAT = 0.6, BAR = 4 * BEAT, RATE = 48000, D3 = 146.83;
const hz = n => D3 * 2 ** (n / 12); // n: half tones above the low D
const D = [0, 4, 7], Bm = [-3, 2, 6], G = [-7, 0, 5], A = [-5, 2, 7];

/** cues: see CUES in shots.js. says: the seconds when a bubble comes up. */
export async function score(cues, end, says) {
  const ctx = new OfflineAudioContext(2, Math.ceil((end + 0.1) * RATE), RATE), b = createBand(ctx).from(0);
  // ---- the band
  const mallet = (t, n, loud = 0.12, long = 0.55) => { b.tone(t, hz(n), hz(n), loud, long); b.tone(t, hz(n) * 3.98, hz(n) * 3.98, loud * 0.16, long * 0.2); b.air(t, 1400, 900, loud * 0.25, 0.02); };
  const bell = (t, n, loud = 0.06, long = 1.5) => { b.tone(t, hz(n), hz(n), loud, long); b.tone(t, hz(n) * 2.76, hz(n) * 2.76, loud * 0.22, long * 0.4); };
  const pad = (t, chord, loud = 0.03, long = BAR) => { for (const n of chord) for (const f of [1, 1.004]) b.tone(t, hz(n + 12) * f, hz(n + 12) * f, loud, long * 1.15, long * 0.28); };
  const bass = (t, n, loud = 0.16, long = 0.9) => { b.tone(t, hz(n), hz(n), loud, long, 0.012); b.tone(t, hz(n) * 2, hz(n) * 2, loud * 0.3, long * 0.5, 0.01); };
  const strings = (t, n, loud = 0.035, long = 0.28) => b.reed(t, hz(n), hz(n), loud, long, { form: 1100, sharp: 0.8, wobble: 0.006, attack: 0.03 });
  const drum = (t, loud = 0.3) => { b.tone(t, 105, 52, loud, 0.26, 0.003); b.air(t, 300, 120, loud * 0.4, 0.08); };
  const shake = (t, loud = 0.02) => b.air(t, 6200, 5200, loud, 0.045, 0.004, 0.8);
  /** One bar of a broken chord in eighths. */
  const broken = (t, chord, loud, up = 12) => [0, 1, 2, 1, 0, 1, 2, 1].forEach((i, k) => mallet(t + k * BEAT / 2, chord[i] + up + (k === 4 ? 12 : 0), loud * (k % 2 ? 0.7 : 1), 0.4));
  /** A tune as [note, beats]; null is a rest. */
  const tune = (t, notes, play) => { for (const [n, beats] of notes) { if (n !== null) play(t, n, beats * BEAT); t += beats * BEAT; } };
  const sing = (loud = 0.13) => (t, n, long) => { mallet(t, n, loud, 0.5 + long * 0.5); bell(t, n + 12, loud * 0.18, 0.8 + long); };
  const at = name => cues[name];

  // ---- a few houses in the mist: a breath, and a few bells
  let t = at('growing');
  if (t) { pad(0, D, 0.045, t); bass(0, 0, 0.18, 2); [0, 4, 7, 12, 16].forEach((n, k) => bell(k * 0.05, n + 12, 0.05, 2.4)); tune(BEAT, [[26, 0.5], [28, 0.5], [31, 2]], sing(0.1)); } // the title comes first
  pad(t, D, 0.034); pad(t + BAR, G, 0.034);
  tune(t + BEAT, [[24, 1], [26, 1], [28, 1.5], [31, 2.5], [28, 1]], (s, n) => bell(s, n, 0.06, 1.8));
  // ---- the city comes up: every bar somebody more joins in, up to the snow; then the night
  t += 2 * BAR; [D, A, Bm, G].forEach((c, i) => {
    const s = t + i * BAR; pad(s, c, 0.02 + i * 0.006); broken(s, c, 0.045 + i * 0.01); bass(s, c[0], 0.13 + i * 0.02, 0.9); bass(s + 2 * BEAT, c[0] + 7, 0.1);
    for (let k = 0; k < 8; k++) shake(s + k * BEAT / 2, k % 2 ? 0.014 : 0.026);
    for (let k = 0; k < 8 * Math.min(2, i + 1); k++) b.knock(s + k * (i ? BEAT / 4 : BEAT / 2), [330, 262, 392, 294][k % 4], k % 4 ? 0.035 : 0.07); // hammers
    if (i) drum(s, 0.16 + i * 0.03); if (i > 1) { drum(s + 2 * BEAT, 0.16); for (let k = 0; k < 8; k++) strings(s + k * BEAT / 2, c[k % 3] + 12, 0.02 + i * 0.006); }
  });
  tune(t, [[19, 1], [21, 0.5], [23, 0.5], [26, 2], [21, 1], [23, 0.5], [26, 0.5], [28, 2], [26, 1], [28, 0.5], [30, 0.5], [33, 2], [31, 1], [28, 0.5], [26, 0.5], [31, 2]], sing(0.13));
  pad(t + 4 * BAR, D, 0.035); tune(t + 4 * BAR, [[31, 1], [28, 1], [26, 1], [19, 1]], (s, n) => bell(s, n, 0.055, 2));
  // ---- a breath that swells: at dawn, and when the camera leaves the town
  const swell = (t, c, notes) => { pad(t, c, 0.045); bass(t, c[0], 0.16, 2); notes.forEach((n, k) => { mallet(t + k * BEAT / 2, n, 0.045 + k * 0.01, 0.6); strings(t + k * BEAT / 2, n - 12, 0.012 + k * 0.004); }); };
  swell(at('dawn'), A, [14, 16, 18, 21, 23, 26, 28, 30]); swell(at('away'), A, [19, 21, 23, 26, 28, 31, 33, 35]);
  // ---- people: the tune, two bars
  t = at('people'); [D, Bm].forEach((c, i) => { const s = t + i * BAR; pad(s, c, 0.02); broken(s, c, 0.055); bass(s, c[0]); bass(s + 2 * BEAT, c[0], 0.1); for (let k = 0; k < 8; k++) shake(s + k * BEAT / 2, k % 2 ? 0.012 : 0.02); });
  tune(t, [[19, 1], [16, 0.5], [19, 0.5], [21, 1], [19, 1], [26, 1.5], [23, 0.5], [21, 2]], sing(0.14));
  // ---- the wonders, a bar for each and one for the way home: everybody plays, and it climbs; over the snow there are only bells, and the storm has the drums
  t = at('wonders'); [D, A, Bm, G, D, Bm, G, A].forEach((c, i) => {
    const s = t + i * BAR, ice = i === 5, storm = i > 5;
    pad(s, c, 0.034 + i * 0.002); bell(s, c[2] + 24, 0.05, 2.2); if (!ice) { broken(s, c, 0.055); bass(s, c[0], 0.19, 1.5); bass(s + 2 * BEAT, c[0] + 12, 0.1); drum(s, 0.2); drum(s + 2.5 * BEAT, 0.12); }
    for (let k = 0; k < 8; k++) { if (!ice) shake(s + k * BEAT / 2, k % 2 ? 0.014 : 0.026); else bell(s + k * BEAT / 2, c[k % 3] + 24 + (k > 3 ? 12 : 0), 0.03, 1); if (i > 1 && !ice) strings(s + k * BEAT / 2, c[k % 3] + 12, 0.014 + i * 0.002); }
    if (storm) for (let k = 0; k < 8; k++) { drum(s + k * BEAT / 2, 0.1 + k * 0.016); if (i === 7) strings(s + k * BEAT / 2, [2, 4, 7, 9, 11, 14, 16, 18][k] + 12, 0.02 + k * 0.004); }
  });
  tune(t, [[19, 1], [21, 0.5], [23, 0.5], [26, 2], [21, 1], [23, 0.5], [26, 0.5], [28, 2], [26, 1], [28, 0.5], [30, 0.5], [33, 2], [31, 1.5], [28, 0.5], [26, 2], [31, 1.5], [28, 0.5], [26, 1], [28, 1]], (s, n, long) => { sing(0.14)(s, n, long); strings(s, n, 0.026, long * 0.8); });
  tune(t + 5 * BAR, [[30, 1], [26, 1], [30, 2]], (s, n) => bell(s, n, 0.07, 2)); tune(t + 6 * BAR, [[31, 1], [28, 1], [26, 2], [28, 1], [30, 1], [33, 2]], sing(0.15));
  // ---- the heart: the tune once more, and home
  t = at('heart'); pad(t, D, 0.05, 2.6); pad(t + BAR, G, 0.04, 2.6); pad(t + 2 * BAR, D, 0.04, 2.6); bass(t, 0, 0.22, 3); drum(t, 0.25); [0, 4, 7, 12, 16].forEach((n, k) => bell(t + k * 0.05, n + 12, 0.06, 3));
  tune(t + BEAT, [[19, 0.5], [21, 0.5], [26, 1], [28, 1], [31, 1], [36, 3]], sing(0.13));
  [0, 7, 12, 16, 24].forEach((n, k) => bell(t + 3 * BAR - 1.5 + k * 0.06, n + 12, 0.045, 1.2));

  // ---- what can be heard of the world
  const out = ctx.createGain(); out.gain.value = 1; out.connect(ctx.destination);
  async function bed(name, from, to, loud, soft = 1) {
    const { buffer, level } = await recordBed(name), s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buffer; s.loop = true;
    g.gain.setValueAtTime(0, from); g.gain.linearRampToValueAtTime(level * loud, from + soft); g.gain.setValueAtTime(level * loud, Math.max(from + soft, to - soft)); g.gain.linearRampToValueAtTime(0, to);
    s.connect(g).connect(out); s.start(from); s.stop(to);
  }
  async function voice(name, when, loud = 1, side = 0) {
    const { buffer, level } = await recordVoice(name), s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = buffer; g.gain.value = level * loud; p.pan.value = side; s.connect(g).connect(p).connect(out); s.start(when);
  }
  const play = (name, when) => SOUNDS[name](b.from(when));
  const g = at('growing'), p = at('people'), o = at('away'), e = at('heart'), w = i => cues.arrive[i - 1];
  await bed('sea', 0, g + 6.5, 1.7, 0.4); await bed('sea', o, e + 1, 1.1, 1); await bed('wind', w(4), w(6), 1); await bed('rain', w(5), w(6) + 0.6, 1); await bed('rain', w(7), e + 0.6, 1.3, 0.6); await bed('wind', w(7), e + 0.6, 1.2, 0.6); await bed('snow', w(6), w(7) + 0.6, 1); await bed('sea', e, end, 0.6, 0.8); await bed('snow', g + 11.6, at('dawn') + 1, 1); await bed('crickets', g + 13.6, at('dawn') + 1.2, 0.7);
  for (const [name, when, loud, side] of [['gull', g + 0.7, 0.9, 0.5], ['songbird', g + 3.1, 0.8, -0.4], ['works', g + 5, 1.1, -0.3], ['carpenter', g + 6.8, 1, 0.4], ['works', g + 8.4, 1.1, 0.2], ['crowd', g + 9.4, 0.8, 0], ['saw', g + 10.4, 0.9, -0.4], ['owl', g + 14.4, 0.6, -0.5],
    ['songbird', p - 1.2, 0.8, -0.4], ['market', p + 0.1, 1, 0.2], ['songbird', p + 0.4, 0.7, 0.5], ['horses', p + 2.4, 1.2, 0.3], ['crowd', p + 3, 0.6, -0.2], ['gull', o + 1, 0.8, -0.4], ['songbird', w(1) + 0.3, 0.9, 0.4], ['arena', w(2) + 0.1, 1, 0], ['oldtree', w(4) + 0.2, 1, -0.2], ['cathedral', w(5) + 0.1, 0.7, 0.1], ['ice', w(6) + 0.1, 0.9, 0], ['stormy', w(7) + 0.2, 1, 0], ['songbird', e + 2.4, 0.7, 0.5]]) await voice(name, when, loud, side);
  for (const when of says) play('select0', when); // as when a bubble is tapped in the game

  // ---- as a file: 16 bits, both sides, as loud as it can be without breaking, and a soft end
  const made = await ctx.startRendering(), L = made.getChannelData(0), R = made.getChannelData(1), n = Math.round(end * RATE), pcm = new DataView(new ArrayBuffer(44 + n * 4));
  let top = 0; for (let i = 0; i < n; i++) top = Math.max(top, Math.abs(L[i]), Math.abs(R[i]));
  const word = (at, text) => [...text].forEach((ch, i) => pcm.setUint8(at + i, ch.charCodeAt(0)));
  word(0, 'RIFF'); pcm.setUint32(4, 36 + n * 4, true); word(8, 'WAVEfmt '); pcm.setUint32(16, 16, true); pcm.setUint16(20, 1, true); pcm.setUint16(22, 2, true); pcm.setUint32(24, RATE, true); pcm.setUint32(28, RATE * 4, true); pcm.setUint16(32, 4, true); pcm.setUint16(34, 16, true); word(36, 'data'); pcm.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) { const k = 0.89 / top * Math.min(1, (n - i) / (0.9 * RATE)) * 32767; pcm.setInt16(44 + i * 4, L[i] * k, true); pcm.setInt16(46 + i * 4, R[i] * k, true); }
  const url = await new Promise(done => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(new Blob([pcm])); });
  return { top, wav: url.slice(url.indexOf(',') + 1) };
}
