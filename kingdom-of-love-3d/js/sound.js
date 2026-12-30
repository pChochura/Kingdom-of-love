// The sounds of the game, played by a tiny band of wood, bells and air instead of from files. All notes come from one scale of five, so whatever meets sounds well together.
// The voices of the town and of nature are written in voices.js and chosen in ambience.js; here they are recorded and played.
import { VOICES, BEDS } from './voices.js';

const D4 = 293.66, STEPS = [0, 2, 4, 7, 9]; // the five notes of the scale
/** The nth note of the scale; 0 is the middle D, 5 the next one up. */
const note = n => D4 * 2 ** (Math.floor(n / 5) + STEPS[(n % 5 + 5) % 5] / 12);

/** The instruments for one audio context. at: seconds from now, loud: 0..1. hiss: seconds until noise repeats itself, which must not be heard in a long bed. */
function createBand(ctx, hiss = 1) {
  const out = ctx.createDynamicsCompressor(), room = ctx.createConvolver(), wet = ctx.createGain();
  out.threshold.value = -14; out.ratio.value = 4; out.connect(ctx.destination);
  const noise = ctx.createBuffer(1, ctx.sampleRate * hiss, ctx.sampleRate), grain = noise.getChannelData(0);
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
    s.connect(f).connect(fade(at, loud, long, attack)); s.start(t, Math.random() * hiss / 2); s.stop(t + attack + long + 0.1);
  }
  return {
    /** From here on "now" is this second of the context. */
    from(at) { start = at; return this; },
    air, note, tone: sine,
    /** Noise that goes on evenly until the end of the recording. */
    steady(pitch, loud, sharp = 0.7) {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = pitch; f.Q.value = sharp; g.gain.value = loud;
      s.connect(f).connect(g).connect(out); s.start();
    },
    /** A throat, a reed or a string: a rough tone that gets its vowel from a filter. form, sharp: the filter; wobble: how far the pitch trembles, as a part of it, rate times a second. */
    reed(at, from, to, loud, long, { form = 900, sharp = 2, wobble = 0, rate = 6, attack = 0.02 } = {}) {
      const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), t = start + at, end = t + attack + long + 0.1;
      o.type = 'sawtooth'; o.frequency.setValueAtTime(from, t); if (to !== from) o.frequency.exponentialRampToValueAtTime(to, t + attack + long);
      if (wobble) { const l = ctx.createOscillator(), g = ctx.createGain(); l.frequency.value = rate; g.gain.value = from * wobble; l.connect(g).connect(o.frequency); l.start(t); l.stop(end); }
      f.type = 'bandpass'; f.frequency.value = form; f.Q.value = sharp;
      o.connect(f).connect(fade(at, loud, long, attack)); o.start(t); o.stop(end);
    },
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

const SELECTS = [5, 7, 6]; // small sounds change a little, so that they do not tire
const SOUNDS = {
  ...Object.fromEntries(SELECTS.map((n, i) => ['select' + i, b => b.bar(0, n, 0.34, 0.2)])),
  plan: b => { b.knock(0, 330, 0.24); b.bar(0.02, 7, 0.3, 0.3); },
  cancel: b => { b.bar(0, 6, 0.28, 0.2); b.bar(0.08, 4, 0.25, 0.25); },
  error: b => { b.knock(0, 330, 0.4); b.knock(0.11, 262, 0.36); },
  build: b => { b.knock(0, 250, 0.42); b.knock(0.12, 290, 0.38); b.bar(0.24, 2, 0.2, 0.6); b.bar(0.26, 5, 0.2, 0.7); b.bar(0.3, 8, 0.18, 0.7); },
  rise: b => { b.air(0, 140, 420, 0.3, 1.5, 0.35, 0.5); b.air(0.35, 1500, 500, 0.12, 0.9, 0.08, 0.6); b.hum(0.1, -3, 0.12, 1.4); [2, 5, 7, 10].forEach((n, i) => b.bar(0.7 + i * 0.16, n, 0.16, 0.7)); },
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
  // Battles: the bell of the town, a horn from the ships, wood on wood, and everybody at once.
  alarm: b => { for (let i = 0; i < 5; i++) { b.bell(i * 0.42, i % 2 ? 0 : 2, 0.2, 0.9); b.knock(i * 0.42, 520, 0.08); } },
  horn: b => { for (const [t, n, long] of [[0, -5, 0.5], [0.42, -2, 1.3]]) { b.hum(t, n, 0.2, long); b.hum(t, n + 5, 0.09, long); b.air(t, 300, 260, 0.05, long, 0.1, 2); } },
  clash: b => { [[0, 420], [0.17, 300], [0.31, 470], [0.55, 350], [0.74, 280], [0.88, 430]].forEach(([t, p], i) => { b.knock(t, p, 0.16 + i % 3 * 0.05); if (i % 3 === 0) b.bell(t, 14, 0.025, 0.2); }); for (const t of [0.08, 0.4, 0.66]) b.air(t, 220, 140, 0.09, 0.06, 0.01, 0.8); },
  cheer: b => { for (const [t, f, g, l] of [[0, 620, 940, 0.16], [0.12, 760, 1150, 0.13], [0.5, 640, 1000, 0.15], [0.66, 820, 1240, 0.1]]) b.air(t, f, g, l, 0.55, 0.12, 2.2); [5, 7, 9, 12].forEach((n, i) => b.bell(0.1 + i * 0.13, n, 0.09, 0.9)); },
  rank: b => { [0, 2, 5, 7].forEach((n, i) => { b.bar(i * 0.12, n, 0.22, 0.6); b.bell(i * 0.12, n + 5, 0.06, 0.8); }); [5, 7, 10].forEach(n => b.bell(0.52, n, 0.12, 1.6)); b.hum(0.5, 0, 0.12, 1.4); },
  won: b => {
    [0, 2, 3, 5, 7, 8, 10].forEach((n, i) => { b.bar(i * 0.13, n, 0.22, 0.6); b.bell(i * 0.13, n + 5, 0.05, 0.9); });
    [0, 5, 7, 10, 12].forEach((n, i) => b.bell(0.98 + i * 0.03, n, 0.12, 2.4)); b.hum(0.95, -5, 0.14, 2.2); b.hum(0.95, 0, 0.1, 2.2);
  },
  lost: b => { [7, 6, 4, 1, -1].forEach((n, i) => b.bar(i * 0.26, n, 0.2 - i * 0.015, 0.9)); b.hum(1, -4, 0.14, 1.8); },
};

