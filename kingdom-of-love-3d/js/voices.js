// What the kingdom sounds like when nobody presses anything: the voices of buildings and animals, short pieces that come again after a while, and the beds of nature
// that lie under them, such as wind and rain. Like the sounds in sound.js they are played by its band. When and how loud is up to ambience.js.
const r = (a, b) => a + Math.random() * (b - a);
/** Calls each(i, second) n times, step seconds apart, never quite in time. */
const row = (n, step, each, loose = 0) => { for (let i = 0; i < n; i++) each(i, i * step + (loose ? r(0, loose) : 0)); };

// ---- Pieces that several voices share
/** Somebody says something, too far away to make out the words. */
const talk = (b, at, pitch, syllables, loud = 0.2) => row(syllables, 0.16, (i, t) => b.reed(at + t, pitch * r(0.92, 1.16), pitch * r(0.84, 1.04), loud * r(0.6, 1), 0.13, { form: r(450, 1100), sharp: 2.5 }), 0.03);
/** Drops and bubbles over a soft rush. */
const water = (b, long, loud = 0.1, low = 420) => { b.air(0, 900, 1100, loud * 0.5, long * 0.75, long * 0.25, 0.7); for (let t = 0.1; t < long; t += r(0.05, 0.14)) { const f = low * r(1, 3.4); b.tone(t, f, f * r(1.2, 1.7), loud * r(0.2, 0.8), r(0.03, 0.08), 0.008); } };
const splash = (b, at, loud = 0.3) => { b.air(at, 1500, 500, loud, 0.32, 0.01, 0.6); row(5, 0.06, (i, t) => { const f = r(500, 1300); b.tone(at + 0.08 + t, f, f * 1.5, loud * 0.25, 0.05, 0.006); }, 0.05); };
const fire = (b, long, loud = 0.12) => { b.air(0, 240, 300, loud, long * 0.8, long * 0.2, 0.5); for (let t = 0; t < long; t += r(0.04, 0.22)) b.air(t, r(1800, 4200), 1500, loud * r(0.2, 1.1), 0.014, 0.001, 1.5); };
const steps = (b, at, n, step, pitch, loud) => row(n, step, (i, t) => { b.knock(at + t, pitch * (i % 2 ? 0.92 : 1), loud); }, 0.02);
const creak = (b, at, from, to, loud = 0.12, long = 0.5) => b.reed(at, from, to, loud, long, { form: 700, sharp: 5, wobble: 0.05, rate: 23, attack: long * 0.4 });
const rustle = (b, at, long, loud = 0.12) => b.air(at, r(3000, 4200), r(2600, 5000), loud, long * 0.6, long * 0.4, 0.5);
const bleat = (b, at, pitch, loud = 0.3) => b.reed(at, pitch, pitch * 0.9, loud, 0.5, { form: 1050, sharp: 1.8, wobble: 0.06, rate: 13, attack: 0.06 });
const tune = (b, notes, step, how) => notes.forEach((n, i) => n === null || how(i * step, n));
const gong = (b, at, n, loud) => { b.bell(at, n, loud, 2.6); b.bell(at, n - 5, loud * 0.8, 3); b.tone(at, 73, 73, loud * 0.5, 2.6, 0.01); };
const song = b => { let t = 0; const at = r(2600, 3400); row(3 + Math.floor(r(0, 4)), 0, () => { const f = at * r(0.85, 1.25); b.tone(t, f, f * r(0.75, 1.4), 0.2, r(0.05, 0.12), 0.012); t += r(0.09, 0.2); }); };

/**
 * play(band): the piece. long: seconds until its last echo is gone. gap: the shortest and the longest time from one start to the next, in seconds. loud: beside the other voices, 1 is usual.
 * tuned: plays a melody or a bell, so it is always at the same pitch. warm: silent in snow. takes: how many versions there are.
 */
