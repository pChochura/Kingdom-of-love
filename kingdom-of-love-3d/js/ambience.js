// Decides what can be heard right now: which voices of the town are near the middle of the view, which birds are about, and how strongly wind, rain and sea come through.
// What the sounds are stands in voices.js; sound.js plays them.
import { VOICES, VOICE_OF, BEDS } from './voices.js';

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const MOST = 6, EVERY = 250; // voices of buildings at a time, and milliseconds between two looks around
const NEAR = 7; // as close as the camera comes: from here everything has its full loudness
const HUSHED = 0.3; // what is left of all others while one building is selected

/** How many tiles around the middle of the view can be heard. From higher up it is more, as more can be seen. */
export const earshot = far => 4 + 0.35 * far;
/** How loud a spot is that lies `off` tiles from the middle of the view, seen from `far`: 0..1. */
export const loudnessAt = (off, far) => clamp(1 - off / earshot(far)) ** 2 * (NEAR / Math.max(NEAR, far)) ** 0.8;

/** The voice of a figure, or ''. idle: a workplace where nothing gets done. */
export function voiceOf(f, idle, air) {
  if (f.stage !== undefined) return 'works'; // still being built
  const name = VOICE_OF[f.type] ?? '';
  return idle || name && VOICES[name].warm && air.snow > 0.5 ? '' : name;
}

/**
 * What is heard: { beds: name -> 0..1, voices: Map name -> { loud, x, z } }; x and z are missing for what comes from everywhere.
 * v: { x, z, far, mapped, town: whether the buildings are heard, dim: 0..1 for everything, selected: figure or null, night: 0..1, sea: how much of what lies around is water,
 *   figures: [{ f, idle, x, z }], air: { spring, autumn, snow, rain, gust, ice, rise } }
 */
export function hear(v) {
  const { air, night, sea, far, dim = 1 } = v, voices = new Map(), summer = clamp(1 - air.spring - air.autumn - air.snow), day = 1 - night, wet = clamp(air.rain), high = clamp((far - 12) / 50);
  const rest = v.selected ? HUSHED : 1;
  let trees = 0;
  if (v.town && !v.mapped) {
    const reach = earshot(far), near = new Map();
    for (const { f, idle, x, z } of v.figures) {
      const chosen = f === v.selected, off = Math.hypot(x - v.x, z - v.z);
      if (off > reach && !chosen) continue;
      const name = voiceOf(f, idle, air);
      if (name === 'tree') trees++;
      if (!name) continue;
      const loud = chosen ? 1 : loudnessAt(off, far) * rest;
      if (loud > (near.get(name)?.loud ?? 0.02)) near.set(name, { loud, x, z, chosen });
    }
    const weight = ([name, s]) => s.chosen ? 9 : s.loud * (VOICES[name].loud ?? 1);
    for (const [name, s] of [...near].sort((a, b) => weight(b) - weight(a)).slice(0, MOST)) voices.set(name, { ...s, loud: s.loud * dim });
  }
  // Birds keep quiet in rain and strong wind, and are high up or far below on the map.
  const calm = clamp(1 - wet * 1.6) * clamp(1.2 - air.gust), low = v.mapped ? 0.25 : clamp(1.15 - far / 60), green = clamp(0.5 + trees * 0.06);
  const birds = { songbird: day * calm * green * (air.spring + summer * 0.75 + air.autumn * 0.3), cuckoo: day * calm * green * (air.spring > 0.5 ? 1 : 0), robin: day * calm * air.snow, crow: day * clamp(1.2 - wet) * (air.autumn + air.snow * 0.7),
    geese: day * calm * air.autumn, gull: day * clamp(1 - wet) * clamp(sea * 1.6 - 0.3), owl: night * calm };
  for (const name in birds) { const loud = birds[name] * low * rest * dim; if (loud > 0.05) voices.set(name, { loud }); }
  const bed = { wind: 0.14 + 0.22 * high + 0.75 * clamp(air.gust), rain: wet, sea: clamp(sea * 1.1 + 0.04) * (1 - 0.4 * high), snow: air.snow * (1 - wet) * (0.6 + 0.4 * clamp(air.ice)),
    insects: day * calm * summer * (0.35 + 0.65 * clamp(air.rise)), crickets: night * calm * (1 - air.snow) * (summer + 0.6 * air.spring + 0.4 * air.autumn) };
  const beds = Object.fromEntries(Object.keys(BEDS).map(name => [name, clamp(bed[name]) * dim * (v.selected ? 0.6 : 1)]));
  return { beds, voices };
}

/** sound: see sound.js. sideOf(x, z): where a spot is on the screen, -1 left to 1 right. */
export function createAmbience(sound, sideOf) {
  const next = new Map(); // voice -> when it may be heard again
  let looked = -EVERY, struck = null, chosen = null;
  const gapOf = name => { const [lo, hi] = VOICES[name].gap; return lo + Math.random() * (hi - lo); };
  const say = (name, { loud, x, z }) => sound.say(name, loud, x === undefined ? Math.random() * 1.6 - 0.8 : clamp(sideOf(x, z), -1, 1) * 0.7);
  return {
    /** Before every picture; now: milliseconds. view(): what hear() asks for with `strikes`, the number of flashes of lightning so far, or null when all is to be silent. */
    frame(now, selected, view) {
      if (!sound.ambient) { chosen = selected; return; }
      const picked = selected && selected !== chosen;
      if (now - looked < EVERY && !picked && !(chosen && !selected)) return;
      looked = now; chosen = selected;
      const v = view();
      if (!v) { next.clear(); struck = null; return sound.beds({}); }
      const { beds, voices } = hear({ ...v, selected });
      sound.beds(beds);
      for (const name of next.keys()) if (!voices.has(name)) next.delete(name);
      for (const [name, s] of voices) {
        const own = s.chosen;
        if (!next.has(name) && !(own && picked)) { next.set(name, now + Math.random() * gapOf(name) * 1000); continue; } // not all at once
        if (now < next.get(name) && !(own && picked)) continue;
        next.set(name, now + (own ? VOICES[name].gap[0] : gapOf(name)) * 1000);
        say(name, s);
      }
      if (struck !== null && v.strikes > struck) sound.say('thunder', v.dim ?? 1, Math.random() * 1.2 - 0.6, 0.5 + Math.random() * 1.3); // light is faster than sound
      struck = v.strikes;
    },
  };
}