const LONG = { sail: 2.4, rise: 3, good: 2.4, night: 4, alarm: 3.2, horn: 2.8, rank: 3.2, won: 4.6, lost: 3.8 }, SHORT = 2; // seconds until the last echo is gone
/** All sounds one after another on one strip: { strip: AudioBuffer, at: name -> [second, seconds] }. It is worked out once and away from the game, so that a note costs the game nothing later. */
async function record() {
  const at = {}, rate = 32000;
  let end = 0;
  for (const name in SOUNDS) { at[name] = [end, LONG[name] ?? SHORT]; end += at[name][1]; }
  const ctx = new OfflineAudioContext(2, end * rate, rate), band = createBand(ctx);
  for (const name in SOUNDS) SOUNDS[name](band.from(at[name][0]));
  return { strip: await ctx.startRendering(), at };
}

const SOFT = 24000, ROUND = 10, SEAM = 1.5; // samples a second for voices and beds, seconds a bed takes to come round, and that its end and its beginning share
/** How loud a recording is: the strongest twentieth of a second of a voice, or all of a bed. */
function strengthOf(data, part) {
  let most = 0;
  for (let i = 0; i + part <= data.length; i += part) { let sum = 0; for (let j = i; j < i + part; j++) sum += data[j] ** 2; most = Math.max(most, sum / part); }
  return Math.sqrt(most) || 1;
}
/** One voice as { buffer, level }; level: what brings it to the loudness all voices share, times its own. */
export async function recordVoice(name) {
  const { play, long, loud = 1 } = VOICES[name], ctx = new OfflineAudioContext(1, long * SOFT, SOFT);
  play(createBand(ctx).from(0));
  const buffer = await ctx.startRendering();
  return { buffer, level: 0.11 * loud / strengthOf(buffer.getChannelData(0), SOFT / 20) };
}
/** One bed, the same way, that can be played round and round. */
export async function recordBed(name) {
  const { play, loud } = BEDS[name], long = ROUND + SEAM, ctx = new OfflineAudioContext(1, long * SOFT, SOFT);
  play(createBand(ctx, 5).from(0), long);
  const whole = (await ctx.startRendering()).getChannelData(0), n = ROUND * SOFT, seam = SEAM * SOFT, buffer = new AudioBuffer({ length: n, numberOfChannels: 1, sampleRate: SOFT }), data = buffer.getChannelData(0);
  data.set(whole.subarray(seam, seam + n));
  for (let i = 0; i < seam; i++) { const k = i / seam * Math.PI / 2; data[n - seam + i] = whole[n + i] * Math.cos(k) + whole[i] * Math.sin(k); }
  return { buffer, level: 0.035 * loud / strengthOf(data, n) };
}