export const VOICES = {
  // ---- Homes and people
  house: { long: 2, gap: [6, 15], loud: 0.7, takes: 3, play: b => { const kind = Math.random(); if (kind < 0.4) { b.knock(0, 210, 0.25); b.knock(0.14, 210, 0.2); talk(b, 0.5, 190, 3); } else { talk(b, 0, 150, 3); talk(b, 0.7, 260, 4, 0.17); } } },
  crowd: { long: 3.4, gap: [3, 6], loud: 0.8, takes: 2, play: b => { for (let i = 0; i < 9; i++) talk(b, r(0, 2), r(120, 330), 3 + i % 3, 0.12); steps(b, 0.2, 6, 0.31, 420, 0.05); } },
  market: { long: 3.2, gap: [3, 7], takes: 2, play: b => { for (let i = 0; i < 6; i++) talk(b, r(0, 1.8), r(130, 320), 4, 0.13); row(4, 0.07, (i, t) => b.bell(1.1 + t, 15 + i % 3, 0.04, 0.12), 0.04); b.knock(0.6, 150, 0.2); } },
  inn: { long: 3.4, gap: [5, 10], tuned: true, play: b => { talk(b, 0, 140, 4, 0.13); b.bell(0.75, 13, 0.07, 0.2); b.bell(0.8, 14, 0.05, 0.18); tune(b, [5, 7, 8, 7, 5, 3, 5], 0.2, (t, n) => b.reed(1 + t, b.note(n), b.note(n), 0.11, 0.22, { form: 1300, sharp: 1, wobble: 0.01, attack: 0.05 })); talk(b, 1.6, 230, 5, 0.1); } },
  hall: { long: 2.6, gap: [6, 12], loud: 0.7, play: b => { steps(b, 0, 6, 0.33, 520, 0.12); talk(b, 1.5, 170, 3, 0.1); } },
  pages: { long: 2.2, gap: [5, 11], loud: 0.6, play: b => { b.air(0, 2400, 5200, 0.2, 0.2, 0.09, 0.8); b.air(0.9, 2800, 4800, 0.16, 0.16, 0.07, 0.8); b.knock(1.5, 160, 0.12); } },
  bank: { long: 1.8, gap: [5, 10], loud: 0.7, play: b => { row(7, 0.09, i => b.bell(i * 0.09, 14 + (i * 3) % 4, 0.09 - i * 0.006, 0.16), 0.03); b.knock(0.85, 130, 0.25); } },
  barracks: { long: 2.6, gap: [5, 10], play: b => { [0, 0.4, 0.8, 1, 1.2].forEach(t => { b.knock(t, 110, 0.4); b.air(t, 1700, 1200, 0.14, 0.07, 0.002, 0.6); }); b.bell(1.6, 13, 0.05, 0.25); } },
  watch: { long: 3, gap: [18, 34], tuned: true, play: b => { b.reed(0, b.note(-3), b.note(-3), 0.2, 0.5, { form: 620, sharp: 1.2, attack: 0.08 }); b.reed(0.5, b.note(0), b.note(0), 0.22, 1.1, { form: 700, sharp: 1.2, attack: 0.08 }); } },
  works: { long: 2.6, gap: [2.5, 5], play: b => { row(4, 0.27, (i, t) => { b.knock(t, 330, 0.34); b.air(t, 3000, 2200, 0.1, 0.03); }, 0.02); row(3, 0.36, (i, t) => b.knock(1.25 + t, 180, 0.3), 0.04); } },

  // ---- Crafts
  saw: { long: 3, gap: [3.2, 6], play: b => row(5, 0.42, (i, t) => { b.air(t, 900, 1700, 0.3, 0.17, 0.05, 1.6); b.air(t + 0.21, 1500, 800, 0.2, 0.15, 0.04, 1.6); }) },
  carpenter: { long: 2.6, gap: [3.5, 7], play: b => { row(3, 0.24, (i, t) => b.knock(t, 400, 0.3)); row(2, 0.5, (i, t) => b.air(0.95 + t, 2600, 1300, 0.16, 0.3, 0.06, 0.8)); } },
  mill: { long: 3, gap: [2.6, 3.2], play: b => { b.air(0, 140, 170, 0.35, 1.7, 0.8, 0.7); row(4, 0.66, (i, t) => { b.knock(t, 150, 0.22); b.knock(t + 0.14, 200, 0.1); }); creak(b, 0.9, 210, 260, 0.07, 0.7); } },
  granary: { long: 2.2, gap: [6, 12], loud: 0.7, play: b => { b.air(0, 3600, 2400, 0.2, 0.8, 0.15, 0.5); b.knock(1.1, 95, 0.4); b.air(1.1, 700, 300, 0.12, 0.12, 0.004, 0.6); } },
  loom: { long: 2.8, gap: [2.8, 4.5], play: b => row(4, 0.58, (i, t) => { b.knock(t, 310, 0.26); b.air(t + 0.1, 2200, 3200, 0.1, 0.16, 0.05, 1); b.knock(t + 0.32, 240, 0.3); }) },
  anvil: { long: 2.8, gap: [2.8, 5.5], tuned: true, play: b => { fire(b, 2, 0.07); [0, 0.46, 0.92, 1.12].forEach((t, i) => { b.bell(t, 12, i === 3 ? 0.08 : 0.17, 0.5); b.knock(t, 520, 0.2); }); } },
  glass: { long: 3.2, gap: [3.5, 7], play: b => { fire(b, 2.4, 0.13); b.air(0.4, 420, 620, 0.12, 0.7, 0.3, 2); [15, 17, 18].forEach((n, i) => b.bell(1.6 + i * 0.12, n, 0.06, 0.5)); } },
  luthier: { long: 3.2, gap: [6, 11], tuned: true, play: b => tune(b, [0, 5, 2, 7, null, 7, 5], 0.24, (t, n) => { b.tone(t, b.note(n), b.note(n), 0.24, 0.8); b.tone(t, b.note(n) * 2, b.note(n) * 2, 0.1, 0.4); b.tone(t, b.note(n) * 3, b.note(n) * 3, 0.05, 0.2); }) },
  pick: { long: 2.4, gap: [3, 6], play: b => row(3, 0.6, (i, t) => { b.knock(t, 640, 0.24); b.bell(t, 16, 0.04, 0.12); row(4, 0.05, (j, u) => b.knock(t + 0.1 + u, r(300, 620), 0.06), 0.04); }, 0.05) },
  spade: { long: 2.4, gap: [4, 9], loud: 0.8, play: b => row(2, 0.85, (i, t) => { b.air(t, 1700, 700, 0.28, 0.16, 0.02, 0.7); b.knock(t + 0.4, 105, 0.24); b.air(t + 0.42, 900, 420, 0.12, 0.2, 0.01, 0.6); }) },
  garden: { long: 2.4, gap: [5, 10], loud: 0.7, play: b => { row(3, 0.34, (i, t) => { b.air(t, 5200, 3800, 0.18, 0.03, 0.002, 1.5); b.air(t + 0.07, 4200, 5600, 0.14, 0.025, 0.002, 1.5); }, 0.04); rustle(b, 1.1, 0.9); } },
  station: { long: 2.6, gap: [5, 10], loud: 0.6, play: b => { creak(b, 0, 620, 760, 0.08, 0.5); creak(b, 0.8, 740, 600, 0.07, 0.5); row(8, 0.25, i => b.air(i * 0.25, 4200, 3600, 0.07, 0.012)); } },

  // ---- Animals that somebody keeps
  farm: { long: 2.4, gap: [5, 11], takes: 3, play: b => { const kind = Math.random(); if (kind < 0.5) bleat(b, 0, r(300, 380)); else row(3, 0.2, (i, t) => { b.reed(t, 115, 85, 0.35, 0.1, { form: 420, sharp: 1.4, wobble: 0.2, rate: 31 }); }, 0.05); if (kind > 0.3) row(4, 0.17, (i, t) => b.reed(1 + t, 480, i === 3 ? 720 : 420, 0.12, 0.06, { form: 1500, sharp: 2 }), 0.03); } },
  sheep: { long: 2.8, gap: [6, 12], takes: 2, play: b => { bleat(b, 0, r(320, 400)); bleat(b, 0.9, r(430, 500), 0.18); [0.4, 0.62, 1.5].forEach(t => b.bell(t, 9, 0.06, 0.3)); } },
  horses: { long: 2.6, gap: [5, 11], play: b => { row(6, 0.17, (i, t) => b.knock(t + (i % 2 ? 0.05 : 0), i % 2 ? 330 : 270, 0.26)); b.air(1.4, 700, 380, 0.26, 0.4, 0.03, 0.8); b.reed(1.42, 62, 50, 0.16, 0.35, { form: 380, sharp: 1, wobble: 0.3, rate: 27 }); } },
  bees: { long: 4, gap: [2.8, 3.6], loud: 0.7, warm: true, play: b => { for (const [at, f] of [[0, 214], [0.6, 236], [1.3, 201]]) b.reed(at, f, f * r(0.94, 1.08), 0.14, 1.4, { form: 520, sharp: 0.9, wobble: 0.03, rate: 9, attack: 0.8 }); } },
  bee: { long: 2.4, gap: [9, 22], loud: 0.4, warm: true, play: b => b.reed(0, 205, 236, 0.16, 0.7, { form: 520, sharp: 0.9, wobble: 0.04, rate: 8, attack: 0.7 }) },
  doves: { long: 2.6, gap: [6, 12], loud: 0.8, play: b => row(2, 1, (i, t) => { b.tone(t, 420, 470, 0.2, 0.16, 0.05); b.tone(t + 0.24, 500, 440, 0.24, 0.42, 0.08); }) },
  peacock: { long: 2.4, gap: [14, 28], loud: 0.8, play: b => row(2, 0.75, (i, t) => { b.reed(t, 620, 980, 0.2, 0.2, { form: 1500, sharp: 1.4, attack: 0.08 }); b.reed(t + 0.24, 960, 640, 0.2, 0.32, { form: 1400, sharp: 1.4 }); }) },

  // ---- Water and the sea
  well: { long: 2.6, gap: [6, 12], loud: 0.8, play: b => { creak(b, 0, 260, 340, 0.1, 0.6); splash(b, 0.95, 0.25); row(3, 0.3, (i, t) => { const f = 900 - i * 90; b.tone(1.4 + t, f, f * 1.5, 0.1, 0.06, 0.004); }, 0.05); } },
  brook: { long: 4.4, gap: [2.8, 3.3], loud: 0.6, play: b => water(b, 3.6, 0.12, 380) },
  pond: { long: 4.4, gap: [5, 10], loud: 0.7, warm: true, play: b => { water(b, 2, 0.05, 340); row(3, 0.3, (i, t) => row(5, 0.028, (j, u) => b.reed(0.9 + t + u, 150 + i * 8, 190, 0.22, 0.02, { form: 800, sharp: 3, attack: 0.004 }))); } },
  sprinkler: { long: 2.4, gap: [2.2, 2.6], loud: 0.4, warm: true, play: b => row(9, 0.2, i => b.air(i * 0.2, 5200, 3600, 0.2, 0.09, 0.012, 0.8)) },
  spring: { long: 4.2, gap: [2.8, 3.4], loud: 0.7, play: b => { water(b, 3.2, 0.12, 170); b.air(0.4, 2600, 3600, 0.05, 1.6, 0.9, 0.5); } },
  fishery: { long: 3, gap: [6, 12], play: b => { row(12, 0.045, i => b.air(i * 0.045, 2600, 2000, 0.14, 0.012)); splash(b, 0.9, 0.3); creak(b, 1.6, 180, 220, 0.09, 0.6); } },
  harbour: { long: 3.6, gap: [7, 14], tuned: true, play: b => { b.bell(0, 5, 0.2, 1.1); b.bell(0.34, 5, 0.14, 1.2); creak(b, 1.1, 150, 200, 0.12, 0.8); b.air(1.4, 500, 260, 0.16, 0.8, 0.4, 0.6); } },
  pier: { long: 3, gap: [6, 12], loud: 0.7, play: b => { creak(b, 0, 170, 140, 0.12, 0.7); b.air(0.6, 420, 700, 0.16, 0.5, 0.25, 0.7); b.knock(1.2, 130, 0.16); b.air(1.5, 500, 300, 0.12, 0.5, 0.2, 0.7); } },
  foghorn: { long: 4.4, gap: [16, 30], loud: 0.9, tuned: true, play: b => { b.reed(0, 73.4, 73.4, 0.4, 2.2, { form: 210, sharp: 0.8, attack: 0.3 }); b.reed(0, 110, 110, 0.16, 2, { form: 320, sharp: 0.8, attack: 0.35 }); } },
  diver: { long: 3, gap: [6, 12], play: b => { splash(b, 0, 0.32); row(7, 0.09, (i, t) => { const f = 240 + i * 45; b.tone(0.55 + t, f, f * 1.7, 0.12, 0.06, 0.008); }, 0.03); b.bell(1.6, 14, 0.07, 0.7); } },

  // ---- Special places
  bells: { long: 5, gap: [14, 28], tuned: true, play: b => tune(b, [7, 5, 3, 0], 0.62, (t, n) => b.bell(t, n, 0.17, 2)) },
  cathedral: { long: 6, gap: [14, 28], loud: 1.1, tuned: true, play: b => row(3, 1, (i, t) => gong(b, t, i % 2 ? 2 : 0, 0.18)) },
  arena: { long: 3.4, gap: [5, 10], takes: 2, play: b => { for (let i = 0; i < 7; i++) b.air(r(0, 0.9), r(560, 900), r(800, 1250), 0.12, 0.9, 0.3, 2); for (let i = 0; i < 8; i++) talk(b, r(0, 1.3), r(170, 380), 3, 0.09); } },
  tree: { long: 3, gap: [5, 11], loud: 0.5, play: b => { rustle(b, 0, 1.6); rustle(b, 0.9, 1.4, 0.08); } },
  oldtree: { long: 3.4, gap: [5, 11], loud: 0.7, play: b => { rustle(b, 0, 2); creak(b, 0.6, 95, 120, 0.2, 1.1); b.hum(0.4, -5, 0.05, 1.6); } },
  ice: { long: 3.6, gap: [5, 10], loud: 0.7, tuned: true, play: b => [15, 12, 17, 14, 19].forEach((n, i) => b.bell(i * 0.21 + (i > 2 ? 0.2 : 0), n, 0.09, 1.2)) },
  cellar: { long: 2.6, gap: [6, 12], loud: 0.6, play: b => { [0, 0.7, 1.25].forEach((t, i) => { b.tone(t, 1250 + i * 160, 1900, 0.16, 0.07, 0.003); b.bell(t, 17, 0.02, 0.5); }); b.knock(1.6, 520, 0.12); } },
  sledge: { long: 3, gap: [6, 12], play: b => { b.air(0, 1300, 2900, 0.26, 0.9, 0.5, 0.7); row(8, 0.15, i => b.bell(0.1 + i * 0.15, 15 + i % 2, 0.05, 0.14)); [0, 0.13].forEach(t => b.reed(1.2 + t, 520, 760, 0.12, 0.13, { form: 1300, sharp: 2 })); } },
  crater: { long: 4.6, gap: [7, 14], play: b => { b.air(0, 60, 95, 0.9, 2.2, 1.2, 0.8); b.tone(0.2, 48, 40, 0.3, 2.2, 0.9); b.air(1.8, 2400, 3400, 0.05, 0.9, 0.4, 0.5); } },
  stormy: { long: 5, gap: [8, 15], tuned: true, play: b => { b.air(0, 300, 620, 0.2, 1.8, 1.2, 3); [-5, 0, 3, 7].forEach((n, i) => b.hum(0.4 + i * 0.35, n, 0.09, 2)); b.bell(2, 12, 0.05, 1.6); } },

  // ---- Keepsakes that play or ring
  carousel: { long: 4.6, gap: [5, 8], loud: 0.7, tuned: true, play: b => { tune(b, [5, 7, 9, 10, 9, 7, 8, 7, 5, 7, null, 5], 0.24, (t, n) => b.reed(t, b.note(n), b.note(n), 0.13, 0.2, { form: 1700, sharp: 0.8, attack: 0.02 })); row(4, 0.72, (i, t) => { b.tone(t, 147, 147, 0.2, 0.2, 0.01); [0.24, 0.48].forEach(u => b.tone(t + u, 294, 294, 0.08, 0.1, 0.01)); }); } },
  brass: { long: 4.2, gap: [7, 13], loud: 0.8, tuned: true, play: b => { tune(b, [0, 2, 3, 5, null, 3, 5, 7, 5], 0.27, (t, n) => b.reed(t, b.note(n), b.note(n), 0.17, 0.3, { form: 950, sharp: 0.8, attack: 0.035 })); row(5, 0.54, (i, t) => b.knock(t, 90, 0.3)); } },
  fiddle: { long: 3.4, gap: [7, 13], loud: 0.8, tuned: true, play: b => tune(b, [5, 6, 7, 5, 8, 7, 6, 7, 5], 0.2, (t, n) => b.reed(t, b.note(n), b.note(n), 0.15, 0.2, { form: 1700, sharp: 0.9, wobble: 0.008, attack: 0.04 })) },
  musicbox: { long: 4.6, gap: [6, 11], loud: 0.7, tuned: true, play: b => tune(b, [10, 12, 14, 12, 15, 14, 12, 10, 11, 12, null, 10], 0.25, (t, n) => b.bell(t, n, 0.12, 0.8)) },
  chime: { long: 3.4, gap: [6, 12], loud: 0.6, tuned: true, play: b => [12, 14, 10, 13].forEach((n, i) => b.bell(i * 0.26, n, 0.1, 1.3)) },
  harp: { long: 4.6, gap: [7, 12], loud: 0.8, tuned: true, play: b => { [0, 2, 3, 5, 7, 8, 10].forEach((n, i) => { b.tone(i * 0.11, b.note(n), b.note(n), 0.15, 1.6); b.tone(i * 0.11, b.note(n) * 2, b.note(n) * 2, 0.05, 0.8); }); b.air(0, 500, 900, 0.07, 1.4, 0.8, 2); } },
  clock: { long: 2.2, gap: [2, 2], loud: 0.4, play: b => row(4, 0.5, i => b.knock(i * 0.5, i % 2 ? 880 : 1050, 0.2)) },
  balloon: { long: 3.4, gap: [7, 13], loud: 0.8, play: b => { b.air(0, 300, 420, 0.4, 0.8, 0.08, 0.5); b.air(1.4, 300, 400, 0.3, 0.5, 0.08, 0.5); } },
  wheel: { long: 4.2, gap: [6, 10], loud: 0.7, tuned: true, play: b => { creak(b, 0, 230, 290, 0.08, 0.8); tune(b, [5, 7, 8, 10, 8, 7, 5], 0.3, (t, n) => b.reed(0.5 + t, b.note(n), b.note(n), 0.1, 0.24, { form: 1500, sharp: 0.8 })); talk(b, 1.6, 330, 3, 0.1); } },

  // ---- Nobody's: birds and the sky
  songbird: { long: 1.8, gap: [2.2, 7], loud: 0.6, takes: 4, play: song },
  cuckoo: { long: 2.6, gap: [16, 40], loud: 0.5, play: b => row(2, 0.95, (i, t) => { b.tone(t, 660, 650, 0.24, 0.16, 0.03); b.tone(t + 0.32, 525, 515, 0.24, 0.26, 0.03); }) },
  robin: { long: 2, gap: [7, 18], loud: 0.45, takes: 2, play: b => row(6, 0.13, (i, t) => { const f = r(3300, 4600); b.tone(t, f, f * r(0.86, 1.1), 0.16, 0.06, 0.01); }, 0.05) },
  crow: { long: 2, gap: [12, 30], loud: 0.5, takes: 2, play: b => row(2 + Math.round(Math.random()), 0.42, (i, t) => b.reed(t, 540, 430, 0.26, 0.2, { form: 1250, sharp: 1.6, wobble: 0.13, rate: 47, attack: 0.03 }), 0.05) },
  geese: { long: 3.4, gap: [25, 60], loud: 0.5, takes: 2, play: b => { for (let i = 0; i < 9; i++) { const t = r(0, 2), f = r(360, 520); b.reed(t, f, f * 1.25, 0.14, 0.13, { form: 1000, sharp: 1.8, wobble: 0.05, rate: 29 }); } } },
  gull: { long: 2.8, gap: [7, 18], loud: 0.5, takes: 3, play: b => { b.reed(0, 900, 1350, 0.16, 0.18, { form: 2100, sharp: 1.6, attack: 0.06 }); row(2 + Math.floor(r(0, 3)), 0.27, (i, t) => b.reed(0.35 + t, 1380, 940, 0.18, 0.2, { form: 2100, sharp: 1.6, attack: 0.03 }), 0.03); } },
  owl: { long: 3, gap: [5, 9], loud: 0.6, play: b => { b.tone(0, 350, 335, 0.26, 0.3, 0.06); b.tone(0.75, 360, 350, 0.2, 0.12, 0.04); b.tone(0.95, 362, 325, 0.28, 0.6, 0.08); } },
  thunder: { long: 6, gap: [0, 0], loud: 1.6, takes: 3, play: b => { b.air(0, 700, 120, 0.5, 0.5, 0.02, 0.5); for (let i = 0; i < 6; i++) b.air(0.15 + i * r(0.25, 0.5), r(70, 130), 50, r(0.4, 0.9), r(0.9, 1.8), r(0.06, 0.3), 0.7); b.tone(0.1, 55, 34, 0.4, 2.4, 0.08); } },
};

