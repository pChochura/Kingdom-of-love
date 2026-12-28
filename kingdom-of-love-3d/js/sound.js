// The sounds of the game, played by a tiny band of wood, bells and air instead of from files. All notes come from one scale of five, so whatever meets sounds well together.
const D4 = 293.66, STEPS = [0, 2, 4, 7, 9]; // the five notes of the scale
/** The nth note of the scale; 0 is the middle D, 5 the next one up. */
const note = n => D4 * 2 ** (Math.floor(n / 5) + STEPS[(n % 5 + 5) % 5] / 12);

/** The instruments for one audio context. at: seconds from now, loud: 0..1. */
export function createBand(ctx) {
  const out = ctx.createDynamicsCompressor(), room = ctx.createConvolver(), wet = ctx.createGain();
  out.threshold.value = -14; out.ratio.value = 4; out.connect(ctx.destination);
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), grain = noise.getChannelData(0);
  for (let i = 0; i < grain.length; i++) grain[i] = Math.random() * 2 - 1;
  // A small wooden room: noise that dies away and loses its brightness first.
  const echo = ctx.createBuffer(2, ctx.sampleRate * 0.9, ctx.sampleRate);
  for (const side of [0, 1]) { const d = echo.getChannelData(side); let soft = 0; for (let i = 0; i < d.length; i++) { const p = i / d.length; soft += (Math.random() * 2 - 1 - soft) * (0.5 - 0.42 * p); d[i] = soft * (1 - p) ** 4; } }
  room.buffer = echo; wet.gain.value = 0.35; room.connect(wet).connect(out);
  let start = 0;

  /** A gain that jumps up and fades out; it feeds the ear and the room. */
  function fade(at, loud, long, attack = 0.004) {
    const g = ctx.createGain(), t = start + at;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + long); g.gain.setValueAtTime(0, t + attack + long);
    g.connect(out); g.connect(room);
    return g;
  }
  function sine(at, from, to, loud, long, attack) {
    const o = ctx.createOscillator(), t = start + at;
    o.frequency.setValueAtTime(from, t); if (to !== from) o.frequency.exponentialRampToValueAtTime(to, t + long);
    o.connect(fade(at, loud, long, attack)); o.start(t); o.stop(t + long + 0.1);
  }
  /** Air: noise through a filter that moves from one pitch to another. */
  function air(at, from, to, loud, long, attack = 0.002, sharp = 1.2) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), t = start + at;
    s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.Q.value = sharp;
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + attack + long);
    s.connect(f).connect(fade(at, loud, long, attack)); s.start(t, Math.random() * 0.5); s.stop(t + attack + long + 0.1);
  }
  return {
    /** From here on "now" is now. */
    begin() { start = ctx.currentTime + 0.01; return this; },
    air,
    /** A wooden bar under a soft mallet. */
    bar(at, n, loud = 0.3, long = 0.5) { const f = note(n); sine(at, f, f, loud, long); sine(at, f * 3.98, f * 3.98, loud * 0.22, long * 0.22); air(at, 1400, 900, loud * 0.35, 0.02); },
    /** A small bell. */
    bell(at, n, loud = 0.16, long = 1.1) { const f = note(n); sine(at, f, f, loud, long); sine(at, f * 2.76, f * 2.76, loud * 0.3, long * 0.45); sine(at, f * 5.4, f * 5.4, loud * 0.1, long * 0.2); },
    /** A held note that swells: the breath below a chord. */
    hum(at, n, loud = 0.08, long = 1.2) { const f = note(n); sine(at, f, f, loud, long, 0.16); sine(at, f * 1.004, f * 1.004, loud * 0.7, long, 0.2); },
    /** A knock on wood. */
    knock(at, pitch = 260, loud = 0.4) { sine(at, pitch, pitch * 0.62, loud, 0.09, 0.002); air(at, pitch * 7, pitch * 4, loud * 0.7, 0.035); },
    /** A bird, somewhere in the trees. */
    chirp(at, pitch = 2900, loud = 0.05) { sine(at, pitch, pitch * 1.28, loud, 0.07, 0.012); sine(at + 0.1, pitch * 1.2, pitch * 0.94, loud, 0.09, 0.012); },
  };
}

