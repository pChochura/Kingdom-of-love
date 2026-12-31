// The light of every moment of a day and a night, and what each season does to it, as tables.
import * as THREE from 'three';
import { clamp } from '../measures.js';

export const DAWN = 0.85, DUSK = 0.2, NOON = 0.45, MISTY = [14, 38]; // where the night ends and where a day comes to rest, see KEYS; which part of a day is morning; between which seconds the mist goes

// ---------- the day ----------
// One night as keys over 0..1. Both ends are the resting afternoon. Light: colour then strength.
export const KEYS = [
  { at: 0,    zenith: '#4f9fd8', horizon: '#aee0f6', glow: '#ffd9a0', light: '#ffd9a3', power: 3.5,  sky: '#a8c6ff', earth: '#c49a63', fill: 0.95, env: 0.42, night: 0,    exposure: 1.0 },
  { at: 0.13, zenith: '#6a93c8', horizon: '#ffd3a0', glow: '#ffb060', light: '#ffb45e', power: 5.2,  sky: '#b3b4ee', earth: '#c98e5c', fill: 0.95, env: 0.38, night: 0.1,  exposure: 1.08},
  { at: 0.24, zenith: '#51609f', horizon: '#ff9a68', glow: '#ff7a38', light: '#ff8440', power: 6.5,  sky: '#9a8ed8', earth: '#b8705a', fill: 1.0,  env: 0.30, night: 0.5,  exposure: 1.15 },
  { at: 0.32, zenith: '#2b3470', horizon: '#a5668a', glow: '#c04a40', light: '#c87a88', power: 0,    sky: '#6f74c4', earth: '#6a5070', fill: 0.62, env: 0.16, night: 0.85, exposure: 1.05 },
  { at: 0.42, zenith: '#0d1638', horizon: '#2c4478', glow: '#000000', light: '#86a6ff', power: 1.7,  sky: '#4a66d0', earth: '#363e78', fill: 0.62, env: 0.09, night: 1,    exposure: 1.08 },
  { at: 0.62, zenith: '#0d1638', horizon: '#2e477c', glow: '#000000', light: '#86a6ff', power: 1.7,  sky: '#4a66d0', earth: '#363e78', fill: 0.62, env: 0.09, night: 1,    exposure: 1.08 },
  { at: 0.70, zenith: '#33438a', horizon: '#c98a9a', glow: '#d86a50', light: '#ff9a80', power: 0,    sky: '#7f86d0', earth: '#7a5a70', fill: 0.62, env: 0.16, night: 0.75, exposure: 1.05 },
  { at: 0.80, zenith: '#6a8cc8', horizon: '#ffc4a4', glow: '#ff9a60', light: '#ffa070', power: 5.0,  sky: '#a9a8ea', earth: '#c08a68', fill: 0.8,  env: 0.28, night: 0.3,  exposure: 1.02 },
  { at: 1,    zenith: '#4f9fd8', horizon: '#aee0f6', glow: '#ffd9a0', light: '#ffd9a3', power: 3.5,  sky: '#a8c6ff', earth: '#c49a63', fill: 0.95, env: 0.42, night: 0,    exposure: 1.0 },
];
export const COLORS = ['zenith', 'horizon', 'glow', 'light', 'sky', 'earth'], NUMBERS = ['power', 'fill', 'env', 'night', 'exposure'];
for (const k of KEYS) for (const c of COLORS) k[c] = new THREE.Color(k[c]);
/** Sun by azimuth (0 = +z, the front; negative = left) and height, in degrees: sets on the left, rises on the right. */
export const SUN = [[0, -58, 39], [0.13, -76, 20], [0.24, -92, 6], [0.32, -100, -6], [0.70, 104, -6], [0.80, 82, 12], [0.9, 10, 36], [1, -58, 39]];
export const direction = (az, el, out = new THREE.Vector3()) => out.setFromSphericalCoords(1, Math.PI / 2 - THREE.MathUtils.degToRad(el), THREE.MathUtils.degToRad(az));
export const MOON = direction(34, 44), WHITE = new THREE.Color(1, 1, 1);

/** What a season does: how much of each look, then what it multiplies the light, the skylight and the sky with, and the colour of the sea. */
const season = (looks, light, sky, zenith, horizon, sea, seaAmount) => [...looks, ...light, ...sky, ...zenith, ...horizon, ...new THREE.Color(sea).toArray(), seaAmount];
export const YEAR = {
  spring: season([1, 0, 0], [1, 1.02, 1.12], [1, 1.05, 1.05], [1.05, 1.08, 1.05], [1.1, 1.04, 1.02], '#4fcfc4', 0.16),
  summer: season([0, 0, 0], [1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1], '#35b0b8', 0),
  autumn: season([0, 1, 0], [1.08, 0.94, 0.78], [1.05, 0.96, 0.9], [1.1, 0.92, 0.82], [1.4, 1, 0.78], '#3d7f8c', 0.3),
  winter: season([0, 0, 1], [0.92, 0.96, 1.08], [0.9, 0.95, 1.02], [1.7, 1.2, 0.95], [1.75, 1.14, 1], '#9cc3d2', 0.5),
};

export function track(list, p, time) {
  let i = 1; while (i < list.length - 1 && time(list[i]) < p) i++;
  const a = list[i - 1], b = list[i];
  return [a, b, clamp((p - time(a)) / (time(b) - time(a)), 0, 1)];
}
