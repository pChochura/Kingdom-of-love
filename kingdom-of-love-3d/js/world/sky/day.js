// The hours of a day, the night between two days, and the mist of some mornings.
import * as THREE from 'three';
import { LOOK, noSteam } from '../figures.js';
import { setNight } from '../kit.js';
import { GEO } from '../land/shape.js';
import { clamp, smooth } from '../measures.js';
import { COLORS, DAWN, DUSK, KEYS, MISTY, MOON, NOON, NUMBERS, SUN, WHITE, direction, track } from './daylight.js';

const NIGHT_SECONDS = 2.6, NIGHT_SECONDS_REDUCED = 0.5;

/** The light of the day, the night and the mist. */
export function addDay(world) {
  const { renderer, scene, reducedMotion, lamp, fill, now, sunAt, restSun, aimLight, skyUniforms, stars, flies, weather, cloudy, picture, TINTED, year,
    dressWorld } = world;
  const then = {}, aim = [0, 0], aimThen = [0, 0]; for (const c of COLORS) then[c] = new THREE.Color(); // aim: where the sun is, by azimuth and height
  function lightAt(p, into, sun) {
    const [a, b, k] = track(KEYS, p, key => key.at), [s, e, j] = track(SUN, p, key => key[0]);
    for (const c of COLORS) into[c].lerpColors(a[c], b[c], k);
    for (const n of NUMBERS) into[n] = THREE.MathUtils.lerp(a[n], b[n], k);
    sun[0] = THREE.MathUtils.lerp(s[1], e[1], j); sun[1] = THREE.MathUtils.lerp(s[2], e[2], j);
  }
  // The day: from the low sun of the morning over the afternoon to the evening, where it waits for the night. Some mornings are misty.
  world.hour = null; let early = null; // hour: how far the day has gone, 0 to 1, null: the light stands still; early: the moment of the morning when the next evening began
  const momentOf = h => { if (h === null) return 0; const k = h / NOON; return h < NOON ? DAWN + (1 - DAWN) * k * (1.6 - 0.6 * k) : DUSK * ((h - NOON) / (1 - NOON)) ** 1.5; };
  /** The night comes, by itself or because the town rests. In the morning it has to begin with the light there is, not with that of the afternoon. */
  const leaveDay = () => { const m = momentOf(world.hour); early = m > 0.5 ? m : null; return early ? 0 : m; };
  const mist = { much: 0, now: 0, age: 0, left: 1, lifted: false }, steam = noSteam(); // much: of this morning, now: at this moment; left: goes to 0 once it is lifted
  function moveMist(dt) {
    if (!world.night) mist.age += dt;
    if (mist.lifted) mist.left = Math.max(0, mist.left - dt / 0.7);
    // It comes with the first light; what is left of it when evening falls goes quickly.
    mist.now = world.night && world.moment < 0.6 ? Math.max(0, mist.now - dt) : mist.much * (world.night ? smooth(0.66, DAWN, world.moment) : 1 - smooth(...MISTY, mist.age)) * mist.left;
    LOOK.uMist.value = 0.78 * mist.now * (1 - 0.4 * world.wild) * (1 - world.standing); // thinner from high up, where much more sea is in view
    LOOK.uMistTone.value.copy(now.horizon).lerp(WHITE, 0.6 * (1 - now.night)).multiplyScalar(1 - 0.35 * now.night);
    if (!reducedMotion) { LOOK.uMistAt.value.x += dt * 0.021; LOOK.uMistAt.value.y += dt * 0.009; }
    // Around hot springs there is always some.
    LOOK.uSteam.value = steam; let i = 0; for (const s of steam) s.w = 0;
    for (const l of GEO) if (l.kind === 'springs' && i < steam.length) steam[i++].set(l.cx, l.cz, Math.max(l.hx, l.hz) + 3, 0.42 * (1 - world.goneOf(l.land)));
  }
  world.posing = false; // for a portrait, in fair weather
  /** p: 0..1 through one night. mild: how much of it to show (reduced motion dims without moving the sun). */
  function setTime(p, mild = 1) {
    world.moment = p; world.mildness = mild;
    lightAt(p, now, aim);
    if (early !== null && p < KEYS[1].at && !world.posing) {
      const k = 1 - smooth(0, KEYS[1].at, p); lightAt(early, then, aimThen); for (const c of COLORS) now[c].lerp(then[c], k); for (const n of NUMBERS) now[n] += (then[n] - now[n]) * k; aim.forEach((v, i) => { aim[i] = v + (aimThen[i] - v) * k; });
    }
    for (const c of COLORS) now[c].lerp(KEYS[0][c], 1 - mild);
    for (const n of NUMBERS) now[n] = THREE.MathUtils.lerp(KEYS[0][n], now[n], mild);
    // By day the season colours light and sky; at night only a little of it is left.
    const strong = 1 - now.night * 0.7;
    for (const [c, i] of TINTED) { const v = now[c]; v.setRGB(v.r * (1 + (year[i] - 1) * strong), v.g * (1 + (year[i + 1] - 1) * strong), v.b * (1 + (year[i + 2] - 1) * strong)); }
    const glare = 1 - 0.3 * year[2] * now.night; now.power *= glare; now.fill *= glare; // snow under the moon is bright enough
    if (!world.posing) weather.grade(now);
    direction(aim[0], aim[1], sunAt);
    if (mild < 1) sunAt.copy(restSun);
    aimLight(mild === 1 && p > 0.32 && p < 0.70 ? MOON : sunAt);
    lamp.color.copy(now.light); lamp.intensity = now.power;
    fill.color.copy(now.sky); fill.groundColor.copy(now.earth); fill.intensity = now.fill;
    scene.environmentIntensity = now.env; scene.fog.color.copy(now.horizon); renderer.toneMappingExposure = now.exposure;
    skyUniforms.uZenith.value.copy(now.zenith); skyUniforms.uHorizon.value.copy(now.horizon); skyUniforms.uGlow.value.copy(now.glow);
    skyUniforms.uSun.value.copy(sunAt); skyUniforms.uNight.value = now.night; flies.visible = stars.visible = now.night > 0.02;
    cloudy.emissiveIntensity = 0.5 * (1 - now.night * 0.88);
    picture.glow.strength = 0.16 + now.night * 0.15; picture.glow.threshold = 1.15 - now.night * 0.35;
    setNight(now.night);
  }
  dressWorld(1); setTime(0);

  world.night = null; let started = 0, sunset = 0; // sunset: the moment the night began with
  const nightLength = (reducedMotion ? NIGHT_SECONDS_REDUCED : NIGHT_SECONDS) * 1000;
  function playNight() {
    if (world.night) return world.night;
    sunset = leaveDay(); Object.assign(mist, { much: 0, age: 0, left: 1, lifted: false }); started = performance.now();
    // A timer ends the night, so a hidden tab that draws no frames still gets its morning.
    world.night = new Promise(done => setTimeout(() => { world.night = early = null; world.hour = reducedMotion ? null : 0; setTime(momentOf(world.hour)); renderer.shadowMap.needsUpdate = true; done(); }, nightLength));
    return world.night;
  }
  /** Where the light is in a night that goes by. */
  function passNight() {
    if (!world.night) return;
    const p = clamp((performance.now() - started) / nightLength, 0, 1);
    if (reducedMotion) setTime(0.5, Math.sin(p * Math.PI) * 0.6); else setTime(sunset + (DAWN - sunset) * p);
  }
  /** How far the day has gone, 0 to 1. With reduced motion the sun stands still. */
  function setHour(h) { if (world.night || reducedMotion) return; early = null; world.hour = h; const m = momentOf(h); if (m !== world.moment) setTime(m); }
  Object.assign(world, { momentOf, leaveDay, mist, steam, moveMist, setTime, playNight, passNight, setHour });
}
