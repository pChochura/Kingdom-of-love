// Checks what can be heard in the town, see js/sound/ambience.js: every type has a voice or is silent on purpose, near is louder than far, and season, weather and night bring their own.
// node --no-warnings sim/sounds.mjs
import { TYPES } from '../js/rules/kingdom.js';
import { VOICES, VOICE_OF, BEDS } from '../js/sound/voices.js';
import { createAmbience, hear } from '../js/sound/ambience.js';

Math.random = () => 0.5; // or now and then another voice begins just when a building is selected
let checks = 0, faults = 0;
const ok = (test, what) => { checks++; if (!test) { faults++; console.log('✗ ' + what); } };
for (const type of Object.keys(TYPES)) ok(Object.hasOwn(VOICE_OF, type), `nobody decided what ${type} sounds like`);
for (const [type, name] of Object.entries(VOICE_OF)) { ok(TYPES[type], `${type} is no type`); ok(!name || VOICES[name], `${type}: no voice ${name}`); }

const AIR = { spring: 0, autumn: 0, snow: 0, rain: 0, gust: 0, ice: 0, rise: 0 };
const at = (type, x = 0, more = {}) => ({ f: { type }, x, z: 0, idle: false, ...more });
const view = ({ air, ...more } = {}) => ({ x: 0, z: 0, far: 18, mapped: false, town: true, night: 0, sea: 0, figures: [], strikes: 0, ...more, air: { ...AIR, ...air } });
const loud = (v, name) => hear(view(v)).voices.get(name)?.loud ?? 0, bed = (v, name) => hear(view(v)).beds[name];

// ---- Buildings
const forge = at('Forge'), mill = at('Mill', 2);
ok(loud({ figures: [at('Forge', 1)] }, 'anvil') > loud({ figures: [at('Forge', 6)] }, 'anvil'), 'near is not louder than far');
ok(loud({ figures: [at('Forge', 6)] }, 'anvil') > 0 && !loud({ figures: [at('Forge', 30)] }, 'anvil'), 'what is far away can be heard');
ok(loud({ figures: [forge], far: 8 }, 'anvil') > loud({ figures: [forge], far: 30 }, 'anvil'), 'closer by is not louder');
ok(loud({ figures: [forge, mill], selected: forge.f }, 'anvil') === 1, 'the selected building is not at its loudest');
ok(loud({ figures: [at('Forge', 40)], x: 0 }, 'anvil') === 0, 'out of earshot');
{ const f = at('Forge', 40); ok(loud({ figures: [f], selected: f.f }, 'anvil') === 1, 'a selected building far away is silent'); }
ok(loud({ figures: [forge, mill], selected: forge.f }, 'mill') < loud({ figures: [forge, mill] }, 'mill'), 'the others do not step back');
ok(!loud({ figures: [at('Forge', 0, { idle: true })] }, 'anvil'), 'a closed forge is heard');
ok(!hear(view({ figures: [forge], mapped: true })).voices.has('anvil'), 'the town is heard on the map');
ok(!hear(view({ figures: [forge], town: false })).voices.has('anvil'), 'the town is heard at night');
ok(loud({ figures: [{ ...at('Cathedral'), f: { type: 'Cathedral', stage: 1 } }] }, 'works') > 0, 'nobody hammers at a cathedral that is being built');
ok(loud({ figures: [at('Apiary')] }, 'bees') > 0 && !loud({ figures: [at('Apiary')], air: { snow: 1 } }, 'bees'), 'bees in the snow');
{ const all = Object.keys(TYPES).map(type => at(type)), chosen = all.find(a => a.f.type === 'Sundial'), { voices } = hear(view({ figures: all, selected: chosen.f })); ok(voices.has('clock') && [...voices.values()].filter(s => s.x !== undefined).length <= 6, 'too many voices, or not the selected one'); }

// ---- Nature
ok(loud({ air: { spring: 1 } }, 'songbird') > loud({ air: { autumn: 1 } }, 'songbird'), 'spring has no more birds than autumn');
ok(!loud({ air: { spring: 1, rain: 1 } }, 'songbird'), 'birds sing in heavy rain');
ok(!loud({ night: 1 }, 'songbird') && loud({ night: 1 }, 'owl') > 0, 'the night belongs to the owl');
ok(loud({ sea: 0.7 }, 'gull') > 0 && !loud({ sea: 0.1 }, 'gull'), 'gulls belong to the sea');
ok(bed({ air: { gust: 1 } }, 'wind') > 2 * bed({}, 'wind'), 'a windy day'); ok(bed({ far: 60, mapped: true }, 'wind') > bed({}, 'wind'), 'wind high up');
ok(bed({ air: { rain: 1 } }, 'rain') === 1 && bed({}, 'rain') === 0, 'rain'); ok(bed({ air: { snow: 1 } }, 'snow') > 0 && bed({}, 'snow') === 0, 'snow');
ok(bed({ night: 1 }, 'crickets') > 0 && !bed({ night: 1, air: { snow: 1 } }, 'crickets'), 'crickets');
for (const name in BEDS) for (const air of [AIR, { rain: 1.6, gust: 1.4, ice: 1.4, rise: 1.4, spring: 1 }]) { const b = bed({ air, night: 1, sea: 1 }, name); ok(b >= 0 && b <= 1, `${name} at ${b}`); }

// ---- One after another
{
  const said = [], heard = [], sound = { ambient: true, say: name => said.push(name), beds: b => heard.push(b) }, ambience = createAmbience(sound, () => 0);
  let v = view({ figures: [forge, mill] });
  ambience.frame(1000, null, () => v); ok(!said.length, 'everything starts at once');
  ambience.frame(1010, forge.f, () => v); ok(said.join() === 'anvil', 'a selected building waits');
  for (let t = 1020; t < 61000; t += 16) ambience.frame(t, forge.f, () => v);
  const n = said.filter(s => s === 'anvil').length; ok(n > 15 && n < 25, `${n} times in a minute`);
  v = { ...v, strikes: 1 }; ambience.frame(62000, null, () => v); ok(said.filter(s => s === 'thunder').length === 1, 'lightning without thunder');
  said.length = 0; ambience.frame(63000, null, () => null); ok(!said.length && !Object.keys(heard.at(-1)).length, 'something is heard at the title');
  sound.ambient = false; heard.length = 0; ambience.frame(64000, forge.f, () => v); ok(!said.length && !heard.length, 'switched off');
}
console.log(faults ? `${faults} of ${checks} wrong` : `${checks} checks, all right`); process.exitCode = faults ? 1 : 0;