let turn = 0; // small sounds change a little, so that they do not tire
export const SOUNDS = {
  select: b => b.bar(0, [5, 7, 6][turn++ % 3], 0.34, 0.2),
  plan: b => { b.knock(0, 330, 0.24); b.bar(0.02, 7, 0.3, 0.3); },
  cancel: b => { b.bar(0, 6, 0.28, 0.2); b.bar(0.08, 4, 0.25, 0.25); },
  error: b => { b.knock(0, 330, 0.4); b.knock(0.11, 262, 0.36); },
  build: b => { b.knock(0, 250, 0.42); b.knock(0.12, 290, 0.38); b.bar(0.24, 2, 0.2, 0.6); b.bar(0.26, 5, 0.2, 0.7); b.bar(0.3, 8, 0.18, 0.7); },
  upgrade: b => { [3, 5, 7, 10].forEach((n, i) => b.bar(i * 0.075, n, 0.2, 0.5)); b.bell(0.3, 12, 0.08, 0.9); },
  destroy: b => { b.knock(0, 190, 0.55); b.air(0.02, 900, 160, 0.4, 0.45, 0.01, 0.6); [0.09, 0.17, 0.28].forEach((t, i) => b.knock(t, 300 - i * 40, 0.24 - i * 0.05)); },
  sail: b => { b.bell(0, 5, 0.24, 1); b.bell(0.28, 5, 0.18, 1); b.air(0.1, 320, 900, 0.16, 0.9, 0.5, 0.7); },
  good: b => { b.bell(0, 7, 0.13, 0.8); b.bell(0.11, 9, 0.13, 0.9); b.bell(0.22, 12, 0.12, 1.2); },
  bad: b => { b.hum(0, -3, 0.16, 0.7); b.bar(0, 1, 0.2, 0.5); b.bar(0.2, -1, 0.2, 0.7); },
  // As long as the night on the map: down with the sun, a breath of wind, and the first birds.
  night: b => {
    [9, 7, 5, 3].forEach((n, i) => b.bar(i * 0.2, n, 0.16 - i * 0.015, 0.7)); b.hum(0.5, 0, 0.09, 1.3); b.air(0.4, 260, 520, 0.05, 1, 0.6, 0.8);
    b.chirp(1.95); b.chirp(2.2, 3300, 0.035); b.bar(2.2, 5, 0.1, 0.4); b.bar(2.36, 8, 0.12, 0.7);
  },
  rank: b => { [0, 2, 5, 7].forEach((n, i) => { b.bar(i * 0.12, n, 0.22, 0.6); b.bell(i * 0.12, n + 5, 0.06, 0.8); }); [5, 7, 10].forEach(n => b.bell(0.52, n, 0.12, 1.6)); b.hum(0.5, 0, 0.12, 1.4); },
  won: b => {
    [0, 2, 3, 5, 7, 8, 10].forEach((n, i) => { b.bar(i * 0.13, n, 0.22, 0.6); b.bell(i * 0.13, n + 5, 0.05, 0.9); });
    [0, 5, 7, 10, 12].forEach((n, i) => b.bell(0.98 + i * 0.03, n, 0.12, 2.4)); b.hum(0.95, -5, 0.14, 2.2); b.hum(0.95, 0, 0.1, 2.2);
  },
  lost: b => { [7, 6, 4, 1, -1].forEach((n, i) => b.bar(i * 0.26, n, 0.2 - i * 0.015, 0.9)); b.hum(1, -4, 0.14, 1.8); },
};

export function createSound(on) {
  let ctx = null, band = null, rest = 0;
  const last = {};
  return {
    get on() { return on; },
    set on(value) { on = value; },
    /** Quiet at once, until the next sound. */
    hush() { clearTimeout(rest); ctx?.suspend().catch(() => {}); },
    /** wait: seconds, for what should be heard after something else. */
    play(name, wait = 0) {
      const now = performance.now();
      if (wait) return void setTimeout(() => this.play(name), wait * 1000);
      if (!on || now - (last[name] ?? -1e9) < 50) return;
      last[name] = now;
      try {
        ctx ??= new AudioContext({ latencyHint: 'interactive' });
        if (ctx.state !== 'running') ctx.resume().catch(() => {});
        SOUNDS[name]((band ??= createBand(ctx)).begin());
      } catch { return; } // no sound here: the game goes on without
      // The audio of a phone costs power as long as it runs, also in silence.
      clearTimeout(rest); rest = setTimeout(() => ctx.suspend().catch(() => {}), 5000);
    },
  };
}