/** The voice of every type of building and plant. '' keeps silent: roads, walls and stones say nothing. */
export const VOICE_OF = {
  House: 'house', Sawmill: 'saw', Carpenter: 'carpenter', Mill: 'mill', Granary: 'granary', Weaver: 'loom', Forge: 'anvil', Glassworks: 'glass', InstrumentMaker: 'luthier',
  Quarry: 'pick', DigSite: 'spade', Nursery: 'spade', Vineyard: 'garden', TeaGarden: 'garden', BotanicalGarden: 'garden', Station: 'station',
  Farm: 'farm', Pasture: 'sheep', ShepherdHut: 'sheep', Stable: 'horses', Apiary: 'bees', Dovecote: 'doves', Peacock: 'peacock',
  Well: 'well', Pond: 'pond', SwanPool: 'brook', Canal: 'brook', Fountain: 'brook', Sprinkler: 'sprinkler', HotSpring: 'spring', Bathhouse: 'spring',
  Fishery: 'fishery', Harbour: 'harbour', Landing: 'pier', Lighthouse: 'foghorn', Pearlery: 'diver',
  Library: 'pages', Museum: 'hall', Guildhall: 'hall', Gallery: 'hall', Bank: 'bank', Market: 'market', Inn: 'inn', Plaza: 'crowd', Barracks: 'barracks', Watchtower: 'watch',
  Church: 'bells', Cathedral: 'cathedral', Colosseum: 'arena', IcePalace: 'ice', IceCellar: 'cellar', SledgeRun: 'sledge', Crater: 'crater', StormPalace: 'stormy',
  Tree: 'tree', Conifer: 'tree', Cherry: 'tree', Walnut: 'tree', Wheat: 'tree', Treehouse: 'oldtree', GreatTreehouse: 'oldtree', GreatOak: 'oldtree', AncientTree: 'oldtree',
  Clover: 'bee', Wildflowers: 'bee', Heather: 'bee', RoseBed: 'bee',
  Carousel: 'carousel', Bandstand: 'brass', Maypole: 'fiddle', MusicBox: 'musicbox', LoveArch: 'chime', LanternTree: 'chime', CrystalHeart: 'chime', StarGlobe: 'chime', WindHarp: 'harp', Sundial: 'clock', Balloon: 'balloon', FerrisWheel: 'wheel',
  Road: '', PavedRoad: '', CartRoad: '', Wall: '', OldWall: '', Statue: '', Monument: '', Telescope: '',
};