const IDLE = 60, LINGER = 180, LATE = 700; // seconds without a sound until the audio rests, the same while the town can be heard and nobody touches anything, milliseconds after which a sound no longer belongs to what is seen
/** on: all sound. ambient: also the town and nature. */
export function createSound(on, ambient = true) {
  let ctx = null, recorded = null, ready = null, rest = 0, turn = 0, woken = -1e9;
  let around = null, going = {}, queue = Promise.resolve(); // around: what voices and beds go through; going: bed -> { source, gain, level }
  const last = {}, takes = new Map(); // takes: recording -> { buffer, level }, or null while it is made
  const prepare = () => recorded ??= record().then(r => { ready = r; }, () => {}); // no sound here: the game goes on without
  /** Opening the audio of a phone can halt the page, so it stays open while somebody plays; but it costs power, also in silence. */
  function open() {
    try {
      if (!ctx) {
        if (navigator.audioSession) navigator.audioSession.type = 'ambient'; // birdsong must not stop the music somebody listens to
        ctx = new AudioContext({ latencyHint: 'balanced' }); around = ctx.createGain(); around.connect(ctx.destination);
      }
    } catch { return; }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    swell(1, 0.4);
    clearTimeout(rest); rest = setTimeout(() => hush(2), (ambient ? LINGER : IDLE) * 1000);
  }
  /** Brings the town and nature to a loudness within about three times `slow` seconds. */
  function swell(to, slow) { around.gain.cancelScheduledValues(ctx.currentTime); around.gain.setTargetAtTime(to, ctx.currentTime, slow); }
  /** fade: seconds in which the town falls silent first. */
  function hush(fade = 0) {
    clearTimeout(rest);
    if (ctx?.state !== 'running') return;
    if (fade) { swell(0, fade / 4); rest = setTimeout(hush, fade * 1000); return; }
    around.gain.cancelScheduledValues(0); around.gain.value = 0; ctx.suspend().catch(() => {});
  }
  function start(name) {
    open();
    if (!ctx || !ready) return;
    const s = ctx.createBufferSource();
    s.buffer = ready.strip; s.connect(ctx.destination); s.start(0, ...ready.at[name]);
  }
  const heard = () => on && ambient && ctx?.state === 'running';
  /** A recording, or undefined until it is made: one after another, each when it is first asked for, so that nobody waits for sounds of buildings they do not have. */
  function take(key, make) {
    if (!takes.has(key)) { takes.set(key, null); queue = queue.then(make).then(t => takes.set(key, t), () => {}); }
    return takes.get(key) ?? undefined;
  }
  function voice(name, key, loud, side) {
    const t = take(key, () => recordVoice(name));
    if (!t) return false;
    const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner();
    s.buffer = t.buffer; if (!VOICES[name].tuned) s.playbackRate.value = 0.94 + Math.random() * 0.12;
    g.gain.value = t.level * loud; p.pan.value = side; s.connect(g).connect(p).connect(around); s.start();
    return true;
  }
  /** Work that may halt the page waits until the answer to a tap is on the screen. A timer and not a frame: Safari still counts it as part of the tap. */
  const afterwards = work => setTimeout(work, 50);
  return {
    get on() { return on; },
    set on(value) { on = value; if (!on) hush(); },
    /** Whether the town and nature can be heard at all. */
    get ambient() { return on && ambient; },
    set ambient(value) { if (!value) this.beds({}); ambient = value; if (around) swell(value ? 1 : 0, 0.3); },
    /** Quiet at once, or within some seconds, until the next sound. */
    hush,
    /** Gets everything ready before the first sound, and keeps the audio open while somebody plays; to be called in a tap, or the browser may keep the audio shut. */
    wake() {
      const now = performance.now();
      if (ctx?.state === 'running' && now - woken < 1000) return;
      woken = now; afterwards(() => { if (on && !document.hidden) { open(); prepare(); } });
    },
    /** wait: seconds, for what should be heard after something else. */
    play(name, wait = 0) {
      if (wait) return void setTimeout(() => this.play(name), wait * 1000);
      const now = performance.now();
      if (!on || now - (last[name] ?? -1e9) < 50) return;
      last[name] = now;
      const piece = name === 'select' ? name + turn++ % SELECTS.length : name;
      if (ready && ctx?.state === 'running') return start(piece);
      afterwards(() => { if (on) { open(); prepare().then(() => { if (on && performance.now() - now < LATE) start(piece); }); } });
    },
    /** A voice of the town or of nature, see voices.js. loud: 0..1. side: -1 left to 1 right. wait: seconds. */
    say(name, loud, side = 0, wait = 0) {
      if (wait) return void setTimeout(() => this.say(name, loud, side), wait * 1000);
      const key = `${name} ${Math.floor(Math.random() * (VOICES[name].takes ?? 1))}`, now = performance.now();
      if (!heard() || voice(name, key, loud, side)) return;
      queue.then(() => { if (heard() && performance.now() - now < LATE) voice(name, key, loud, side); });
    },
    /** What lies under it all: bed -> 0..1. What is missing falls silent. */
    beds(levels) {
      if (!heard()) return;
      const now = ctx.currentTime;
      for (const name in BEDS) {
        const level = levels[name] ?? 0, bed = going[name];
        if (bed ? Math.abs(bed.level - level) < 0.004 : level < 0.01) continue;
        const t = take(`bed ${name}`, () => recordBed(name));
        if (!t) continue;
        if (!bed) {
          const source = ctx.createBufferSource(), gain = ctx.createGain();
          source.buffer = t.buffer; source.loop = true; gain.gain.value = 0; source.connect(gain).connect(around); source.start(0, Math.random() * ROUND);
          going[name] = { source, gain };
        }
        const { source, gain } = going[name];
        gain.gain.cancelScheduledValues(now); gain.gain.setTargetAtTime(level * t.level, now, name === 'crickets' ? 0.35 : 0.8); going[name].level = level;
        if (level < 0.01) { source.stop(now + 5); delete going[name]; }
      }
    },
  };
}