/** Beds go round and round: play(band, seconds) fills that long evenly, and sound.js joins the end to the beginning. loud: as for voices. */
export const BEDS = {
  wind: { loud: 0.8, play: (b, long) => { b.steady(260, 0.12, 0.6); for (let t = -1; t < long; t += r(1.1, 2.2)) { const f = r(260, 560); b.air(Math.max(0, t), f, f * r(0.7, 1.5), r(0.12, 0.3), r(1.6, 2.6), r(0.9, 1.6), 1.6); } } },
  rain: { loud: 0.9, play: (b, long) => { b.steady(2600, 0.16, 0.4); b.steady(700, 0.05, 0.6); for (let t = 0; t < long; t += r(0.01, 0.06)) b.air(t, r(2600, 6500), 2200, r(0.04, 0.2), 0.016, 0.001, 2); } },
  sea: { loud: 0.8, play: (b, long) => { b.steady(210, 0.14, 0.6); for (let t = 0; t < long; t += r(2.6, 4)) { b.air(t, 260, 720, r(0.25, 0.4), 2, 1.3, 0.6); b.air(t + 1, 1800, 3000, r(0.05, 0.1), 1.6, 0.8, 0.5); } } },
  // The hush of snow: hardly any wind, thin and high, and now and then a crystal.
  snow: { loud: 0.45, play: (b, long) => { b.steady(330, 0.1, 0.5); for (let t = 0; t < long; t += r(1.8, 3)) { const f = r(620, 1050); b.air(t, f, f * r(0.8, 1.25), r(0.05, 0.12), 1.8, 1.2, 9); } for (let t = 0.5; t < long; t += r(1, 2.6)) b.bell(t, 17 + Math.floor(r(0, 5)), 0.012, 0.7); } },
  insects: { loud: 0.3, play: (b, long) => { for (let t = 0; t < long; t += r(1.4, 2.4)) { const f = r(4600, 5600); for (let u = 0; u < 1.1; u += 0.045) b.air(t + u, f, f, 0.12 * Math.sin((u + 0.1) / 1.2 * Math.PI), 0.02, 0.006, 14); } b.steady(5200, 0.012, 4); } },
  crickets: { loud: 0.4, play: (b, long) => { for (const [f, step, late] of [[4350, 0.62, 0], [3980, 0.83, 0.3]]) for (let t = late; t < long; t += step) for (let i = 0; i < 4; i++) b.tone(t + i * 0.042, f, f, f > 4000 ? 0.16 : 0.09, 0.022, 0.006); } },
};
